import { NotificationType, OrderStatus, PrismaClient, UserRoleType } from '@prisma/client';
import { prisma as defaultPrisma } from '../config/prisma';
import { AppError } from '../utils/errors';
import { AuditService } from './audit.service';
import { NotificationService } from './notification.service';

export const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  REQUEST_SUBMITTED: [
    OrderStatus.PENDING_ADMIN_APPROVAL,
    OrderStatus.ACCEPTED,
    OrderStatus.REJECTED_CANCELLED,
  ],
  PENDING_ADMIN_APPROVAL: [OrderStatus.ACCEPTED, OrderStatus.REJECTED_CANCELLED],
  ACCEPTED: [
    OrderStatus.PROCESSING_MANUFACTURING,
    OrderStatus.READY_FOR_DISPATCH,
    OrderStatus.REJECTED_CANCELLED,
  ],
  PROCESSING_MANUFACTURING: [OrderStatus.READY_FOR_DISPATCH, OrderStatus.REJECTED_CANCELLED],
  READY_FOR_DISPATCH: [OrderStatus.DISPATCHED, OrderStatus.REJECTED_CANCELLED],
  DISPATCHED: [OrderStatus.DELIVERED],
  DELIVERED: [],
  REJECTED_CANCELLED: [],
};

const STATUS_NOTIFICATION_MAP: Record<
  OrderStatus,
  { type: NotificationType; title: string; verb: string }
> = {
  REQUEST_SUBMITTED: {
    type: NotificationType.NEW_ORDER_REQUEST,
    title: 'Order Request Submitted',
    verb: 'has been submitted',
  },
  PENDING_ADMIN_APPROVAL: {
    type: NotificationType.NEW_ORDER_REQUEST,
    title: 'Order Pending Wholesaler Approval',
    verb: 'is awaiting wholesaler approval',
  },
  ACCEPTED: {
    type: NotificationType.ORDER_ACCEPTED,
    title: 'Order Request Accepted',
    verb: 'has been accepted by the wholesaler',
  },
  PROCESSING_MANUFACTURING: {
    type: NotificationType.ORDER_PROCESSING,
    title: 'Order In Processing / Manufacturing',
    verb: 'is now in processing and manufacturing',
  },
  READY_FOR_DISPATCH: {
    type: NotificationType.ORDER_READY,
    title: 'Order Ready for Dispatch',
    verb: 'is ready for dispatch',
  },
  DISPATCHED: {
    type: NotificationType.ORDER_DISPATCHED,
    title: 'Order Dispatched',
    verb: 'has been dispatched',
  },
  DELIVERED: {
    type: NotificationType.ORDER_DELIVERED,
    title: 'Order Delivered',
    verb: 'has been marked as delivered',
  },
  REJECTED_CANCELLED: {
    type: NotificationType.ORDER_REJECTED,
    title: 'Order Rejected / Cancelled',
    verb: 'was rejected or cancelled',
  },
};

export function isDeliveryOnlyTransition(toStatus: OrderStatus): boolean {
  return (
    toStatus === OrderStatus.PROCESSING_MANUFACTURING ||
    toStatus === OrderStatus.READY_FOR_DISPATCH ||
    toStatus === OrderStatus.DISPATCHED ||
    toStatus === OrderStatus.DELIVERED
  );
}

export class OrderService {
  constructor(
    private readonly db: PrismaClient = defaultPrisma,
    private readonly notifications: NotificationService = new NotificationService(db),
    private readonly audit: AuditService = new AuditService(db)
  ) {}

  async generateOrderNumber(): Promise<string> {
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const count = await this.db.order.count();
    const seq = String(count + 1).padStart(4, '0');
    const rand = Math.random().toString(36).slice(2, 5).toUpperCase();
    return `ORD-${datePart}-${seq}-${rand}`;
  }

  async updateOrderStatus(params: {
    orderId: string;
    toStatus: OrderStatus;
    actorUserId: string;
    actorRole: UserRoleType;
    note?: string;
    rejectionReason?: string;
    ipAddress?: string | null;
  }) {
    const order = await this.db.order.findUnique({
      where: { id: params.orderId },
      include: {
        retailer: { include: { user: true } },
        items: true,
      },
    });

    if (!order) {
      throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found');
    }

    if (order.status === params.toStatus) {
      throw new AppError(400, 'SAME_STATUS', `Order is already in status ${params.toStatus}`);
    }

    const allowedNext = ALLOWED_ORDER_TRANSITIONS[order.status];
    if (!allowedNext.includes(params.toStatus)) {
      throw new AppError(
        400,
        'INVALID_STATUS_TRANSITION',
        `Cannot transition order from ${order.status} to ${params.toStatus}`,
        { currentStatus: order.status, allowedTransitions: allowedNext }
      );
    }

    const now = new Date();
    const timestampPatch: Record<string, Date> = {};
    if (params.toStatus === OrderStatus.ACCEPTED) timestampPatch.acceptedAt = now;
    if (params.toStatus === OrderStatus.PROCESSING_MANUFACTURING) timestampPatch.processingAt = now;
    if (params.toStatus === OrderStatus.READY_FOR_DISPATCH) timestampPatch.readyForDispatchAt = now;
    if (params.toStatus === OrderStatus.DISPATCHED) timestampPatch.dispatchedAt = now;
    if (params.toStatus === OrderStatus.DELIVERED) timestampPatch.deliveredAt = now;
    if (params.toStatus === OrderStatus.REJECTED_CANCELLED) timestampPatch.rejectedCancelledAt = now;

    const updated = await this.db.$transaction(async (tx) => {
      const updatedOrder = await tx.order.update({
        where: { id: order.id },
        data: {
          status: params.toStatus,
          ...(params.rejectionReason ? { rejectionReason: params.rejectionReason } : {}),
          ...(params.note ? { adminNotes: params.note } : {}),
          ...timestampPatch,
        },
        include: {
          retailer: true,
          items: { include: { product: true } },
          statusHistory: { orderBy: { createdAt: 'asc' } },
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: order.status,
          toStatus: params.toStatus,
          changedByUserId: params.actorUserId,
          note: params.note || params.rejectionReason || null,
        },
      });

      return updatedOrder;
    });

    const notifMeta = STATUS_NOTIFICATION_MAP[params.toStatus];
    await this.notifications.notifyUser({
      userId: order.retailer.userId,
      title: notifMeta.title,
      body: `Order ${order.orderNumber} ${notifMeta.verb}.${params.rejectionReason ? ` Reason: ${params.rejectionReason}` : ''}`,
      type: notifMeta.type,
      referenceType: 'ORDER',
      referenceId: order.id,
    });

    await this.audit.log({
      actorUserId: params.actorUserId,
      actorRole: params.actorRole,
      action: 'ORDER_STATUS_UPDATED',
      entityType: 'Order',
      entityId: order.id,
      details: {
        orderNumber: order.orderNumber,
        fromStatus: order.status,
        toStatus: params.toStatus,
        note: params.note ?? null,
        rejectionReason: params.rejectionReason ?? null,
      },
      ipAddress: params.ipAddress,
    });

    return updated;
  }
}

