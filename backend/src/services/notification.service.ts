import { NotificationType, PrismaClient, UserRoleType } from '@prisma/client';
import { getFirebaseMessaging, isFirebaseConfigured } from '../config/firebase';
import { prisma as defaultPrisma } from '../config/prisma';

export interface CreateNotificationInput {
  userId: string;
  title: string;
  body: string;
  type: NotificationType;
  referenceType?: string;
  referenceId?: string;
}

export class NotificationService {
  constructor(private readonly db: PrismaClient = defaultPrisma) {}

  async notifyUser(input: CreateNotificationInput): Promise<void> {
    await this.db.notification.create({
      data: {
        userId: input.userId,
        title: input.title,
        body: input.body,
        type: input.type,
        referenceType: input.referenceType ?? null,
        referenceId: input.referenceId ?? null,
      },
    });

    await this.sendPushToUsers([input.userId], {
      title: input.title,
      body: input.body,
      data: {
        type: input.type,
        referenceType: input.referenceType ?? '',
        referenceId: input.referenceId ?? '',
      },
    });
  }

  async notifyAdminsAndPermittedStaff(
    permissionCode: string,
    payload: Omit<CreateNotificationInput, 'userId'>
  ): Promise<void> {
    const users = await this.db.user.findMany({
      where: {
        isActive: true,
        OR: [
          { roleType: UserRoleType.SUPER_ADMIN },
          {
            roleType: UserRoleType.STAFF,
            staff: {
              isActive: true,
              OR: [
                { isSuperAdmin: true },
                { permissions: { some: { permission: { code: permissionCode } } } },
              ],
            },
          },
        ],
      },
      select: { id: true },
    });

    if (users.length === 0) {
      return;
    }

    const userIds = users.map((u) => u.id);

    await this.db.notification.createMany({
      data: userIds.map((userId) => ({
        userId,
        title: payload.title,
        body: payload.body,
        type: payload.type,
        referenceType: payload.referenceType ?? null,
        referenceId: payload.referenceId ?? null,
      })),
    });

    await this.sendPushToUsers(userIds, {
      title: payload.title,
      body: payload.body,
      data: {
        type: payload.type,
        referenceType: payload.referenceType ?? '',
        referenceId: payload.referenceId ?? '',
      },
    });
  }

  private async sendPushToUsers(
    userIds: string[],
    message: { title: string; body: string; data: Record<string, string> }
  ): Promise<void> {
    if (!isFirebaseConfigured() || userIds.length === 0) {
      return;
    }

    const deviceTokens = await this.db.deviceToken.findMany({
      where: { userId: { in: userIds } },
      select: { id: true, token: true },
    });

    if (deviceTokens.length === 0) {
      return;
    }

    const tokens = deviceTokens.map((d) => d.token);

    try {
      const messaging = getFirebaseMessaging();
      const response = await messaging.sendEachForMulticast({
        tokens,
        notification: {
          title: message.title,
          body: message.body,
        },
        data: message.data,
        android: {
          priority: 'high',
          notification: {
            channelId: 'goldlink_alerts',
            sound: 'default',
          },
        },
      });

      // Clean up invalid / unregistered FCM tokens
      const invalidTokens: string[] = [];
      response.responses.forEach((res, idx) => {
        if (!res.success) {
          const code = res.error?.code;
          if (
            code === 'messaging/registration-token-not-registered' ||
            code === 'messaging/invalid-registration-token'
          ) {
            invalidTokens.push(tokens[idx]);
          }
        }
      });

      if (invalidTokens.length > 0) {
        await this.db.deviceToken.deleteMany({
          where: { token: { in: invalidTokens } },
        });
      }
    } catch (error) {
      console.warn('FCM push dispatch warning:', error);
    }
  }
}

export const notificationService = new NotificationService();

