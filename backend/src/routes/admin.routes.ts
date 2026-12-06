import { Router } from 'express';
import { OrderStatus, PrismaClient, RetailerStatus, UserRoleType } from '@prisma/client';
import { z } from 'zod';
import { getFirebaseAuth, isFirebaseConfigured, syncFirebaseUserClaims } from '../config/firebase';
import {
  createAuthenticateMiddleware,
  requirePermission,
  requireRole,
  TokenVerifier,
} from '../middleware/auth.middleware';
import { AuditService } from '../services/audit.service';
import { AppError } from '../utils/errors';

const createStaffSchema = z.object({
  email: z.string().trim().email(),
  fullName: z.string().trim().min(2).max(120),
  phoneNumber: z.string().trim().min(8).max(20).optional(),
  employeeCode: z.string().trim().min(2).max(40),
  designation: z.string().trim().max(100).optional(),
  department: z.string().trim().max(100).optional(),
  permissionCodes: z.array(z.string()).default([]),
  isSuperAdmin: z.boolean().default(false),
  firebaseUid: z.string().trim().optional(),
  temporaryPassword: z.string().min(8).max(64).optional(),
});

const updateStaffSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  designation: z.string().trim().max(100).optional(),
  department: z.string().trim().max(100).optional(),
  isActive: z.boolean().optional(),
  isSuperAdmin: z.boolean().optional(),
  permissionCodes: z.array(z.string()).optional(),
});

const settingsSchema = z.object({
  businessName: z.string().trim().min(2).max(180).optional(),
  supportPhone: z.string().trim().max(30).nullable().optional(),
  supportEmail: z.string().trim().email().nullable().optional(),
  pendingOrderReminderHrs: z.coerce.number().int().min(1).max(168).optional(),
  requireGstin: z.boolean().optional(),
});

export function createAdminRouter(db: PrismaClient, tokenVerifier?: TokenVerifier): Router {
  const router = Router();
  const authenticate = createAuthenticateMiddleware(db, tokenVerifier);
  const audit = new AuditService(db);

  router.use(authenticate);
  router.use(requireRole(UserRoleType.SUPER_ADMIN, UserRoleType.STAFF));

  router.get('/dashboard', async (_req, res, next) => {
    try {
      const [
        totalRegisteredRetailers,
        pendingRetailers,
        approvedRetailers,
        rejectedRetailers,
        suspendedRetailers,
        totalProducts,
        newProductRequests,
        pendingOrders,
        processingOrders,
        dispatchedOrders,
        deliveredOrders,
        rejectedOrders,
        recentOrders,
        recentRetailerRequests,
        categoriesWithCounts,
      ] = await Promise.all([
        db.retailer.count(),
        db.retailer.count({ where: { status: RetailerStatus.PENDING } }),
        db.retailer.count({ where: { status: RetailerStatus.APPROVED } }),
        db.retailer.count({ where: { status: RetailerStatus.REJECTED } }),
        db.retailer.count({ where: { status: RetailerStatus.SUSPENDED } }),
        db.product.count({ where: { isActive: true } }),
        db.order.count({
          where: { status: { in: [OrderStatus.REQUEST_SUBMITTED, OrderStatus.PENDING_ADMIN_APPROVAL] } },
        }),
        db.order.count({ where: { status: OrderStatus.PENDING_ADMIN_APPROVAL } }),
        db.order.count({
          where: {
            status: {
              in: [OrderStatus.ACCEPTED, OrderStatus.PROCESSING_MANUFACTURING, OrderStatus.READY_FOR_DISPATCH],
            },
          },
        }),
        db.order.count({ where: { status: OrderStatus.DISPATCHED } }),
        db.order.count({ where: { status: OrderStatus.DELIVERED } }),
        db.order.count({ where: { status: OrderStatus.REJECTED_CANCELLED } }),
        db.order.findMany({
          include: {
            retailer: { select: { id: true, shopName: true, ownerName: true } },
            items: true,
          },
          orderBy: { requestedAt: 'desc' },
          take: 6,
        }),
        db.retailer.findMany({
          where: { status: RetailerStatus.PENDING },
          orderBy: { createdAt: 'desc' },
          take: 5,
        }),
        db.category.findMany({
          include: {
            _count: { select: { products: { where: { isActive: true } } } },
          },
          orderBy: { sortOrder: 'asc' },
        }),
      ]);

      res.json({
        kpis: {
          totalRegisteredRetailers,
          pendingRetailers,
          approvedRetailers,
          rejectedRetailers,
          suspendedRetailers,
          totalProducts,
          newProductRequests,
          pendingOrders,
          processingOrders,
          dispatchedOrders,
          deliveredOrders,
          rejectedOrders,
        },
        recentOrders,
        recentRetailerRequests,
        categoryBreakdown: categoriesWithCounts.map((c) => ({
          id: c.id,
          name: c.name,
          productCount: c._count.products,
        })),
      });
    } catch (error) {
      next(error);
    }
  });

  router.get('/permissions', async (_req, res, next) => {
    try {
      const permissions = await db.permission.findMany({ orderBy: { code: 'asc' } });
      res.json({ permissions });
    } catch (error) {
      next(error);
    }
  });

  router.get('/staff', requirePermission('manage_staff'), async (_req, res, next) => {
    try {
      const staff = await db.staff.findMany({
        include: {
          user: { select: { id: true, email: true, phoneNumber: true, isActive: true, lastLoginAt: true } },
          permissions: { include: { permission: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
      res.json({ staff });
    } catch (error) {
      next(error);
    }
  });

  router.post('/staff', requirePermission('manage_staff'), async (req, res, next) => {
    try {
      const body = createStaffSchema.parse(req.body);
      const authUser = req.authUser!;

      if (body.isSuperAdmin && !authUser.isSuperAdmin) {
        throw new AppError(403, 'FORBIDDEN', 'Only a Super Admin can grant super-admin privileges');
      }

      const staffRole = await db.role.findUnique({ where: { code: 'STAFF' } });
      if (!staffRole) {
        throw new AppError(500, 'SYSTEM_CONFIG_ERROR', 'STAFF role is not seeded');
      }

      let firebaseUid = body.firebaseUid;
      if (!firebaseUid) {
        if (!isFirebaseConfigured()) {
          throw new AppError(
            400,
            'FIREBASE_UID_REQUIRED',
            'Provide firebaseUid or configure Firebase Admin SDK to provision the staff Firebase user'
          );
        }
        const fbUser = await getFirebaseAuth().createUser({
          email: body.email,
          displayName: body.fullName,
          password: body.temporaryPassword || `GoldLink#${Math.random().toString(36).slice(2, 10)}`,
          ...(body.phoneNumber ? { phoneNumber: body.phoneNumber } : {}),
        });
        firebaseUid = fbUser.uid;
      }

      const permissions = await db.permission.findMany({
        where: { code: { in: body.permissionCodes } },
      });

      const created = await db.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            firebaseUid: firebaseUid!,
            email: body.email,
            phoneNumber: body.phoneNumber ?? null,
            displayName: body.fullName,
            roleType: UserRoleType.STAFF,
            roleId: staffRole.id,
            isActive: true,
          },
        });

        const staff = await tx.staff.create({
          data: {
            userId: user.id,
            employeeCode: body.employeeCode.toUpperCase(),
            fullName: body.fullName,
            designation: body.designation ?? null,
            department: body.department ?? null,
            isSuperAdmin: body.isSuperAdmin,
            isActive: true,
            permissions: {
              create: permissions.map((perm) => ({
                permissionId: perm.id,
                grantedBy: authUser.userId,
              })),
            },
          },
          include: {
            user: { select: { id: true, email: true, phoneNumber: true, isActive: true } },
            permissions: { include: { permission: true } },
          },
        });

        return staff;
      });

      await syncFirebaseUserClaims(firebaseUid!, {
        role: body.isSuperAdmin ? 'SUPER_ADMIN' : 'STAFF',
        canManageProducts: body.isSuperAdmin || body.permissionCodes.includes('manage_products'),
        isActive: true,
      });

      await audit.log({
        actorUserId: authUser.userId,
        actorRole: authUser.roleType,
        action: 'STAFF_CREATED',
        entityType: 'Staff',
        entityId: created.id,
        details: {
          employeeCode: created.employeeCode,
          email: body.email,
          permissions: body.permissionCodes,
          isSuperAdmin: body.isSuperAdmin,
        },
        ipAddress: req.ip,
      });

      res.status(201).json({ staff: created });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/staff/:id', requirePermission('manage_staff'), async (req, res, next) => {
    try {
      const id = String(req.params.id);
      const body = updateStaffSchema.parse(req.body);
      const authUser = req.authUser!;

      const existing = await db.staff.findUnique({
        where: { id },
        include: { user: true, permissions: { include: { permission: true } } },
      });
      if (!existing) {
        throw new AppError(404, 'STAFF_NOT_FOUND', 'Staff member not found');
      }

      if (body.isSuperAdmin !== undefined && !authUser.isSuperAdmin) {
        throw new AppError(403, 'FORBIDDEN', 'Only a Super Admin can modify super-admin privileges');
      }

      const updated = await db.$transaction(async (tx) => {
        if (body.isActive !== undefined) {
          await tx.user.update({
            where: { id: existing.userId },
            data: { isActive: body.isActive },
          });
        }
        if (body.fullName !== undefined) {
          await tx.user.update({
            where: { id: existing.userId },
            data: { displayName: body.fullName },
          });
        }

        if (body.permissionCodes !== undefined) {
          const permissions = await tx.permission.findMany({
            where: { code: { in: body.permissionCodes } },
          });
          await tx.staffPermission.deleteMany({ where: { staffId: id } });
          if (permissions.length > 0) {
            await tx.staffPermission.createMany({
              data: permissions.map((perm) => ({
                staffId: id,
                permissionId: perm.id,
                grantedBy: authUser.userId,
              })),
            });
          }
        }

        return tx.staff.update({
          where: { id },
          data: {
            ...(body.fullName !== undefined ? { fullName: body.fullName } : {}),
            ...(body.designation !== undefined ? { designation: body.designation } : {}),
            ...(body.department !== undefined ? { department: body.department } : {}),
            ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
            ...(body.isSuperAdmin !== undefined ? { isSuperAdmin: body.isSuperAdmin } : {}),
          },
          include: {
            user: { select: { id: true, email: true, phoneNumber: true, isActive: true } },
            permissions: { include: { permission: true } },
          },
        });
      });

      const activePerms = updated.permissions.map((p) => p.permission.code);
      await syncFirebaseUserClaims(existing.user.firebaseUid, {
        role: updated.isSuperAdmin ? 'SUPER_ADMIN' : 'STAFF',
        canManageProducts: updated.isSuperAdmin || activePerms.includes('manage_products'),
        isActive: updated.isActive,
      });

      await audit.log({
        actorUserId: authUser.userId,
        actorRole: authUser.roleType,
        action: 'STAFF_UPDATED',
        entityType: 'Staff',
        entityId: id,
        details: body,
        ipAddress: req.ip,
      });

      res.json({ staff: updated });
    } catch (error) {
      next(error);
    }
  });

  router.get('/audit-logs', requirePermission('view_audit_logs'), async (req, res, next) => {
    try {
      const entityType = typeof req.query.entityType === 'string' ? req.query.entityType : undefined;
      const action = typeof req.query.action === 'string' ? req.query.action : undefined;
      const limit = Math.min(Number(req.query.limit) || 100, 300);

      const logs = await db.auditLog.findMany({
        where: {
          ...(entityType ? { entityType } : {}),
          ...(action ? { action } : {}),
        },
        include: {
          actor: { select: { id: true, displayName: true, email: true, roleType: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
      });

      res.json({ logs });
    } catch (error) {
      next(error);
    }
  });

  router.get('/reports', requirePermission('view_reports'), async (_req, res, next) => {
    try {
      const [retailers, orders, orderItems] = await Promise.all([
        db.retailer.findMany({
          include: {
            orders: {
              include: { items: true },
            },
          },
          orderBy: { shopName: 'asc' },
        }),
        db.order.findMany({
          select: { id: true, status: true, totalAmount: true, requestedAt: true },
        }),
        db.orderItem.findMany({
          include: {
            product: { select: { id: true, productCode: true, name: true, purity: true } },
          },
        }),
      ]);

      const retailerTransactions = retailers.map((r) => {
        const totalOrders = r.orders.length;
        const deliveredOrders = r.orders.filter((o) => o.status === OrderStatus.DELIVERED).length;
        const totalValue = r.orders
          .filter((o) => o.status !== OrderStatus.REJECTED_CANCELLED)
          .reduce((sum, o) => sum + Number(o.totalAmount), 0);
        const totalQuantity = r.orders.reduce(
          (sum, o) => sum + o.items.reduce((s, item) => s + item.quantity, 0),
          0
        );
        return {
          retailerId: r.id,
          shopName: r.shopName,
          ownerName: r.ownerName,
          status: r.status,
          totalOrders,
          deliveredOrders,
          totalQuantity,
          totalValue,
        };
      });

      const productDemandMap = new Map<
        string,
        { productId: string; productCode: string; name: string; requests: number; totalQty: number; revenue: number }
      >();
      for (const item of orderItems) {
        const current = productDemandMap.get(item.productId) ?? {
          productId: item.productId,
          productCode: item.productCodeSnapshot,
          name: item.productNameSnapshot,
          requests: 0,
          totalQty: 0,
          revenue: 0,
        };
        current.requests += 1;
        current.totalQty += item.quantity;
        current.revenue += Number(item.lineTotal);
        productDemandMap.set(item.productId, current);
      }

      const statusCounts = Object.values(OrderStatus).map((status) => ({
        status,
        count: orders.filter((o) => o.status === status).length,
        value: orders
          .filter((o) => o.status === status)
          .reduce((sum, o) => sum + Number(o.totalAmount), 0),
      }));

      res.json({
        retailerTransactions,
        topProducts: Array.from(productDemandMap.values()).sort((a, b) => b.totalQty - a.totalQty).slice(0, 15),
        statusBreakdown: statusCounts,
      });
    } catch (error) {
      next(error);
    }
  });

  router.get('/settings', requirePermission('manage_settings'), async (_req, res, next) => {
    try {
      const settings = await db.wholesalerSetting.findUnique({ where: { id: 'default' } });
      res.json({ settings });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/settings', requirePermission('manage_settings'), async (req, res, next) => {
    try {
      const body = settingsSchema.parse(req.body);
      const settings = await db.wholesalerSetting.upsert({
        where: { id: 'default' },
        update: body,
        create: { id: 'default', ...body },
      });

      await audit.log({
        actorUserId: req.authUser!.userId,
        actorRole: req.authUser!.roleType,
        action: 'SETTINGS_UPDATED',
        entityType: 'WholesalerSetting',
        entityId: 'default',
        details: body,
        ipAddress: req.ip,
      });

      res.json({ settings });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

