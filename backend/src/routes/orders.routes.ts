import { Router } from 'express';
import {
  NotificationType,
  OrderStatus,
  Prisma,
  PrismaClient,
  ProductAvailability,
  UserRoleType,
} from '@prisma/client';
import { z } from 'zod';
import {
  createAuthenticateMiddleware,
  requireApprovedRetailer,
  TokenVerifier,
} from '../middleware/auth.middleware';
import { AuditService } from '../services/audit.service';
import { NotificationService } from '../services/notification.service';
import { isDeliveryOnlyTransition, OrderService } from '../services/order.service';
import { AppError } from '../utils/errors';

const createOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        quantity: z.coerce.number().int().min(1).max(1000),
        requestedWeightGrams: z.coerce.number().positive().optional(),
      })
    )
    .min(1),
  specialInstructions: z.string().trim().max(1000).optional(),
});

const updateStatusSchema = z.object({
  status: z.nativeEnum(OrderStatus),
  note: z.string().trim().max(500).optional(),
  rejectionReason: z.string().trim().max(500).optional(),
});

const cancelRequestSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});

export function createOrdersRouter(db: PrismaClient, tokenVerifier?: TokenVerifier): Router {
  const router = Router();
  const authenticate = createAuthenticateMiddleware(db, tokenVerifier);
  const audit = new AuditService(db);
  const notifications = new NotificationService(db);
  const orderService = new OrderService(db, notifications, audit);

  router.use(authenticate);

  router.post('/', requireApprovedRetailer, async (req, res, next) => {
    try {
      const authUser = req.authUser!;
      if (!authUser.retailer?.canPlaceOrders) {
        throw new AppError(
          403,
          'ORDERING_DISABLED',
          'Your shop currently does not have permission to submit order requests'
        );
      }

      const body = createOrderSchema.parse(req.body);

      const productIds = body.items.map((item) => item.productId);
      const products = await db.product.findMany({
        where: { id: { in: productIds }, isActive: true },
      });

      const productMap = new Map(products.map((p) => [p.id, p]));

      let totalAmount = 0;
      const preparedItems: Array<{
        productId: string;
        productCodeSnapshot: string;
        productNameSnapshot: string;
        puritySnapshot: (typeof products)[number]['purity'];
        quantity: number;
        requestedWeightGrams: number | null;
        unitPriceSnapshot: Prisma.Decimal;
        makingChargesSnapshot: Prisma.Decimal;
        lineTotal: number;
      }> = [];

      for (const reqItem of body.items) {
        const product = productMap.get(reqItem.productId);
        if (!product) {
          throw new AppError(404, 'PRODUCT_NOT_FOUND', `Product ${reqItem.productId} is not available`);
        }
        if (product.availability === ProductAvailability.OUT_OF_STOCK) {
          throw new AppError(
            400,
            'PRODUCT_OUT_OF_STOCK',
            `Product ${product.productCode} (${product.name}) is currently out of stock`
          );
        }

        // Server-authoritative pricing: retailers cannot inject or modify prices
        const unitPrice = Number(product.price);
        const lineTotal = unitPrice * reqItem.quantity;
        totalAmount += lineTotal;

        preparedItems.push({
          productId: product.id,
          productCodeSnapshot: product.productCode,
          productNameSnapshot: product.name,
          puritySnapshot: product.purity,
          quantity: reqItem.quantity,
          requestedWeightGrams: reqItem.requestedWeightGrams ?? null,
          unitPriceSnapshot: product.price,
          makingChargesSnapshot: product.makingCharges,
          lineTotal,
        });
      }

      const orderNumber = await orderService.generateOrderNumber();

      const createdOrder = await db.$transaction(async (tx) => {
        const order = await tx.order.create({
          data: {
            orderNumber,
            retailerId: authUser.retailer!.id,
            status: OrderStatus.PENDING_ADMIN_APPROVAL,
            totalAmount,
            specialInstructions: body.specialInstructions ?? null,
            items: {
              create: preparedItems,
            },
            statusHistory: {
              create: [
                {
                  fromStatus: null,
                  toStatus: OrderStatus.REQUEST_SUBMITTED,
                  changedByUserId: authUser.userId,
                  note: 'Order request submitted by retailer',
                },
                {
                  fromStatus: OrderStatus.REQUEST_SUBMITTED,
                  toStatus: OrderStatus.PENDING_ADMIN_APPROVAL,
                  changedByUserId: authUser.userId,
                  note: 'Queued for wholesaler review',
                },
              ],
            },
          },
          include: {
            retailer: true,
            items: { include: { product: { include: { images: true } } } },
            statusHistory: { orderBy: { createdAt: 'asc' } },
          },
        });

        return order;
      });

      await notifications.notifyAdminsAndPermittedStaff('manage_orders', {
        title: 'New Jewellery Order Request',
        body: `${authUser.retailer.shopName} submitted order ${orderNumber} (${preparedItems.length} item${preparedItems.length > 1 ? 's' : ''}).`,
        type: NotificationType.NEW_ORDER_REQUEST,
        referenceType: 'ORDER',
        referenceId: createdOrder.id,
      });

      await audit.log({
        actorUserId: authUser.userId,
        actorRole: authUser.roleType,
        action: 'ORDER_REQUEST_SUBMITTED',
        entityType: 'Order',
        entityId: createdOrder.id,
        details: {
          orderNumber,
          retailerId: authUser.retailer.id,
          totalAmount,
          itemCount: preparedItems.length,
        },
        ipAddress: req.ip,
      });

      res.status(201).json({ order: createdOrder });
    } catch (error) {
      next(error);
    }
  });

  router.get('/', async (req, res, next) => {
    try {
      const authUser = req.authUser!;
      const status = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : undefined;
      const retailerIdFilter =
        typeof req.query.retailerId === 'string' ? req.query.retailerId : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : undefined;

      const where: Prisma.OrderWhereInput = {};

      if (authUser.roleType === UserRoleType.RETAILER) {
        if (!authUser.retailer || authUser.retailer.status !== 'APPROVED') {
          throw new AppError(403, 'RETAILER_NOT_APPROVED', 'Only approved retailers can view orders');
        }
        // Strict tenant isolation: retailer only sees their own orders
        where.retailerId = authUser.retailer.id;
      } else {
        const canAccessOrders =
          authUser.isSuperAdmin ||
          authUser.permissions.includes('manage_orders') ||
          authUser.permissions.includes('update_delivery_status');
        if (!canAccessOrders) {
          throw new AppError(403, 'INSUFFICIENT_PERMISSIONS', 'Missing permission to view orders');
        }
        if (retailerIdFilter) {
          where.retailerId = retailerIdFilter;
        }
      }

      if (status && Object.values(OrderStatus).includes(status as OrderStatus)) {
        where.status = status as OrderStatus;
      }

      if (search) {
        where.OR = [
          { orderNumber: { contains: search, mode: 'insensitive' } },
          { retailer: { shopName: { contains: search, mode: 'insensitive' } } },
          {
            items: {
              some: {
                OR: [
                  { productCodeSnapshot: { contains: search, mode: 'insensitive' } },
                  { productNameSnapshot: { contains: search, mode: 'insensitive' } },
                ],
              },
            },
          },
        ];
      }

      const orders = await db.order.findMany({
        where,
        include: {
          retailer: {
            select: { id: true, shopName: true, ownerName: true, mobileNumber: true },
          },
          items: {
            include: {
              product: {
                include: {
                  images: { orderBy: { sortOrder: 'asc' }, take: 1 },
                },
              },
            },
          },
          statusHistory: { orderBy: { createdAt: 'asc' } },
        },
        orderBy: { requestedAt: 'desc' },
      });

      res.json({ orders });
    } catch (error) {
      next(error);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const authUser = req.authUser!;
      const id = String(req.params.id);

      const order = await db.order.findFirst({
        where: { OR: [{ id }, { orderNumber: id }] },
        include: {
          retailer: true,
          items: {
            include: {
              product: {
                include: {
                  category: true,
                  images: { orderBy: { sortOrder: 'asc' } },
                },
              },
            },
          },
          statusHistory: {
            include: {
              changedBy: { select: { id: true, displayName: true, roleType: true } },
            },
            orderBy: { createdAt: 'asc' },
          },
        },
      });

      if (!order) {
        throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found');
      }

      if (authUser.roleType === UserRoleType.RETAILER) {
        if (!authUser.retailer || authUser.retailer.status !== 'APPROVED') {
          throw new AppError(403, 'RETAILER_NOT_APPROVED', 'Only approved retailers can view orders');
        }
        if (order.retailerId !== authUser.retailer.id) {
          throw new AppError(403, 'FORBIDDEN', 'You can only view your own shop orders');
        }
      } else {
        const canAccessOrders =
          authUser.isSuperAdmin ||
          authUser.permissions.includes('manage_orders') ||
          authUser.permissions.includes('update_delivery_status');
        if (!canAccessOrders) {
          throw new AppError(403, 'INSUFFICIENT_PERMISSIONS', 'Missing permission to view order details');
        }
      }

      res.json({ order });
    } catch (error) {
      next(error);
    }
  });

  router.post('/:id/request-cancellation', requireApprovedRetailer, async (req, res, next) => {
    try {
      const authUser = req.authUser!;
      const { reason } = cancelRequestSchema.parse(req.body);
      const id = String(req.params.id);

      const order = await db.order.findUnique({ where: { id } });
      if (!order) {
        throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found');
      }
      if (order.retailerId !== authUser.retailer!.id) {
        throw new AppError(403, 'FORBIDDEN', 'You can only request cancellation for your own orders');
      }
      if (
        order.status === OrderStatus.DISPATCHED ||
        order.status === OrderStatus.DELIVERED ||
        order.status === OrderStatus.REJECTED_CANCELLED
      ) {
        throw new AppError(
          400,
          'CANCELLATION_NOT_ALLOWED',
          `Cannot request cancellation when order is ${order.status}`
        );
      }

      const updated = await db.order.update({
        where: { id: order.id },
        data: {
          cancellationRequested: true,
          cancellationReason: reason,
          cancellationRequestedAt: new Date(),
        },
      });

      await notifications.notifyAdminsAndPermittedStaff('manage_orders', {
        title: 'Order Cancellation Request',
        body: `${authUser.retailer!.shopName} requested cancellation for order ${order.orderNumber}. Reason: ${reason}`,
        type: NotificationType.ORDER_CANCELLATION_REQUEST,
        referenceType: 'ORDER',
        referenceId: order.id,
      });

      await audit.log({
        actorUserId: authUser.userId,
        actorRole: authUser.roleType,
        action: 'ORDER_CANCELLATION_REQUESTED',
        entityType: 'Order',
        entityId: order.id,
        details: { orderNumber: order.orderNumber, reason },
        ipAddress: req.ip,
      });

      res.json({ order: updated });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/:id/status', async (req, res, next) => {
    try {
      const authUser = req.authUser!;
      if (authUser.roleType === UserRoleType.RETAILER) {
        throw new AppError(403, 'FORBIDDEN', 'Retailers cannot change order status');
      }

      const body = updateStatusSchema.parse(req.body);

      if (!authUser.isSuperAdmin) {
        const hasManageOrders = authUser.permissions.includes('manage_orders');
        const hasDeliveryUpdate = authUser.permissions.includes('update_delivery_status');
        const allowed =
          hasManageOrders || (hasDeliveryUpdate && isDeliveryOnlyTransition(body.status));

        if (!allowed) {
          throw new AppError(
            403,
            'INSUFFICIENT_PERMISSIONS',
            'You do not have permission to perform this order status transition'
          );
        }
      }

      if (body.status === OrderStatus.REJECTED_CANCELLED && !body.rejectionReason && !body.note) {
        throw new AppError(
          400,
          'REASON_REQUIRED',
          'Please provide a rejectionReason or note when rejecting/cancelling an order'
        );
      }

      const updated = await orderService.updateOrderStatus({
        orderId: String(req.params.id),
        toStatus: body.status,
        actorUserId: authUser.userId,
        actorRole: authUser.roleType,
        note: body.note,
        rejectionReason: body.rejectionReason,
        ipAddress: req.ip,
      });

      res.json({ order: updated });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

