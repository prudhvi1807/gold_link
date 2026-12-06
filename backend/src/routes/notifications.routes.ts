import { Router } from 'express';
import { NotificationType, OrderStatus, PrismaClient } from '@prisma/client';
import {
  createAuthenticateMiddleware,
  requirePermission,
  TokenVerifier,
} from '../middleware/auth.middleware';
import { NotificationService } from '../services/notification.service';
import { AppError } from '../utils/errors';

export function createNotificationsRouter(db: PrismaClient, tokenVerifier?: TokenVerifier): Router {
  const router = Router();
  const authenticate = createAuthenticateMiddleware(db, tokenVerifier);
  const notifications = new NotificationService(db);

  router.use(authenticate);

  router.get('/', async (req, res, next) => {
    try {
      const userId = req.authUser!.userId;
      const limit = Math.min(Number(req.query.limit) || 50, 100);

      const [items, unreadCount] = await Promise.all([
        db.notification.findMany({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          take: limit,
        }),
        db.notification.count({
          where: { userId, isRead: false },
        }),
      ]);

      res.json({ notifications: items, unreadCount });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/:id/read', async (req, res, next) => {
    try {
      const userId = req.authUser!.userId;
      const id = String(req.params.id);

      const existing = await db.notification.findFirst({
        where: { id, userId },
      });
      if (!existing) {
        throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found');
      }

      const updated = await db.notification.update({
        where: { id },
        data: { isRead: true, readAt: existing.readAt ?? new Date() },
      });

      res.json({ notification: updated });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/read-all', async (req, res, next) => {
    try {
      const userId = req.authUser!.userId;
      await db.notification.updateMany({
        where: { userId, isRead: false },
        data: { isRead: true, readAt: new Date() },
      });
      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  });

  router.post(
    '/send-pending-reminders',
    requirePermission('manage_orders'),
    async (_req, res, next) => {
      try {
        const setting = await db.wholesalerSetting.findUnique({ where: { id: 'default' } });
        const hours = setting?.pendingOrderReminderHrs ?? 24;
        const threshold = new Date(Date.now() - hours * 60 * 60 * 1000);

        const staleCount = await db.order.count({
          where: {
            status: OrderStatus.PENDING_ADMIN_APPROVAL,
            requestedAt: { lte: threshold },
          },
        });

        if (staleCount > 0) {
          await notifications.notifyAdminsAndPermittedStaff('manage_orders', {
            title: 'Pending Order Reminder',
            body: `${staleCount} order request${staleCount > 1 ? 's have' : ' has'} been awaiting wholesaler approval for over ${hours} hours.`,
            type: NotificationType.PENDING_ORDER_REMINDER,
            referenceType: 'ORDER',
          });
        }

        res.json({ remindedCount: staleCount });
      } catch (error) {
        next(error);
      }
    }
  );

  return router;
}

