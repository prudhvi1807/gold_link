import { Router } from 'express';
import multer from 'multer';
import { NotificationType, PrismaClient, RetailerStatus, UserRoleType } from '@prisma/client';
import { z } from 'zod';
import { syncFirebaseUserClaims } from '../config/firebase';
import {
  createAuthenticateMiddleware,
  createVerifyFirebaseTokenMiddleware,
  TokenVerifier,
} from '../middleware/auth.middleware';
import { AuditService } from '../services/audit.service';
import { NotificationService } from '../services/notification.service';
import { storageService } from '../services/storage.service';
import { AppError } from '../utils/errors';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const registerRetailerSchema = z.object({
  ownerName: z.string().trim().min(2).max(120),
  shopName: z.string().trim().min(2).max(180),
  mobileNumber: z.string().trim().min(8).max(20),
  email: z.string().trim().email(),
  shopAddress: z.string().trim().min(5).max(500),
  gstin: z.string().trim().max(25).optional().or(z.literal('')),
  businessRegistrationDetails: z.string().trim().min(3).max(500),
  shopPhotoUrl: z.string().url().optional().or(z.literal('')),
  verificationDocuments: z
    .array(
      z.object({
        name: z.string().min(1).max(200),
        url: z.string().url(),
        storagePath: z.string().optional(),
      })
    )
    .default([]),
});

const deviceTokenSchema = z.object({
  token: z.string().trim().min(10).max(512),
  platform: z.enum(['ANDROID', 'WEB', 'IOS']).default('ANDROID'),
});

export function createAuthRouter(db: PrismaClient, tokenVerifier?: TokenVerifier): Router {
  const router = Router();
  const authenticate = createAuthenticateMiddleware(db, tokenVerifier);
  const verifyFirebaseToken = createVerifyFirebaseTokenMiddleware(tokenVerifier);
  const audit = new AuditService(db);
  const notifications = new NotificationService(db);

  router.get('/me', authenticate, async (req, res, next) => {
    try {
      const authUser = req.authUser!;
      await db.user.update({
        where: { id: authUser.userId },
        data: { lastLoginAt: new Date() },
      });

      let retailerDetails = null;
      if (authUser.retailer) {
        retailerDetails = await db.retailer.findUnique({
          where: { id: authUser.retailer.id },
        });
      }

      res.json({
        user: {
          id: authUser.userId,
          firebaseUid: authUser.firebaseUid,
          email: authUser.email,
          phoneNumber: authUser.phoneNumber,
          displayName: authUser.displayName,
          roleType: authUser.roleType,
          isActive: authUser.isActive,
          isSuperAdmin: authUser.isSuperAdmin,
          permissions: authUser.permissions,
          retailer: retailerDetails,
          staff: authUser.staff,
        },
      });
    } catch (error) {
      next(error);
    }
  });

  router.post(
    '/upload-registration-asset',
    verifyFirebaseToken,
    upload.single('file'),
    async (req, res, next) => {
      try {
        if (!req.file) {
          throw new AppError(400, 'FILE_REQUIRED', 'Please attach a photograph or verification document');
        }
        const kind = req.body.kind === 'shop_photo' ? 'image' : 'document';
        const uid = req.decodedToken!.uid;
        const uploaded = await storageService.uploadFile(req.file, `retailers/${uid}`, kind);
        res.status(201).json({ asset: uploaded });
      } catch (error) {
        next(error);
      }
    }
  );

  router.post('/register-retailer', verifyFirebaseToken, async (req, res, next) => {
    try {
      const decoded = req.decodedToken!;
      const body = registerRetailerSchema.parse(req.body);

      const existing = await db.user.findUnique({
        where: { firebaseUid: decoded.uid },
        include: { retailer: true },
      });

      if (existing) {
        if (existing.retailer) {
          res.status(200).json({
            message:
              'Your account is awaiting wholesaler verification. You will receive a notification once your account is approved.',
            retailer: existing.retailer,
          });
          return;
        }
        throw new AppError(409, 'USER_EXISTS', 'Account already registered with another role');
      }

      const retailerRole = await db.role.findUnique({ where: { code: 'RETAILER' } });
      if (!retailerRole) {
        throw new AppError(500, 'SYSTEM_CONFIG_ERROR', 'RETAILER role is not seeded in the database');
      }

      const created = await db.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            firebaseUid: decoded.uid,
            email: body.email,
            phoneNumber: decoded.phone_number ?? body.mobileNumber,
            displayName: body.ownerName,
            roleType: UserRoleType.RETAILER,
            roleId: retailerRole.id,
            isActive: true,
          },
        });

        const retailer = await tx.retailer.create({
          data: {
            userId: user.id,
            ownerName: body.ownerName,
            shopName: body.shopName,
            mobileNumber: body.mobileNumber,
            email: body.email,
            shopAddress: body.shopAddress,
            gstin: body.gstin || null,
            businessRegistrationDetails: body.businessRegistrationDetails,
            shopPhotoUrl: body.shopPhotoUrl || null,
            verificationDocuments: body.verificationDocuments.map((doc) => ({
              ...doc,
              uploadedAt: new Date().toISOString(),
            })),
            status: RetailerStatus.PENDING,
          },
        });

        return { user, retailer };
      });

      await syncFirebaseUserClaims(decoded.uid, {
        role: 'RETAILER',
        retailerStatus: 'PENDING',
        isActive: true,
      });

      await notifications.notifyAdminsAndPermittedStaff('manage_retailers', {
        title: 'New Retailer Registration',
        body: `${body.shopName} (${body.ownerName}) registered and awaits manual verification.`,
        type: NotificationType.NEW_RETAILER_REGISTRATION,
        referenceType: 'RETAILER',
        referenceId: created.retailer.id,
      });

      await audit.log({
        actorUserId: created.user.id,
        actorRole: UserRoleType.RETAILER,
        action: 'RETAILER_REGISTERED',
        entityType: 'Retailer',
        entityId: created.retailer.id,
        details: {
          shopName: body.shopName,
          ownerName: body.ownerName,
          gstin: body.gstin || null,
        },
        ipAddress: req.ip,
      });

      res.status(201).json({
        message:
          'Your account is awaiting wholesaler verification. You will receive a notification once your account is approved.',
        retailer: created.retailer,
      });
    } catch (error) {
      next(error);
    }
  });

  router.post('/device-token', authenticate, async (req, res, next) => {
    try {
      const { token, platform } = deviceTokenSchema.parse(req.body);
      const userId = req.authUser!.userId;

      await db.deviceToken.upsert({
        where: { token },
        update: { userId, platform },
        create: { userId, token, platform },
      });

      res.status(200).json({ registered: true });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

