import { Prisma, PrismaClient, UserRoleType } from '@prisma/client';
import { prisma as defaultPrisma } from '../config/prisma';

export interface AuditLogInput {
  actorUserId?: string | null;
  actorRole?: UserRoleType | null;
  action: string;
  entityType: string;
  entityId: string;
  details?: Record<string, unknown>;
  ipAddress?: string | null;
}

export class AuditService {
  constructor(private readonly db: PrismaClient = defaultPrisma) {}

  async log(input: AuditLogInput): Promise<void> {
    try {
      await this.db.auditLog.create({
        data: {
          actorUserId: input.actorUserId ?? null,
          actorRole: input.actorRole ?? null,
          action: input.action,
          entityType: input.entityType,
          entityId: input.entityId,
          details: (input.details ?? {}) as Prisma.InputJsonValue,
          ipAddress: input.ipAddress ?? null,
        },
      });
    } catch (error) {
      console.error('Failed to write audit log:', error);
    }
  }
}

export const auditService = new AuditService();

