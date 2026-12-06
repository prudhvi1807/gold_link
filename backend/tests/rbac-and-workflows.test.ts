import request from 'supertest';
import {
  GoldPurity,
  OrderStatus,
  Prisma,
  PrismaClient,
  ProductAvailability,
  RetailerStatus,
  UserRoleType,
} from '@prisma/client';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { DecodedAuthToken } from '../src/middleware/auth.middleware';

/**
 * In-memory relational store implementing the Prisma operations exercised by the API
 * so every Express route, Zod validator, RBAC guard, state machine, and audit log
 * executes end-to-end without bypassing real application logic.
 */
function createInMemoryPrisma() {
  const roles = [
    { id: 'role-super', code: 'SUPER_ADMIN', name: 'Super Admin', permissions: [] as any[] },
    { id: 'role-staff', code: 'STAFF', name: 'Staff', permissions: [] as any[] },
    { id: 'role-retailer', code: 'RETAILER', name: 'Retailer', permissions: [] as any[] },
  ];

  const permissions = [
    { id: 'perm-1', code: 'manage_products', name: 'Manage Products' },
    { id: 'perm-2', code: 'manage_orders', name: 'Manage Orders' },
    { id: 'perm-3', code: 'update_delivery_status', name: 'Update Delivery Status' },
    { id: 'perm-4', code: 'view_retailers', name: 'View Retailers' },
    { id: 'perm-5', code: 'manage_retailers', name: 'Manage Retailers' },
    { id: 'perm-6', code: 'manage_staff', name: 'Manage Staff' },
  ];

  const users: any[] = [
    {
      id: 'user-admin',
      firebaseUid: 'fb-admin',
      email: 'owner@goldlink.com',
      phoneNumber: '+919999900001',
      displayName: 'Wholesaler Owner',
      roleType: UserRoleType.SUPER_ADMIN,
      roleId: 'role-super',
      isActive: true,
      lastLoginAt: null,
    },
    {
      id: 'user-delivery-staff',
      firebaseUid: 'fb-delivery-staff',
      email: 'dispatch@goldlink.com',
      phoneNumber: '+919999900002',
      displayName: 'Dispatch Staff',
      roleType: UserRoleType.STAFF,
      roleId: 'role-staff',
      isActive: true,
      lastLoginAt: null,
    },
  ];

  const staff: any[] = [
    {
      id: 'staff-1',
      userId: 'user-delivery-staff',
      employeeCode: 'STF-001',
      fullName: 'Dispatch Staff',
      isSuperAdmin: false,
      isActive: true,
      permissionIds: ['perm-3'], // Only update_delivery_status!
    },
  ];

  const retailers: any[] = [];
  const categories = [
    { id: 'cat-1', slug: 'gold-rings', name: 'Gold rings', sortOrder: 1, isActive: true },
  ];
  const products: any[] = [
    {
      id: '11111111-1111-4111-8111-111111111111',
      productCode: 'GL-RNG-001',
      name: '22K Royal Solitaire Band',
      categoryId: 'cat-1',
      purity: GoldPurity.K22,
      grossWeightGrams: new Prisma.Decimal(12.5),
      netWeightGrams: new Prisma.Decimal(12.2),
      stoneWeightGrams: new Prisma.Decimal(0.3),
      makingCharges: new Prisma.Decimal(4500),
      price: new Prisma.Decimal(92500),
      availability: ProductAvailability.IN_STOCK,
      stockQuantity: 5,
      description: 'Handcrafted 22K hallmark gold ring',
      qrPayload: 'GOLDLINK:PRODUCT:GL-RNG-001',
      isActive: true,
      images: [],
      createdAt: new Date(),
    },
  ];
  const orders: any[] = [];
  const orderItems: any[] = [];
  const orderStatusHistory: any[] = [];
  const notifications: any[] = [];
  const auditLogs: any[] = [];

  let idSeq = 1;
  const nextUuid = () => {
    const hex = (idSeq++).toString(16).padStart(12, '0');
    return `00000000-0000-4000-8000-${hex}`;
  };

  const hydrateUser = (u: any) => {
    if (!u) return null;
    const role = roles.find((r) => r.id === u.roleId)!;
    const ret = retailers.find((r) => r.userId === u.id) || null;
    const stf = staff.find((s) => s.userId === u.id);
    return {
      ...u,
      role: { ...role, permissions: [] },
      retailer: ret,
      staff: stf
        ? {
            ...stf,
            permissions: stf.permissionIds.map((pid: string) => ({
              permission: permissions.find((p) => p.id === pid),
            })),
          }
        : null,
    };
  };

  const hydrateOrder = (o: any) => ({
    ...o,
    retailer: retailers.find((r) => r.id === o.retailerId) || null,
    items: orderItems
      .filter((i) => i.orderId === o.id)
      .map((i) => ({ ...i, product: products.find((p) => p.id === i.productId) || null })),
    statusHistory: orderStatusHistory
      .filter((h) => h.orderId === o.id)
      .map((h) => ({ ...h, changedBy: users.find((u) => u.id === h.changedByUserId) || null })),
  });

  const db: any = {
    $transaction: async (fn: (tx: any) => Promise<any>) => fn(db),
    role: {
      findUnique: async ({ where }: any) => roles.find((r) => r.code === where.code) || null,
    },
    permission: {
      findMany: async ({ where }: any = {}) =>
        where?.code?.in ? permissions.filter((p) => where.code.in.includes(p.code)) : permissions,
    },
    user: {
      findUnique: async ({ where }: any) => {
        const u = users.find(
          (item) => item.firebaseUid === where.firebaseUid || item.id === where.id
        );
        return hydrateUser(u);
      },
      findMany: async () => users.filter((u) => u.isActive && u.roleType === UserRoleType.SUPER_ADMIN),
      create: async ({ data }: any) => {
        const u = { id: nextUuid(), ...data, lastLoginAt: null, createdAt: new Date() };
        users.push(u);
        return u;
      },
      update: async ({ where, data }: any) => {
        const u = users.find((item) => item.id === where.id);
        Object.assign(u, data);
        return u;
      },
    },
    retailer: {
      findMany: async ({ where }: any = {}) =>
        retailers
          .filter((r) => (!where?.status ? true : r.status === where.status))
          .map((r) => ({ ...r, _count: { orders: orders.filter((o) => o.retailerId === r.id).length } })),
      findUnique: async ({ where }: any) => {
        const r = retailers.find((item) => item.id === where.id || item.userId === where.userId);
        if (!r) return null;
        return {
          ...r,
          user: users.find((u) => u.id === r.userId),
          orders: orders.filter((o) => o.retailerId === r.id).map(hydrateOrder),
        };
      },
      create: async ({ data }: any) => {
        const r = {
          id: nextUuid(),
          canViewPrices: true,
          canPlaceOrders: true,
          reviewNotes: null,
          rejectionReason: null,
          suspensionReason: null,
          approvedAt: null,
          rejectedAt: null,
          suspendedAt: null,
          createdAt: new Date(),
          ...data,
        };
        retailers.push(r);
        return r;
      },
      update: async ({ where, data }: any) => {
        const r = retailers.find((item) => item.id === where.id);
        Object.assign(r, data);
        return r;
      },
      count: async ({ where }: any = {}) =>
        retailers.filter((r) => (!where?.status ? true : r.status === where.status)).length,
    },
    category: {
      findMany: async () => categories,
    },
    product: {
      findMany: async ({ where }: any = {}) =>
        products
          .filter((p) => (where?.isActive !== undefined ? p.isActive === where.isActive : true))
          .map((p) => ({
            ...p,
            category: categories.find((c) => c.id === p.categoryId),
          })),
      findFirst: async ({ where }: any) => {
        const p = products.find((item) =>
          where.OR.some((cond: any) => cond.id === item.id || cond.productCode === item.productCode)
        );
        if (!p) return null;
        return { ...p, category: categories.find((c) => c.id === p.categoryId) };
      },
      findUnique: async ({ where }: any) => {
        const p = products.find((item) => item.id === where.id);
        if (!p) return null;
        return { ...p, _count: { orderItems: orderItems.filter((oi) => oi.productId === p.id).length } };
      },
      create: async ({ data }: any) => {
        const p = {
          id: nextUuid(),
          ...data,
          price: new Prisma.Decimal(data.price),
          makingCharges: new Prisma.Decimal(data.makingCharges),
          grossWeightGrams: new Prisma.Decimal(data.grossWeightGrams),
          netWeightGrams: new Prisma.Decimal(data.netWeightGrams),
          stoneWeightGrams: new Prisma.Decimal(data.stoneWeightGrams ?? 0),
          isActive: true,
          images: [],
          createdAt: new Date(),
        };
        products.push(p);
        return p;
      },
      update: async ({ where, data }: any) => {
        const p = products.find((item) => item.id === where.id);
        Object.assign(p, data);
        return p;
      },
      count: async () => products.filter((p) => p.isActive).length,
    },
    order: {
      count: async () => orders.length,
      create: async ({ data }: any) => {
        const o = {
          id: nextUuid(),
          orderNumber: data.orderNumber,
          retailerId: data.retailerId,
          status: data.status,
          totalAmount: new Prisma.Decimal(data.totalAmount),
          specialInstructions: data.specialInstructions ?? null,
          cancellationRequested: false,
          cancellationReason: null,
          requestedAt: new Date(),
        };
        orders.push(o);
        for (const item of data.items.create) {
          orderItems.push({ id: nextUuid(), orderId: o.id, ...item });
        }
        for (const hist of data.statusHistory.create) {
          orderStatusHistory.push({ id: nextUuid(), orderId: o.id, createdAt: new Date(), ...hist });
        }
        return hydrateOrder(o);
      },
      findMany: async ({ where }: any = {}) =>
        orders
          .filter((o) => (!where?.retailerId ? true : o.retailerId === where.retailerId))
          .map(hydrateOrder),
      findFirst: async ({ where }: any) => {
        const o = orders.find((item) =>
          where.OR.some((c: any) => c.id === item.id || c.orderNumber === item.orderNumber)
        );
        return o ? hydrateOrder(o) : null;
      },
      findUnique: async ({ where }: any) => {
        const o = orders.find((item) => item.id === where.id);
        return o ? hydrateOrder(o) : null;
      },
      update: async ({ where, data }: any) => {
        const o = orders.find((item) => item.id === where.id);
        Object.assign(o, data);
        return hydrateOrder(o);
      },
    },
    orderStatusHistory: {
      create: async ({ data }: any) => {
        const entry = { id: nextUuid(), createdAt: new Date(), ...data };
        orderStatusHistory.push(entry);
        return entry;
      },
    },
    notification: {
      create: async ({ data }: any) => {
        const n = { id: nextUuid(), isRead: false, createdAt: new Date(), ...data };
        notifications.push(n);
        return n;
      },
      createMany: async ({ data }: any) => {
        for (const item of data) {
          notifications.push({ id: nextUuid(), isRead: false, createdAt: new Date(), ...item });
        }
      },
      findMany: async ({ where }: any) => notifications.filter((n) => n.userId === where.userId),
      count: async ({ where }: any) =>
        notifications.filter((n) => n.userId === where.userId && n.isRead === where.isRead).length,
      findFirst: async ({ where }: any) =>
        notifications.find((n) => n.id === where.id && n.userId === where.userId) || null,
      update: async ({ where, data }: any) => {
        const n = notifications.find((item) => item.id === where.id);
        Object.assign(n, data);
        return n;
      },
    },
    auditLog: {
      create: async ({ data }: any) => {
        const log = { id: nextUuid(), createdAt: new Date(), ...data };
        auditLogs.push(log);
        return log;
      },
      findMany: async () => auditLogs,
    },
    deviceToken: {
      findMany: async () => [],
    },
  };

  return { db: db as PrismaClient, notifications, auditLogs };
}

const TOKEN_MAP: Record<string, DecodedAuthToken> = {
  'token-admin': { uid: 'fb-admin', email: 'owner@goldlink.com' },
  'token-staff': { uid: 'fb-delivery-staff', email: 'dispatch@goldlink.com' },
  'token-retailer-1': { uid: 'fb-ret-1', phone_number: '+919876500001' },
  'token-retailer-2': { uid: 'fb-ret-2', phone_number: '+919876500002' },
};

const testVerifier = async (token: string): Promise<DecodedAuthToken> => {
  const found = TOKEN_MAP[token];
  if (!found) throw new Error('Invalid test token');
  return found;
};

describe('GoldLink B2B Wholesale Platform - Security, RBAC & Order Workflow', () => {
  let app: ReturnType<typeof createApp>;
  let store: ReturnType<typeof createInMemoryPrisma>;

  beforeEach(() => {
    store = createInMemoryPrisma();
    app = createApp({ db: store.db, tokenVerifier: testVerifier });
  });

  const registerRetailer = async (token: string, shopName: string, email: string) => {
    return request(app)
      .post('/api/auth/register-retailer')
      .set('Authorization', `Bearer ${token}`)
      .send({
        ownerName: 'Rajesh Verma',
        shopName,
        mobileNumber: '+919876500001',
        email,
        shopAddress: '42 Zaveri Bazaar, Mumbai',
        gstin: '27ABCDE1234F1Z5',
        businessRegistrationDetails: 'MH-SHOP-98231',
      });
  };

  it('blocks unauthenticated access to catalogue, orders, and admin endpoints', async () => {
    const prodRes = await request(app).get('/api/products');
    expect(prodRes.status).toBe(401);

    const ordRes = await request(app).get('/api/orders');
    expect(ordRes.status).toBe(401);

    const adminRes = await request(app).get('/api/admin/dashboard');
    expect(adminRes.status).toBe(401);
  });

  it('enforces manual retailer verification before allowing catalogue or order access', async () => {
    const reg = await registerRetailer('token-retailer-1', 'Lakshmi Gold House', 'lakshmi@shop.com');
    expect(reg.status).toBe(201);
    expect(reg.body.message).toBe(
      'Your account is awaiting wholesaler verification. You will receive a notification once your account is approved.'
    );
    expect(reg.body.retailer.status).toBe(RetailerStatus.PENDING);

    // Pending retailer CANNOT view catalogue or categories
    const catBlocked = await request(app)
      .get('/api/products/categories')
      .set('Authorization', 'Bearer token-retailer-1');
    expect(catBlocked.status).toBe(403);
    expect(catBlocked.body.error.code).toBe('RETAILER_PENDING');

    const prodBlocked = await request(app)
      .get('/api/products')
      .set('Authorization', 'Bearer token-retailer-1');
    expect(prodBlocked.status).toBe(403);

    // Admin approves the retailer
    const approveRes = await request(app)
      .patch(`/api/retailers/${reg.body.retailer.id}/approve`)
      .set('Authorization', 'Bearer token-admin')
      .send({ notes: 'Verified GST and shop front' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.retailer.status).toBe(RetailerStatus.APPROVED);

    // Approved retailer CAN now view catalogue
    const prodAllowed = await request(app)
      .get('/api/products')
      .set('Authorization', 'Bearer token-retailer-1');
    expect(prodAllowed.status).toBe(200);
    expect(prodAllowed.body.products).toHaveLength(1);
    expect(Number(prodAllowed.body.products[0].price)).toBe(92500);

    // Admin suspends retailer -> immediate revocation!
    const suspendRes = await request(app)
      .patch(`/api/retailers/${reg.body.retailer.id}/suspend`)
      .set('Authorization', 'Bearer token-admin')
      .send({ reason: 'Compliance review' });
    expect(suspendRes.status).toBe(200);

    const blockedAgain = await request(app)
      .get('/api/products')
      .set('Authorization', 'Bearer token-retailer-1');
    expect(blockedAgain.status).toBe(403);
  });

  it('enforces retailer-level price visibility and ordering permissions', async () => {
    const reg = await registerRetailer('token-retailer-1', 'Kalyan Heritage', 'kalyan@shop.com');
    const retailerId = reg.body.retailer.id;

    await request(app)
      .patch(`/api/retailers/${retailerId}/approve`)
      .set('Authorization', 'Bearer token-admin');

    // Restrict price visibility and ordering
    await request(app)
      .patch(`/api/retailers/${retailerId}/permissions`)
      .set('Authorization', 'Bearer token-admin')
      .send({ canViewPrices: false, canPlaceOrders: false });

    const prodRes = await request(app)
      .get('/api/products')
      .set('Authorization', 'Bearer token-retailer-1');
    expect(prodRes.status).toBe(200);
    expect(prodRes.body.products[0].price).toBeNull();
    expect(prodRes.body.products[0].makingCharges).toBeNull();

    const orderBlocked = await request(app)
      .post('/api/orders')
      .set('Authorization', 'Bearer token-retailer-1')
      .send({
        items: [{ productId: '11111111-1111-4111-8111-111111111111', quantity: 1 }],
      });
    expect(orderBlocked.status).toBe(403);
    expect(orderBlocked.body.error.code).toBe('ORDERING_DISABLED');
  });

  it('prevents retailers from seeing other retailers orders or tampering with prices/statuses', async () => {
    const r1 = await registerRetailer('token-retailer-1', 'Shop One', 'one@shop.com');
    const r2 = await registerRetailer('token-retailer-2', 'Shop Two', 'two@shop.com');

    await request(app)
      .patch(`/api/retailers/${r1.body.retailer.id}/approve`)
      .set('Authorization', 'Bearer token-admin');
    await request(app)
      .patch(`/api/retailers/${r2.body.retailer.id}/approve`)
      .set('Authorization', 'Bearer token-admin');

    // Retailer 1 submits order (attempts to inject bogus price 1 — must be ignored by server)
    const createOrder = await request(app)
      .post('/api/orders')
      .set('Authorization', 'Bearer token-retailer-1')
      .send({
        items: [
          {
            productId: '11111111-1111-4111-8111-111111111111',
            quantity: 2,
            unitPriceSnapshot: 1,
          },
        ],
        specialInstructions: 'Size 16 please',
      });
    expect(createOrder.status).toBe(201);
    expect(Number(createOrder.body.order.totalAmount)).toBe(185000); // 2 * 92500
    expect(createOrder.body.order.status).toBe(OrderStatus.PENDING_ADMIN_APPROVAL);

    const orderId = createOrder.body.order.id;

    // Retailer 2 cannot list or view Retailer 1's order
    const r2List = await request(app)
      .get('/api/orders')
      .set('Authorization', 'Bearer token-retailer-2');
    expect(r2List.status).toBe(200);
    expect(r2List.body.orders).toHaveLength(0);

    const r2Detail = await request(app)
      .get(`/api/orders/${orderId}`)
      .set('Authorization', 'Bearer token-retailer-2');
    expect(r2Detail.status).toBe(403);

    // Retailer 1 cannot modify product price or order status
    const prodPatch = await request(app)
      .patch('/api/products/11111111-1111-4111-8111-111111111111')
      .set('Authorization', 'Bearer token-retailer-1')
      .send({ price: 100 });
    expect(prodPatch.status).toBe(403);

    const statusPatch = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set('Authorization', 'Bearer token-retailer-1')
      .send({ status: OrderStatus.ACCEPTED });
    expect(statusPatch.status).toBe(403);
  });

  it('enforces granular staff permissions and complete order lifecycle transitions', async () => {
    const r1 = await registerRetailer('token-retailer-1', 'Sona Jewels', 'sona@shop.com');
    await request(app)
      .patch(`/api/retailers/${r1.body.retailer.id}/approve`)
      .set('Authorization', 'Bearer token-admin');

    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', 'Bearer token-retailer-1')
      .send({
        items: [{ productId: '11111111-1111-4111-8111-111111111111', quantity: 1 }],
      });
    const orderId = orderRes.body.order.id;

    // Delivery-only staff CANNOT accept orders, manage products, or manage staff
    const staffAccept = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set('Authorization', 'Bearer token-staff')
      .send({ status: OrderStatus.ACCEPTED });
    expect(staffAccept.status).toBe(403);

    const staffCreateProd = await request(app)
      .post('/api/products')
      .set('Authorization', 'Bearer token-staff')
      .send({ productCode: 'X1', name: 'Bad' });
    expect(staffCreateProd.status).toBe(403);

    // Super Admin accepts order
    const adminAccept = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set('Authorization', 'Bearer token-admin')
      .send({ status: OrderStatus.ACCEPTED });
    expect(adminAccept.status).toBe(200);

    // Invalid jump ACCEPTED -> DELIVERED is blocked by state machine
    const invalidJump = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set('Authorization', 'Bearer token-staff')
      .send({ status: OrderStatus.DELIVERED });
    expect(invalidJump.status).toBe(400);
    expect(invalidJump.body.error.code).toBe('INVALID_STATUS_TRANSITION');

    // Delivery-only staff CAN advance delivery lifecycle step-by-step
    for (const nextStatus of [
      OrderStatus.PROCESSING_MANUFACTURING,
      OrderStatus.READY_FOR_DISPATCH,
      OrderStatus.DISPATCHED,
      OrderStatus.DELIVERED,
    ]) {
      const stepRes = await request(app)
        .patch(`/api/orders/${orderId}/status`)
        .set('Authorization', 'Bearer token-staff')
        .send({ status: nextStatus });
      expect(stepRes.status).toBe(200);
      expect(stepRes.body.order.status).toBe(nextStatus);
    }

    // Retailer received notifications for approval + all status transitions
    const notifRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', 'Bearer token-retailer-1');
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.notifications.length).toBeGreaterThanOrEqual(6);
    expect(store.auditLogs.length).toBeGreaterThanOrEqual(7);
  });
});

