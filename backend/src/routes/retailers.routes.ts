import { Router } from 'express';
import { NotificationType, Prisma, PrismaClient, RetailerStatus } from '@prisma/client';
import { z } from 'zod';
import { syncFirebaseUserClaims } from '../config/firebase';
import {
  createAuthenticateMiddleware,
  requirePermission,
  TokenVerifier,
} from '../middleware/auth.middleware';
import { AuditService } from '../services/audit.service';
import { NotificationService } from '../services/notification.service';
import { AppError } from '../utils/errors';

const rejectSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});

const suspendSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});

const approveSchema = z.object({
  notes: z.string().trim().max(500).optional(),
});

const permissionsSchema = z.object({
  canViewPrices: z.boolean().optional(),
  canPlaceOrders: z.boolean().optional(),
});

export function createRetailersRouter(db: PrismaClient, tokenVerifier?: TokenVerifier): Router {
  const router = Router();
  const authenticate = createAuthenticateMiddleware(db, tokenVerifier);
  const audit = new AuditService(db);
  const notifications = new NotificationService(db);

  router.use(authenticate);

  router.get('/', requirePermission('view_retailers', 'manage_retailers'), async (req, res, next) => {
    try {
      const status = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : undefined;

      const where: Prisma.RetailerWhereInput = {};
      if (status && Object.values(RetailerStatus).includes(status as RetailerStatus)) {
        where.status = status as RetailerStatus;
      }
      if (search) {
        where.OR = [
          { shopName: { contains: search, mode: 'insensitive' } },
          { ownerName: { contains: search, mode: 'insensitive' } },
          { mobileNumber: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
          { gstin: { contains: search, mode: 'insensitive' } },
        ];
      }

      const retailers = await db.retailer.findMany({
        where,
        include: {
          user: { select: { id: true, isActive: true, lastLoginAt: true, firebaseUid: true } },
          _count: { select: { orders: true } },
        },
        orderBy: { createdAt: 'desc' },
      });

      res.json({ retailers });
    } catch (error) {
      next(error);
    }
  });

  router.get('/:id', requirePermission('view_retailers', 'manage_retailers'), async (req, res, next) => {
    try {
      const retailer = await db.retailer.findUnique({
        where: { id: String(req.params.id) },
        include: {
          user: { select: { id: true, isActive: true, lastLoginAt: true, firebaseUid: true } },
          reviewedBy: { select: { id: true, displayName: true, email: true } },
          orders: {
            include: { items: true },
            orderBy: { requestedAt: 'desc' },
            take: 50,
          },
        },
      });

      if (!retailer) {
        throw new AppError(404, 'RETAILER_NOT_FOUND', 'Retailer account not found');
      }

      const totalOrderValue = retailer.orders.reduce((sum, o) => sum + Number(o.totalAmount), 0);

      res.json({
        retailer,
        transactionSummary: {
          totalOrders: retailer.orders.length,
          totalOrderValue,
        },
      });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/:id/approve', requirePermission('manage_retailers'), async (req, res, next) => {
    try {
      const { notes } = approveSchema.parse(req.body ?? {});
      const retailer = await db.retailer.findUnique({
        where: { id: String(req.params.id) },
        include: { user: true },
      });

      if (!retailer) {
        throw new AppError(404, 'RETAILER_NOT_FOUND', 'Retailer not found');
      }

      const updated = await db.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: retailer.userId },
          data: { isActive: true },
        });
        return tx.retailer.update({
          where: { id: retailer.id },
          data: {
            status: RetailerStatus.APPROVED,
            reviewNotes: notes ?? retailer.reviewNotes,
            rejectionReason: null,
            suspensionReason: null,
            reviewedByUserId: req.authUser!.userId,
            approvedAt: new Date(),
          },
        });
      });

      await syncFirebaseUserClaims(retailer.user.firebaseUid, {
        role: 'RETAILER',
        retailerStatus: 'APPROVED',
        isActive: true,
      });

      await notifications.notifyUser({
        userId: retailer.userId,
        title: 'Retailer Account Approved',
        body: `Welcome to GoldLink! Your shop "${retailer.shopName}" has been verified. You can now access the private gold jewellery catalogue.`,
        type: NotificationType.RETAILER_APPROVED,
        referenceType: 'RETAILER',
        referenceId: retailer.id,
      });

      await audit.log({
        actorUserId: req.authUser!.userId,
        actorRole: req.authUser!.roleType,
        action: 'RETAILER_APPROVED',
        entityType: 'Retailer',
        entityId: retailer.id,
        details: { shopName: retailer.shopName, notes: notes ?? null },
        ipAddress: req.ip,
      });

      res.json({ retailer: updated });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/:id/reject', requirePermission('manage_retailers'), async (req, res, next) => {
    try {
      const { reason } = rejectSchema.parse(req.body);
      const retailer = await db.retailer.findUnique({
        where: { id: String(req.params.id) },
        include: { user: true },
      });

      if (!retailer) {
        throw new AppError(404, 'RETAILER_NOT_FOUND', 'Retailer not found');
      }

      const updated = await db.retailer.update({
        where: { id: retailer.id },
        data: {
          status: RetailerStatus.REJECTED,
          rejectionReason: reason,
          reviewedByUserId: req.authUser!.userId,
          rejectedAt: new Date(),
        },
      });

      await syncFirebaseUserClaims(retailer.user.firebaseUid, {
        role: 'RETAILER',
        retailerStatus: 'REJECTED',
        isActive: true,
      });

      await notifications.notifyUser({
        userId: retailer.userId,
        title: 'Retailer Verification Update',
        body: `Your registration for "${retailer.shopName}" was not approved. Reason: ${reason}`,
        type: NotificationType.RETAILER_REJECTED,
        referenceType: 'RETAILER',
        referenceId: retailer.id,
      });

      await audit.log({
        actorUserId: req.authUser!.userId,
        actorRole: req.authUser!.roleType,
        action: 'RETAILER_REJECTED',
        entityType: 'Retailer',
        entityId: retailer.id,
        details: { shopName: retailer.shopName, reason },
        ipAddress: req.ip,
      });

      res.json({ retailer: updated });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/:id/suspend', requirePermission('manage_retailers'), async (req, res, next) => {
    try {
      const { reason } = suspendSchema.parse(req.body);
      const retailer = await db.retailer.findUnique({
        where: { id: String(req.params.id) },
        include: { user: true },
      });

      if (!retailer) {
        throw new AppError(404, 'RETAILER_NOT_FOUND', 'Retailer not found');
      }

      const updated = await db.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: retailer.userId },
          data: { isActive: false },
        });
        return tx.retailer.update({
          where: { id: retailer.id },
          data: {
            status: RetailerStatus.SUSPENDED,
            suspensionReason: reason,
            reviewedByUserId: req.authUser!.userId,
            suspendedAt: new Date(),
          },
        });
      });

      await syncFirebaseUserClaims(retailer.user.firebaseUid, {
        role: 'RETAILER',
        retailerStatus: 'SUSPENDED',
        isActive: false,
      });

      await notifications.notifyUser({
        userId: retailer.userId,
        title: 'Retailer Account Suspended',
        body: `Your GoldLink access for "${retailer.shopName}" has been suspended. Reason: ${reason}`,
        type: NotificationType.RETAILER_SUSPENDED,
        referenceType: 'RETAILER',
        referenceId: retailer.id,
      });

      await audit.log({
        actorUserId: req.authUser!.userId,
        actorRole: req.authUser!.roleType,
        action: 'RETAILER_SUSPENDED',
        entityType: 'Retailer',
        entityId: retailer.id,
        details: { shopName: retailer.shopName, reason },
        ipAddress: req.ip,
      });

      res.json({ retailer: updated });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/:id/reactivate', requirePermission('manage_retailers'), async (req, res, next) => {
    try {
      const retailer = await db.retailer.findUnique({
        where: { id: String(req.params.id) },
        include: { user: true },
      });

      if (!retailer) {
        throw new AppError(404, 'RETAILER_NOT_FOUND', 'Retailer not found');
      }

      const updated = await db.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: retailer.userId },
          data: { isActive: true },
        });
        return tx.retailer.update({
          where: { id: retailer.id },
          data: {
            status: RetailerStatus.APPROVED,
            suspensionReason: null,
            rejectionReason: null,
            reviewedByUserId: req.authUser!.userId,
            approvedAt: new Date(),
          },
        });
      });

      await syncFirebaseUserClaims(retailer.user.firebaseUid, {
        role: 'RETAILER',
        retailerStatus: 'APPROVED',
        isActive: true,
      });

      await notifications.notifyUser({
        userId: retailer.userId,
        title: 'Retailer Account Reactivated',
        body: `Your GoldLink wholesale access for "${retailer.shopName}" has been reactivated.`,
        type: NotificationType.RETAILER_APPROVED,
        referenceType: 'RETAILER',
        referenceId: retailer.id,
      });

      await audit.log({
        actorUserId: req.authUser!.userId,
        actorRole: req.authUser!.roleType,
        action: 'RETAILER_REACTIVATED',
        entityType: 'Retailer',
        entityId: retailer.id,
        details: { shopName: retailer.shopName },
        ipAddress: req.ip,
      });

      res.json({ retailer: updated });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/:id/permissions', requirePermission('manage_retailers'), async (req, res, next) => {
    try {
      const body = permissionsSchema.parse(req.body);
      const retailer = await db.retailer.findUnique({ where: { id: String(req.params.id) } });
      if (!retailer) {
        throw new AppError(404, 'RETAILER_NOT_FOUND', 'Retailer not found');
      }

      const updated = await db.retailer.update({
        where: { id: retailer.id },
        data: {
          ...(body.canViewPrices !== undefined ? { canViewPrices: body.canViewPrices } : {}),
          ...(body.canPlaceOrders !== undefined ? { canPlaceOrders: body.canPlaceOrders } : {}),
        },
      });

      await audit.log({
        actorUserId: req.authUser!.userId,
        actorRole: req.authUser!.roleType,
        action: 'RETAILER_PERMISSIONS_UPDATED',
        entityType: 'Retailer',
        entityId: retailer.id,
        details: body,
        ipAddress: req.ip,
      });

      res.json({ retailer: updated });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

