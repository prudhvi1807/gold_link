import { NextFunction, Request, Response } from 'express';
import { PrismaClient, RetailerStatus, UserRoleType } from '@prisma/client';
import { getFirebaseAuth, isFirebaseConfigured } from '../config/firebase';
import { prisma as defaultPrisma } from '../config/prisma';
import { AppError } from '../utils/errors';

export interface DecodedAuthToken {
  uid: string;
  email?: string;
  phone_number?: string;
  name?: string;
}

export type TokenVerifier = (idToken: string) => Promise<DecodedAuthToken>;

export const defaultTokenVerifier: TokenVerifier = async (idToken: string) => {
  if (!isFirebaseConfigured()) {
    throw new AppError(
      503,
      'AUTH_NOT_CONFIGURED',
      'Firebase Authentication is not configured on the server.'
    );
  }
  const decoded = await getFirebaseAuth().verifyIdToken(idToken, true);
  return {
    uid: decoded.uid,
    email: decoded.email,
    phone_number: decoded.phone_number,
    name: decoded.name,
  };
};

export interface AuthenticatedContext {
  userId: string;
  firebaseUid: string;
  email: string | null;
  phoneNumber: string | null;
  displayName: string;
  roleType: UserRoleType;
  isActive: boolean;
  isSuperAdmin: boolean;
  permissions: string[];
  retailer: {
    id: string;
    shopName: string;
    status: RetailerStatus;
    canViewPrices: boolean;
    canPlaceOrders: boolean;
  } | null;
  staff: {
    id: string;
    employeeCode: string;
    isSuperAdmin: boolean;
    isActive: boolean;
  } | null;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedContext;
      decodedToken?: DecodedAuthToken;
    }
  }
}

function extractBearerToken(req: Request): string {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError(401, 'UNAUTHORIZED', 'Missing or malformed Authorization Bearer token');
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AppError(401, 'UNAUTHORIZED', 'Empty Bearer token');
  }
  return token;
}

/**
 * Verifies the Firebase ID token without requiring the user row to exist yet.
 * Used exclusively for initial retailer registration or profile bootstrap.
 */
export function createVerifyFirebaseTokenMiddleware(verifier: TokenVerifier = defaultTokenVerifier) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = extractBearerToken(req);
      const decoded = await verifier(token);
      req.decodedToken = decoded;
      next();
    } catch (error) {
      if (error instanceof AppError) {
        next(error);
        return;
      }
      next(new AppError(401, 'INVALID_TOKEN', 'Authentication token is invalid, expired, or revoked'));
    }
  };
}

/**
 * Full authentication middleware: verifies Firebase token AND loads active DB user + permissions.
 */
export function createAuthenticateMiddleware(
  db: PrismaClient = defaultPrisma,
  verifier: TokenVerifier = defaultTokenVerifier
) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = extractBearerToken(req);
      let decoded: DecodedAuthToken;
      try {
        decoded = await verifier(token);
      } catch (err) {
        if (err instanceof AppError) {
          throw err;
        }
        throw new AppError(401, 'INVALID_TOKEN', 'Authentication token is invalid, expired, or revoked');
      }

      req.decodedToken = decoded;

      const user = await db.user.findUnique({
        where: { firebaseUid: decoded.uid },
        include: {
          role: {
            include: {
              permissions: {
                include: { permission: true },
              },
            },
          },
          retailer: true,
          staff: {
            include: {
              permissions: {
                include: { permission: true },
              },
            },
          },
        },
      });

      if (!user) {
        throw new AppError(401, 'USER_NOT_REGISTERED', 'User account is not registered in GoldLink');
      }

      if (!user.isActive) {
        throw new AppError(403, 'ACCOUNT_DISABLED', 'Your account has been deactivated by the wholesaler');
      }

      if (user.roleType === UserRoleType.STAFF && (!user.staff || !user.staff.isActive)) {
        throw new AppError(403, 'STAFF_INACTIVE', 'Your staff access has been suspended');
      }

      const rolePerms = user.role.permissions.map((rp) => rp.permission.code);
      const staffPerms = user.staff ? user.staff.permissions.map((sp) => sp.permission.code) : [];
      const isSuperAdmin =
        user.roleType === UserRoleType.SUPER_ADMIN || Boolean(user.staff?.isSuperAdmin);

      const permissions = isSuperAdmin
        ? Array.from(new Set([...rolePerms, ...staffPerms, 'SUPER_ADMIN_ALL']))
        : Array.from(new Set([...rolePerms, ...staffPerms]));

      req.authUser = {
        userId: user.id,
        firebaseUid: user.firebaseUid,
        email: user.email,
        phoneNumber: user.phoneNumber,
        displayName: user.displayName,
        roleType: user.roleType,
        isActive: user.isActive,
        isSuperAdmin,
        permissions,
        retailer: user.retailer
          ? {
              id: user.retailer.id,
              shopName: user.retailer.shopName,
              status: user.retailer.status,
              canViewPrices: user.retailer.canViewPrices,
              canPlaceOrders: user.retailer.canPlaceOrders,
            }
          : null,
        staff: user.staff
          ? {
              id: user.staff.id,
              employeeCode: user.staff.employeeCode,
              isSuperAdmin: user.staff.isSuperAdmin,
              isActive: user.staff.isActive,
            }
          : null,
      };

      next();
    } catch (error) {
      next(error);
    }
  };
}

export function requireRole(...allowedRoles: UserRoleType[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const authUser = req.authUser;
    if (!authUser) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
      return;
    }
    if (authUser.isSuperAdmin && allowedRoles.includes(UserRoleType.SUPER_ADMIN)) {
      next();
      return;
    }
    if (!allowedRoles.includes(authUser.roleType)) {
      next(new AppError(403, 'FORBIDDEN', 'You do not have role access to this resource'));
      return;
    }
    next();
  };
}

/**
 * Requires SUPER_ADMIN or STAFF with at least one of the listed permissions.
 * Retailers are always rejected.
 */
export function requirePermission(...requiredPermissions: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const authUser = req.authUser;
    if (!authUser) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
      return;
    }
    if (authUser.roleType === UserRoleType.RETAILER) {
      next(new AppError(403, 'FORBIDDEN', 'Retailer accounts cannot access wholesaler operations'));
      return;
    }
    if (authUser.isSuperAdmin) {
      next();
      return;
    }
    const hasAny = requiredPermissions.some((perm) => authUser.permissions.includes(perm));
    if (!hasAny) {
      next(
        new AppError(403, 'INSUFFICIENT_PERMISSIONS', 'Missing required wholesaler permission', {
          required: requiredPermissions,
        })
      );
      return;
    }
    next();
  };
}

/**
 * Strictly blocks PENDING, REJECTED, and SUSPENDED retailers from accessing catalogue or orders.
 */
export function requireApprovedRetailer(req: Request, _res: Response, next: NextFunction): void {
  const authUser = req.authUser;
  if (!authUser) {
    next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    return;
  }
  if (authUser.roleType !== UserRoleType.RETAILER || !authUser.retailer) {
    next(new AppError(403, 'FORBIDDEN', 'Retailer profile required'));
    return;
  }
  if (authUser.retailer.status !== RetailerStatus.APPROVED) {
    next(
      new AppError(
        403,
        `RETAILER_${authUser.retailer.status}`,
        authUser.retailer.status === RetailerStatus.PENDING
          ? 'Your account is awaiting wholesaler verification. Catalogue access is restricted until approval.'
          : authUser.retailer.status === RetailerStatus.REJECTED
            ? 'Your retailer registration was rejected by the wholesaler.'
            : 'Your retailer account has been suspended by the wholesaler.',
        { retailerStatus: authUser.retailer.status }
      )
    );
    return;
  }
  next();
}

/**
 * Allows either an approved retailer OR an authorized wholesaler/staff member.
 */
export function requireCatalogueAccess(req: Request, _res: Response, next: NextFunction): void {
  const authUser = req.authUser;
  if (!authUser) {
    next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    return;
  }
  if (authUser.roleType === UserRoleType.SUPER_ADMIN || authUser.roleType === UserRoleType.STAFF) {
    next();
    return;
  }
  requireApprovedRetailer(req, _res, next);
}

