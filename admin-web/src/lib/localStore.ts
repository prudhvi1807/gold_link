import {
  AppNotification,
  AuditLog,
  AuthUser,
  Category,
  GoldPurity,
  Order,
  OrderStatus,
  Product,
  ProductAvailability,
  Retailer,
  StaffMember,
  UserRoleType,
} from '../types';
import { clearAllMedia, deleteMediaRef, saveMediaFile } from './imageDb';

const STATE_KEY = 'goldlink_demo_state_v1';
const SESSION_KEY = 'goldlink_demo_session_v1';
const PREFS_KEY = 'goldlink_demo_prefs_v1';

export class LocalApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface StoredUserRecord {
  id: string;
  email: string;
  password: string;
  phoneNumber: string | null;
  displayName: string;
  roleType: UserRoleType;
  isActive: boolean;
  isSuperAdmin: boolean;
  permissions: string[];
  lastLoginAt: string | null;
}

export interface PermissionDef {
  id: string;
  code: string;
  name: string;
  description: string;
}

export interface WholesalerSettings {
  businessName: string;
  supportPhone: string | null;
  supportEmail: string | null;
  pendingOrderReminderHrs: number;
  requireGstin: boolean;
}

export interface UserPreferences {
  defaultPurityFilter: string;
  compactTables: boolean;
}

interface DemoDatabaseState {
  users: StoredUserRecord[];
  retailers: Retailer[];
  staff: Array<{
    id: string;
    userId: string;
    employeeCode: string;
    fullName: string;
    designation: string | null;
    department: string | null;
    isSuperAdmin: boolean;
    isActive: boolean;
    permissionCodes: string[];
  }>;
  categories: Category[];
  products: Product[];
  orders: Order[];
  notifications: Array<AppNotification & { userId: string }>;
  auditLogs: Array<
    Omit<AuditLog, 'actor'> & {
      actorUserId: string | null;
      actorDisplayName: string;
      actorEmail: string | null;
      actorRole: UserRoleType | 'SYSTEM';
    }
  >;
  settings: WholesalerSettings;
}

export const SYSTEM_PERMISSIONS: PermissionDef[] = [
  { id: 'perm-1', code: 'manage_products', name: 'Manage Products', description: 'Create, edit, price, and upload jewellery catalogue items' },
  { id: 'perm-2', code: 'manage_orders', name: 'Manage Orders', description: 'Accept, reject, and oversee wholesale order requests' },
  { id: 'perm-3', code: 'update_delivery_status', name: 'Update Delivery Status', description: 'Advance manufacturing, dispatch, and delivery statuses' },
  { id: 'perm-4', code: 'view_retailers', name: 'View Retailers', description: 'Inspect retail shop profiles and KYC documents' },
  { id: 'perm-5', code: 'manage_retailers', name: 'Manage Retailers', description: 'Approve, reject, suspend, and configure retailer permissions' },
  { id: 'perm-6', code: 'view_reports', name: 'View Reports', description: 'View analytics and export retailer transaction ledgers' },
  { id: 'perm-7', code: 'view_audit_logs', name: 'View Audit Logs', description: 'Inspect security and operational activity history' },
  { id: 'perm-8', code: 'manage_staff', name: 'Manage Staff', description: 'Create staff accounts and modify assigned permissions' },
  { id: 'perm-9', code: 'manage_settings', name: 'Manage Settings', description: 'Modify wholesaler platform configuration' },
];

const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  REQUEST_SUBMITTED: ['PENDING_ADMIN_APPROVAL', 'ACCEPTED', 'REJECTED_CANCELLED'],
  PENDING_ADMIN_APPROVAL: ['ACCEPTED', 'REJECTED_CANCELLED'],
  ACCEPTED: ['PROCESSING_MANUFACTURING', 'READY_FOR_DISPATCH', 'REJECTED_CANCELLED'],
  PROCESSING_MANUFACTURING: ['READY_FOR_DISPATCH', 'REJECTED_CANCELLED'],
  READY_FOR_DISPATCH: ['DISPATCHED', 'REJECTED_CANCELLED'],
  DISPATCHED: ['DELIVERED'],
  DELIVERED: [],
  REJECTED_CANCELLED: [],
};

function createInitialState(): DemoDatabaseState {
  const now = new Date().toISOString();
  const yesterday = new Date(Date.now() - 86400000).toISOString();

  const categories: Category[] = [
    { id: 'cat-1', slug: 'gold-rings', name: 'Gold rings', description: '22K and 18K hallmark wholesale gold rings', sortOrder: 1 },
    { id: 'cat-2', slug: 'gold-chains', name: 'Gold chains', description: 'Machine-made and handcrafted wholesale gold chains', sortOrder: 2 },
    { id: 'cat-3', slug: 'necklaces', name: 'Necklaces', description: 'Bridal, choker, and daily-wear gold necklaces', sortOrder: 3 },
    { id: 'cat-4', slug: 'bangles', name: 'Bangles', description: 'Traditional and contemporary wholesale gold bangles', sortOrder: 4 },
    { id: 'cat-5', slug: 'bracelets', name: 'Bracelets', description: 'Solid gold bracelets and kadas', sortOrder: 5 },
    { id: 'cat-6', slug: 'earrings', name: 'Earrings', description: 'Jhumkas, studs, drops, and chandbalis', sortOrder: 6 },
    { id: 'cat-7', slug: 'pendants', name: 'Pendants', description: 'Religious, floral, and solitaire-ready pendants', sortOrder: 7 },
    { id: 'cat-8', slug: 'wedding-jewellery', name: 'Wedding jewellery', description: 'Complete bridal sets and mangalsutras', sortOrder: 8 },
    { id: 'cat-9', slug: 'antique-jewellery', name: 'Antique jewellery', description: 'Temple, nakshi, and heritage antique gold collections', sortOrder: 9 },
  ];

  const users: StoredUserRecord[] = [
    {
      id: 'user-admin-demo',
      email: 'admin@goldlink.demo',
      password: 'Admin123',
      phoneNumber: '+91 98200 11001',
      displayName: 'Aarav Mehta (Wholesaler)',
      roleType: 'SUPER_ADMIN',
      isActive: true,
      isSuperAdmin: true,
      permissions: [...SYSTEM_PERMISSIONS.map((p) => p.code), 'SUPER_ADMIN_ALL'],
      lastLoginAt: now,
    },
    {
      id: 'user-staff-demo',
      email: 'staff@goldlink.demo',
      password: 'Staff123',
      phoneNumber: '+91 98200 11002',
      displayName: 'Vikram Nair (Operations)',
      roleType: 'STAFF',
      isActive: true,
      isSuperAdmin: false,
      permissions: ['manage_orders', 'update_delivery_status', 'view_retailers', 'manage_products'],
      lastLoginAt: yesterday,
    },
    {
      id: 'user-retailer-demo',
      email: 'retailer@goldlink.demo',
      password: 'Retailer123',
      phoneNumber: '+91 98450 22001',
      displayName: 'Rajeshwari Shetty',
      roleType: 'RETAILER',
      isActive: true,
      isSuperAdmin: false,
      permissions: [],
      lastLoginAt: yesterday,
    },
    {
      id: 'user-retailer-pending',
      email: 'kaveri@goldpalace.demo',
      password: 'Retailer123',
      phoneNumber: '+91 98450 33002',
      displayName: 'Suresh Kulkarni',
      roleType: 'RETAILER',
      isActive: true,
      isSuperAdmin: false,
      permissions: [],
      lastLoginAt: null,
    },
  ];

  const retailers: Retailer[] = [
    {
      id: 'ret-1',
      userId: 'user-retailer-demo',
      ownerName: 'Rajeshwari Shetty',
      shopName: 'Sri Mahalakshmi Jewellers',
      mobileNumber: '+91 98450 22001',
      email: 'retailer@goldlink.demo',
      shopAddress: '18 Dickenson Road, Commercial Street, Bengaluru 560042',
      gstin: '29AABCS1429B1Z5',
      businessRegistrationDetails: 'KA-BLR-HUID-88412 | BIS Hallmark Certified Retailer',
      shopPhotoUrl: null,
      verificationDocuments: [
        { name: 'GST_Certificate_Mahalakshmi.pdf', url: '#demo-doc-gst' },
        { name: 'BIS_Retail_License.pdf', url: '#demo-doc-bis' },
      ],
      status: 'APPROVED',
      canViewPrices: true,
      canPlaceOrders: true,
      reviewNotes: 'Verified showroom & GST registration',
      rejectionReason: null,
      suspensionReason: null,
      approvedAt: yesterday,
      rejectedAt: null,
      suspendedAt: null,
      createdAt: yesterday,
    },
    {
      id: 'ret-2',
      userId: 'user-retailer-pending',
      ownerName: 'Suresh Kulkarni',
      shopName: 'Kaveri Gold Palace',
      mobileNumber: '+91 98450 33002',
      email: 'kaveri@goldpalace.demo',
      shopAddress: '74 Laxmi Road, Sadashiv Peth, Pune 411030',
      gstin: '27AAACR5055K1Z8',
      businessRegistrationDetails: 'MH-PNQ-TRD-44901 | Proprietorship Bullion Trade License',
      shopPhotoUrl: null,
      verificationDocuments: [
        { name: 'Kaveri_Trade_License.pdf', url: '#demo-doc-trade' },
      ],
      status: 'PENDING',
      canViewPrices: true,
      canPlaceOrders: true,
      reviewNotes: null,
      rejectionReason: null,
      suspensionReason: null,
      approvedAt: null,
      rejectedAt: null,
      suspendedAt: null,
      createdAt: now,
    },
  ];

  const staff: DemoDatabaseState['staff'] = [
    {
      id: 'staff-1',
      userId: 'user-staff-demo',
      employeeCode: 'STF-001',
      fullName: 'Vikram Nair (Operations)',
      designation: 'Wholesale Operations & Dispatch Lead',
      department: 'Fulfilment',
      isSuperAdmin: false,
      isActive: true,
      permissionCodes: ['manage_orders', 'update_delivery_status', 'view_retailers', 'manage_products'],
    },
  ];

  const products: Product[] = [
    {
      id: 'prod-1',
      productCode: 'GL-RNG-001',
      name: '22K Royal Filigree Signet Ring',
      categoryId: 'cat-1',
      category: categories[0],
      purity: 'K22',
      grossWeightGrams: 11.4,
      netWeightGrams: 11.4,
      stoneWeightGrams: 0,
      makingCharges: 6800,
      price: 94500,
      availability: 'IN_STOCK',
      stockQuantity: 12,
      description: 'Precision-cast 22K 916 BIS hallmarked wholesale ring with satin-brushed bevel and mirror-finished inner band.',
      qrPayload: 'GOLDLINK:PRODUCT:GL-RNG-001',
      isActive: true,
      images: [],
      createdAt: yesterday,
    },
    {
      id: 'prod-2',
      productCode: 'GL-NCK-002',
      name: '22K Temple Nakshi Bridal Haram',
      categoryId: 'cat-9',
      category: categories[8],
      purity: 'K22',
      grossWeightGrams: 68.5,
      netWeightGrams: 64.2,
      stoneWeightGrams: 4.3,
      makingCharges: 38500,
      price: 538000,
      availability: 'MADE_TO_ORDER',
      stockQuantity: 3,
      description: 'Hand-embossed heritage temple nakshi craftsmanship with Kemp ruby accents and adjustable silk-dori back tie.',
      qrPayload: 'GOLDLINK:PRODUCT:GL-NCK-002',
      isActive: true,
      images: [],
      createdAt: yesterday,
    },
    {
      id: 'prod-3',
      productCode: 'GL-BNG-003',
      name: '22K Heritage Kundan Patla Pair',
      categoryId: 'cat-4',
      category: categories[3],
      purity: 'K22',
      grossWeightGrams: 42.0,
      netWeightGrams: 39.6,
      stoneWeightGrams: 2.4,
      makingCharges: 24000,
      price: 332000,
      availability: 'IN_STOCK',
      stockQuantity: 6,
      description: 'Pair of wide bridal gold patla bangles featuring screw-lock clasps and authentic meenakari reverse detailing.',
      qrPayload: 'GOLDLINK:PRODUCT:GL-BNG-003',
      isActive: true,
      images: [],
      createdAt: yesterday,
    },
    {
      id: 'prod-4',
      productCode: 'GL-EAR-004',
      name: '18K Contemporary Diamond-Cut Jhumka',
      categoryId: 'cat-6',
      category: categories[5],
      purity: 'K18',
      grossWeightGrams: 16.2,
      netWeightGrams: 15.8,
      stoneWeightGrams: 0.4,
      makingCharges: 11200,
      price: 116500,
      availability: 'IN_STOCK',
      stockQuantity: 9,
      description: 'Lightweight 18K diamond-cut tiered jhumkas engineered for high retail turnover and comfortable all-day wear.',
      qrPayload: 'GOLDLINK:PRODUCT:GL-EAR-004',
      isActive: true,
      images: [],
      createdAt: yesterday,
    },
  ];

  const orders: Order[] = [
    {
      id: 'ord-1',
      orderNumber: 'ORD-20261206-0001',
      retailerId: 'ret-1',
      retailer: {
        id: 'ret-1',
        shopName: 'Sri Mahalakshmi Jewellers',
        ownerName: 'Rajeshwari Shetty',
        mobileNumber: '+91 98450 22001',
        email: 'retailer@goldlink.demo',
        shopAddress: '18 Dickenson Road, Commercial Street, Bengaluru 560042',
        gstin: '29AABCS1429B1Z5',
      },
      status: 'PENDING_ADMIN_APPROVAL',
      totalAmount: 189000,
      specialInstructions: 'Please include BIS HUID tags for Size 16 and Size 18.',
      adminNotes: null,
      rejectionReason: null,
      cancellationRequested: false,
      cancellationReason: null,
      cancellationRequestedAt: null,
      requestedAt: now,
      acceptedAt: null,
      processingAt: null,
      readyForDispatchAt: null,
      dispatchedAt: null,
      deliveredAt: null,
      rejectedCancelledAt: null,
      items: [
        {
          id: 'oi-1',
          productId: 'prod-1',
          productCodeSnapshot: 'GL-RNG-001',
          productNameSnapshot: '22K Royal Filigree Signet Ring',
          puritySnapshot: 'K22',
          quantity: 2,
          requestedWeightGrams: 11.4,
          unitPriceSnapshot: 94500,
          makingChargesSnapshot: 6800,
          lineTotal: 189000,
          product: products[0],
        },
      ],
      statusHistory: [
        {
          id: 'osh-1',
          fromStatus: null,
          toStatus: 'REQUEST_SUBMITTED',
          note: 'Order request submitted by Sri Mahalakshmi Jewellers',
          createdAt: now,
          changedBy: { id: 'user-retailer-demo', displayName: 'Rajeshwari Shetty', roleType: 'RETAILER' },
        },
        {
          id: 'osh-2',
          fromStatus: 'REQUEST_SUBMITTED',
          toStatus: 'PENDING_ADMIN_APPROVAL',
          note: 'Queued for wholesaler approval',
          createdAt: now,
          changedBy: { id: 'user-retailer-demo', displayName: 'Rajeshwari Shetty', roleType: 'RETAILER' },
        },
      ],
    },
    {
      id: 'ord-2',
      orderNumber: 'ORD-20261205-0002',
      retailerId: 'ret-1',
      retailer: {
        id: 'ret-1',
        shopName: 'Sri Mahalakshmi Jewellers',
        ownerName: 'Rajeshwari Shetty',
        mobileNumber: '+91 98450 22001',
        email: 'retailer@goldlink.demo',
        shopAddress: '18 Dickenson Road, Commercial Street, Bengaluru 560042',
        gstin: '29AABCS1429B1Z5',
      },
      status: 'PROCESSING_MANUFACTURING',
      totalAmount: 332000,
      specialInstructions: '2.4 anna bangle size requested.',
      adminNotes: 'Assigned to master karigar unit #2',
      rejectionReason: null,
      cancellationRequested: false,
      cancellationReason: null,
      cancellationRequestedAt: null,
      requestedAt: yesterday,
      acceptedAt: yesterday,
      processingAt: now,
      readyForDispatchAt: null,
      dispatchedAt: null,
      deliveredAt: null,
      rejectedCancelledAt: null,
      items: [
        {
          id: 'oi-2',
          productId: 'prod-3',
          productCodeSnapshot: 'GL-BNG-003',
          productNameSnapshot: '22K Heritage Kundan Patla Pair',
          puritySnapshot: 'K22',
          quantity: 1,
          requestedWeightGrams: 39.6,
          unitPriceSnapshot: 332000,
          makingChargesSnapshot: 24000,
          lineTotal: 332000,
          product: products[2],
        },
      ],
      statusHistory: [
        {
          id: 'osh-3',
          fromStatus: null,
          toStatus: 'REQUEST_SUBMITTED',
          note: 'Order request submitted by retailer',
          createdAt: yesterday,
          changedBy: { id: 'user-retailer-demo', displayName: 'Rajeshwari Shetty', roleType: 'RETAILER' },
        },
        {
          id: 'osh-4',
          fromStatus: 'REQUEST_SUBMITTED',
          toStatus: 'ACCEPTED',
          note: 'Accepted by wholesaler',
          createdAt: yesterday,
          changedBy: { id: 'user-admin-demo', displayName: 'Aarav Mehta (Wholesaler)', roleType: 'SUPER_ADMIN' },
        },
        {
          id: 'osh-5',
          fromStatus: 'ACCEPTED',
          toStatus: 'PROCESSING_MANUFACTURING',
          note: 'Assigned to master karigar unit #2',
          createdAt: now,
          changedBy: { id: 'user-staff-demo', displayName: 'Vikram Nair (Operations)', roleType: 'STAFF' },
        },
      ],
    },
  ];

  const notifications: DemoDatabaseState['notifications'] = [
    {
      id: 'notif-1',
      userId: 'user-admin-demo',
      title: 'New Retailer Registration',
      body: 'Kaveri Gold Palace (Suresh Kulkarni) registered and awaits manual verification.',
      type: 'NEW_RETAILER_REGISTRATION',
      referenceType: 'RETAILER',
      referenceId: 'ret-2',
      isRead: false,
      readAt: null,
      createdAt: now,
    },
    {
      id: 'notif-2',
      userId: 'user-admin-demo',
      title: 'New Jewellery Order Request',
      body: 'Sri Mahalakshmi Jewellers submitted order ORD-20261206-0001.',
      type: 'NEW_ORDER_REQUEST',
      referenceType: 'ORDER',
      referenceId: 'ord-1',
      isRead: false,
      readAt: null,
      createdAt: now,
    },
    {
      id: 'notif-3',
      userId: 'user-retailer-demo',
      title: 'Order In Processing / Manufacturing',
      body: 'Order ORD-20261205-0002 is now in processing and manufacturing.',
      type: 'ORDER_PROCESSING',
      referenceType: 'ORDER',
      referenceId: 'ord-2',
      isRead: false,
      readAt: null,
      createdAt: now,
    },
  ];

  const auditLogs: DemoDatabaseState['auditLogs'] = [
    {
      id: 'audit-1',
      actorUserId: 'user-admin-demo',
      actorDisplayName: 'Aarav Mehta (Wholesaler)',
      actorEmail: 'admin@goldlink.demo',
      actorRole: 'SUPER_ADMIN',
      action: 'RETAILER_APPROVED',
      entityType: 'Retailer',
      entityId: 'ret-1',
      details: { shopName: 'Sri Mahalakshmi Jewellers' },
      ipAddress: '127.0.0.1',
      createdAt: yesterday,
    },
    {
      id: 'audit-2',
      actorUserId: 'user-staff-demo',
      actorDisplayName: 'Vikram Nair (Operations)',
      actorEmail: 'staff@goldlink.demo',
      actorRole: 'STAFF',
      action: 'ORDER_STATUS_UPDATED',
      entityType: 'Order',
      entityId: 'ord-2',
      details: { orderNumber: 'ORD-20261205-0002', fromStatus: 'ACCEPTED', toStatus: 'PROCESSING_MANUFACTURING' },
      ipAddress: '127.0.0.1',
      createdAt: now,
    },
  ];

  return {
    users,
    retailers,
    staff,
    categories,
    products,
    orders,
    notifications,
    auditLogs,
    settings: {
      businessName: 'GoldLink Fine Jewellery Wholesale (Demo)',
      supportPhone: '+91 98200 11001',
      supportEmail: 'desk@goldlink.demo',
      pendingOrderReminderHrs: 24,
      requireGstin: false,
    },
  };
}

function getStorage(): Storage | null {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

// Fallback memory store for non-browser unit tests
let memoryState: DemoDatabaseState | null = null;
let memorySessionUserId: string | null = null;

function readState(): DemoDatabaseState {
  const storage = getStorage();
  if (!storage) {
    if (!memoryState) memoryState = createInitialState();
    return memoryState;
  }
  const raw = storage.getItem(STATE_KEY);
  if (!raw) {
    const initial = createInitialState();
    storage.setItem(STATE_KEY, JSON.stringify(initial));
    return initial;
  }
  try {
    return JSON.parse(raw) as DemoDatabaseState;
  } catch {
    const initial = createInitialState();
    storage.setItem(STATE_KEY, JSON.stringify(initial));
    return initial;
  }
}

function writeState(state: DemoDatabaseState): void {
  const storage = getStorage();
  if (!storage) {
    memoryState = state;
    return;
  }
  storage.setItem(STATE_KEY, JSON.stringify(state));
}

function readSessionUserId(): string | null {
  const storage = getStorage();
  if (!storage) return memorySessionUserId;
  return storage.getItem(SESSION_KEY);
}

function writeSessionUserId(userId: string | null): void {
  const storage = getStorage();
  if (!storage) {
    memorySessionUserId = userId;
    return;
  }
  if (userId) {
    storage.setItem(SESSION_KEY, userId);
  } else {
    storage.removeItem(SESSION_KEY);
  }
}

function uid(prefix: string): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function toAuthUser(state: DemoDatabaseState, u: StoredUserRecord): AuthUser {
  const retailer = state.retailers.find((r) => r.userId === u.id) || null;
  const staffRecord = state.staff.find((s) => s.userId === u.id) || null;
  const permissions =
    u.roleType === 'SUPER_ADMIN' || staffRecord?.isSuperAdmin
      ? [...SYSTEM_PERMISSIONS.map((p) => p.code), 'SUPER_ADMIN_ALL']
      : staffRecord
        ? staffRecord.permissionCodes
        : u.permissions;

  return {
    id: u.id,
    firebaseUid: u.id,
    email: u.email,
    phoneNumber: u.phoneNumber,
    displayName: u.displayName,
    roleType: u.roleType,
    isActive: u.isActive,
    isSuperAdmin: u.roleType === 'SUPER_ADMIN' || Boolean(staffRecord?.isSuperAdmin),
    permissions,
    retailer,
    staff: staffRecord
      ? {
          id: staffRecord.id,
          employeeCode: staffRecord.employeeCode,
          isSuperAdmin: staffRecord.isSuperAdmin,
          isActive: staffRecord.isActive,
        }
      : null,
  };
}

function requireSession(state: DemoDatabaseState): AuthUser {
  const sessionId = readSessionUserId();
  if (!sessionId) {
    throw new LocalApiError(401, 'UNAUTHORIZED', 'Please sign in to continue.');
  }
  const user = state.users.find((u) => u.id === sessionId);
  if (!user) {
    writeSessionUserId(null);
    throw new LocalApiError(401, 'UNAUTHORIZED', 'Session not found. Please sign in again.');
  }
  if (!user.isActive) {
    throw new LocalApiError(403, 'ACCOUNT_DISABLED', 'Your account has been suspended or deactivated.');
  }
  if (user.roleType === 'STAFF') {
    const stf = state.staff.find((s) => s.userId === user.id);
    if (!stf || !stf.isActive) {
      throw new LocalApiError(403, 'STAFF_INACTIVE', 'Your staff access has been suspended.');
    }
  }
  return toAuthUser(state, user);
}

function assertWholesalerPermission(auth: AuthUser, ...required: string[]): void {
  if (auth.roleType === 'RETAILER') {
    throw new LocalApiError(403, 'FORBIDDEN', 'Retailer accounts cannot perform wholesaler operations.');
  }
  if (auth.isSuperAdmin) return;
  const ok = required.some((code) => auth.permissions.includes(code));
  if (!ok) {
    throw new LocalApiError(403, 'INSUFFICIENT_PERMISSIONS', 'Missing required permission.');
  }
}

function assertCatalogueAccess(auth: AuthUser): void {
  if (auth.roleType === 'SUPER_ADMIN' || auth.roleType === 'STAFF') return;
  if (!auth.retailer || auth.retailer.status !== 'APPROVED') {
    throw new LocalApiError(
      403,
      `RETAILER_${auth.retailer?.status || 'PENDING'}`,
      'Your account is awaiting wholesaler verification or is restricted.'
    );
  }
}

function addNotification(
  state: DemoDatabaseState,
  userId: string,
  payload: { title: string; body: string; type: string; referenceType?: string; referenceId?: string }
) {
  state.notifications.unshift({
    id: uid('notif'),
    userId,
    title: payload.title,
    body: payload.body,
    type: payload.type,
    referenceType: payload.referenceType ?? null,
    referenceId: payload.referenceId ?? null,
    isRead: false,
    readAt: null,
    createdAt: new Date().toISOString(),
  });
}

function notifyWholesalerTeam(
  state: DemoDatabaseState,
  permissionCode: string,
  payload: { title: string; body: string; type: string; referenceType?: string; referenceId?: string }
) {
  for (const u of state.users) {
    if (!u.isActive) continue;
    if (u.roleType === 'SUPER_ADMIN') {
      addNotification(state, u.id, payload);
      continue;
    }
    if (u.roleType === 'STAFF') {
      const stf = state.staff.find((s) => s.userId === u.id);
      if (stf?.isActive && (stf.isSuperAdmin || stf.permissionCodes.includes(permissionCode))) {
        addNotification(state, u.id, payload);
      }
    }
  }
}

function addAudit(
  state: DemoDatabaseState,
  actor: AuthUser | null,
  action: string,
  entityType: string,
  entityId: string,
  details: Record<string, unknown> = {}
) {
  state.auditLogs.unshift({
    id: uid('audit'),
    actorUserId: actor?.id ?? null,
    actorDisplayName: actor?.displayName ?? 'System',
    actorEmail: actor?.email ?? null,
    actorRole: actor?.roleType ?? 'SYSTEM',
    action,
    entityType,
    entityId,
    details,
    ipAddress: 'local-browser',
    createdAt: new Date().toISOString(),
  });
}

export const localStore = {
  resetDemoData: async (): Promise<void> => {
    await clearAllMedia().catch(() => {});
    const initial = createInitialState();
    writeState(initial);
    writeSessionUserId(null);
  },

  getPreferences: (): UserPreferences => {
    const storage = getStorage();
    if (!storage) return { defaultPurityFilter: '', compactTables: false };
    try {
      const raw = storage.getItem(PREFS_KEY);
      return raw ? JSON.parse(raw) : { defaultPurityFilter: '', compactTables: false };
    } catch {
      return { defaultPurityFilter: '', compactTables: false };
    }
  },

  updatePreferences: (patch: Partial<UserPreferences>): UserPreferences => {
    const next = { ...localStore.getPreferences(), ...patch };
    const storage = getStorage();
    if (storage) storage.setItem(PREFS_KEY, JSON.stringify(next));
    return next;
  },

  login: async (email: string, password: string): Promise<AuthUser> => {
    const state = readState();
    const normalized = email.trim().toLowerCase();
    const user = state.users.find((u) => u.email.toLowerCase() === normalized);
    if (!user || user.password !== password) {
      throw new LocalApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
    }
    if (!user.isActive) {
      const retailer = state.retailers.find((r) => r.userId === user.id);
      if (retailer?.status === 'SUSPENDED') {
        // Allow retailer login to see the suspended status screen (catalogue remains locked!)
        writeSessionUserId(user.id);
        return toAuthUser(state, user);
      }
      throw new LocalApiError(403, 'ACCOUNT_DISABLED', 'Your account has been suspended by the wholesaler.');
    }
    if (user.roleType === 'STAFF') {
      const stf = state.staff.find((s) => s.userId === user.id);
      if (!stf || !stf.isActive) {
        throw new LocalApiError(403, 'STAFF_INACTIVE', 'Your staff account is currently suspended.');
      }
    }
    user.lastLoginAt = new Date().toISOString();
    writeSessionUserId(user.id);
    writeState(state);
    return toAuthUser(state, user);
  },

  logout: async (): Promise<void> => {
    writeSessionUserId(null);
  },

  getCurrentUser: async (): Promise<AuthUser | null> => {
    const sessionId = readSessionUserId();
    if (!sessionId) return null;
    const state = readState();
    const user = state.users.find((u) => u.id === sessionId);
    if (!user) return null;
    return toAuthUser(state, user);
  },

  registerRetailer: async (input: {
    ownerName: string;
    shopName: string;
    mobileNumber: string;
    email: string;
    password: string;
    shopAddress: string;
    gstin?: string;
    businessRegistrationDetails: string;
    shopPhotoFile?: File | null;
    verificationFiles?: File[];
  }): Promise<{ message: string; retailer: Retailer; user: AuthUser }> => {
    const state = readState();
    const normalizedEmail = input.email.trim().toLowerCase();

    if (state.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      throw new LocalApiError(409, 'EMAIL_EXISTS', 'An account with this email already exists.');
    }

    let shopPhotoUrl: string | null = null;
    if (input.shopPhotoFile) {
      const saved = await saveMediaFile(input.shopPhotoFile);
      shopPhotoUrl = saved.ref;
    }

    const verificationDocuments: Retailer['verificationDocuments'] = [];
    for (const file of input.verificationFiles || []) {
      const saved = await saveMediaFile(file);
      verificationDocuments.push({
        name: saved.name,
        url: saved.ref,
        uploadedAt: new Date().toISOString(),
      });
    }

    const now = new Date().toISOString();
    const userId = uid('user-ret');
    const retailerId = uid('ret');

    const newUser: StoredUserRecord = {
      id: userId,
      email: normalizedEmail,
      password: input.password,
      phoneNumber: input.mobileNumber.trim(),
      displayName: input.ownerName.trim(),
      roleType: 'RETAILER',
      isActive: true,
      isSuperAdmin: false,
      permissions: [],
      lastLoginAt: now,
    };

    const newRetailer: Retailer = {
      id: retailerId,
      userId,
      ownerName: input.ownerName.trim(),
      shopName: input.shopName.trim(),
      mobileNumber: input.mobileNumber.trim(),
      email: normalizedEmail,
      shopAddress: input.shopAddress.trim(),
      gstin: input.gstin?.trim() || null,
      businessRegistrationDetails: input.businessRegistrationDetails.trim(),
      shopPhotoUrl,
      verificationDocuments,
      status: 'PENDING',
      canViewPrices: true,
      canPlaceOrders: true,
      reviewNotes: null,
      rejectionReason: null,
      suspensionReason: null,
      approvedAt: null,
      rejectedAt: null,
      suspendedAt: null,
      createdAt: now,
    };

    state.users.push(newUser);
    state.retailers.unshift(newRetailer);

    notifyWholesalerTeam(state, 'manage_retailers', {
      title: 'New Retailer Registration',
      body: `${newRetailer.shopName} (${newRetailer.ownerName}) registered and awaits manual verification.`,
      type: 'NEW_RETAILER_REGISTRATION',
      referenceType: 'RETAILER',
      referenceId: retailerId,
    });

    const authUser = toAuthUser(state, newUser);
    addAudit(state, authUser, 'RETAILER_REGISTERED', 'Retailer', retailerId, {
      shopName: newRetailer.shopName,
      gstin: newRetailer.gstin,
    });

    writeSessionUserId(userId);
    writeState(state);

    return {
      message:
        'Your account is awaiting wholesaler verification. You will receive a notification once your account is approved.',
      retailer: newRetailer,
      user: authUser,
    };
  },

  getDashboard: async () => {
    const state = readState();
    const auth = requireSession(state);
    if (auth.roleType === 'RETAILER') {
      throw new LocalApiError(403, 'FORBIDDEN', 'Wholesaler access required.');
    }

    const activeProducts = state.products.filter((p) => p.isActive);

    return {
      kpis: {
        totalRegisteredRetailers: state.retailers.length,
        pendingRetailers: state.retailers.filter((r) => r.status === 'PENDING').length,
        approvedRetailers: state.retailers.filter((r) => r.status === 'APPROVED').length,
        rejectedRetailers: state.retailers.filter((r) => r.status === 'REJECTED').length,
        suspendedRetailers: state.retailers.filter((r) => r.status === 'SUSPENDED').length,
        totalProducts: activeProducts.length,
        newProductRequests: state.orders.filter(
          (o) => o.status === 'REQUEST_SUBMITTED' || o.status === 'PENDING_ADMIN_APPROVAL'
        ).length,
        pendingOrders: state.orders.filter((o) => o.status === 'PENDING_ADMIN_APPROVAL').length,
        processingOrders: state.orders.filter((o) =>
          ['ACCEPTED', 'PROCESSING_MANUFACTURING', 'READY_FOR_DISPATCH'].includes(o.status)
        ).length,
        dispatchedOrders: state.orders.filter((o) => o.status === 'DISPATCHED').length,
        deliveredOrders: state.orders.filter((o) => o.status === 'DELIVERED').length,
        rejectedOrders: state.orders.filter((o) => o.status === 'REJECTED_CANCELLED').length,
      },
      recentOrders: state.orders.slice(0, 6),
      recentRetailerRequests: state.retailers.filter((r) => r.status === 'PENDING').slice(0, 5),
      categoryBreakdown: state.categories.map((c) => ({
        id: c.id,
        name: c.name,
        productCount: activeProducts.filter((p) => p.categoryId === c.id).length,
      })),
    };
  },

  getRetailers: async (params?: { status?: string; search?: string }): Promise<{ retailers: Retailer[] }> => {
    const state = readState();
    const auth = requireSession(state);
    assertWholesalerPermission(auth, 'view_retailers', 'manage_retailers');

    let list = state.retailers.map((r) => ({
      ...r,
      _count: { orders: state.orders.filter((o) => o.retailerId === r.id).length },
    }));

    if (params?.status) {
      list = list.filter((r) => r.status === params.status);
    }
    if (params?.search) {
      const q = params.search.toLowerCase();
      list = list.filter(
        (r) =>
          r.shopName.toLowerCase().includes(q) ||
          r.ownerName.toLowerCase().includes(q) ||
          r.mobileNumber.toLowerCase().includes(q) ||
          r.email.toLowerCase().includes(q) ||
          (r.gstin || '').toLowerCase().includes(q)
      );
    }
    return { retailers: list };
  },

  getRetailerDetail: async (id: string) => {
    const state = readState();
    const auth = requireSession(state);
    assertWholesalerPermission(auth, 'view_retailers', 'manage_retailers');

    const retailer = state.retailers.find((r) => r.id === id);
    if (!retailer) throw new LocalApiError(404, 'RETAILER_NOT_FOUND', 'Retailer not found.');

    const orders = state.orders.filter((o) => o.retailerId === retailer.id);
    const totalOrderValue = orders.reduce((sum, o) => sum + Number(o.totalAmount), 0);

    return {
      retailer: { ...retailer, orders },
      transactionSummary: {
        totalOrders: orders.length,
        totalOrderValue,
      },
    };
  },

  approveRetailer: async (id: string, notes?: string) => {
    const state = readState();
    const auth = requireSession(state);
    assertWholesalerPermission(auth, 'manage_retailers');

    const retailer = state.retailers.find((r) => r.id === id);
    if (!retailer) throw new LocalApiError(404, 'RETAILER_NOT_FOUND', 'Retailer not found.');

    const user = state.users.find((u) => u.id === retailer.userId);
    if (user) user.isActive = true;

    retailer.status = 'APPROVED';
    retailer.reviewNotes = notes ?? retailer.reviewNotes;
    retailer.rejectionReason = null;
    retailer.suspensionReason = null;
    retailer.approvedAt = new Date().toISOString();

    addNotification(state, retailer.userId, {
      title: 'Retailer Account Approved',
      body: `Welcome to GoldLink! Your shop "${retailer.shopName}" has been verified. You can now access the private gold jewellery catalogue.`,
      type: 'RETAILER_APPROVED',
      referenceType: 'RETAILER',
      referenceId: retailer.id,
    });

    addAudit(state, auth, 'RETAILER_APPROVED', 'Retailer', retailer.id, {
      shopName: retailer.shopName,
      notes: notes ?? null,
    });

    writeState(state);
    return { retailer };
  },

  rejectRetailer: async (id: string, reason: string) => {
    const state = readState();
    const auth = requireSession(state);
    assertWholesalerPermission(auth, 'manage_retailers');

    const retailer = state.retailers.find((r) => r.id === id);
    if (!retailer) throw new LocalApiError(404, 'RETAILER_NOT_FOUND', 'Retailer not found.');

    retailer.status = 'REJECTED';
    retailer.rejectionReason = reason;
    retailer.rejectedAt = new Date().toISOString();

    addNotification(state, retailer.userId, {
      title: 'Retailer Verification Update',
      body: `Your registration for "${retailer.shopName}" was not approved. Reason: ${reason}`,
      type: 'RETAILER_REJECTED',
      referenceType: 'RETAILER',
      referenceId: retailer.id,
    });

    addAudit(state, auth, 'RETAILER_REJECTED', 'Retailer', retailer.id, {
      shopName: retailer.shopName,
      reason,
    });

    writeState(state);
    return { retailer };
  },

  suspendRetailer: async (id: string, reason: string) => {
    const state = readState();
    const auth = requireSession(state);
    assertWholesalerPermission(auth, 'manage_retailers');

    const retailer = state.retailers.find((r) => r.id === id);
    if (!retailer) throw new LocalApiError(404, 'RETAILER_NOT_FOUND', 'Retailer not found.');

    const user = state.users.find((u) => u.id === retailer.userId);
    if (user) user.isActive = false;

    retailer.status = 'SUSPENDED';
    retailer.suspensionReason = reason;
    retailer.suspendedAt = new Date().toISOString();

    addNotification(state, retailer.userId, {
      title: 'Retailer Account Suspended',
      body: `Your GoldLink access for "${retailer.shopName}" has been suspended. Reason: ${reason}`,
      type: 'RETAILER_SUSPENDED',
      referenceType: 'RETAILER',
      referenceId: retailer.id,
    });

    addAudit(state, auth, 'RETAILER_SUSPENDED', 'Retailer', retailer.id, {
      shopName: retailer.shopName,
      reason,
    });

    writeState(state);
    return { retailer };
  },

  reactivateRetailer: async (id: string) => {
    const state = readState();
    const auth = requireSession(state);
    assertWholesalerPermission(auth, 'manage_retailers');

    const retailer = state.retailers.find((r) => r.id === id);
    if (!retailer) throw new LocalApiError(404, 'RETAILER_NOT_FOUND', 'Retailer not found.');

    const user = state.users.find((u) => u.id === retailer.userId);
    if (user) user.isActive = true;

    retailer.status = 'APPROVED';
    retailer.suspensionReason = null;
    retailer.rejectionReason = null;
    retailer.approvedAt = new Date().toISOString();

    addNotification(state, retailer.userId, {
      title: 'Retailer Account Reactivated',
      body: `Your GoldLink wholesale access for "${retailer.shopName}" has been reactivated.`,
      type: 'RETAILER_APPROVED',
      referenceType: 'RETAILER',
      referenceId: retailer.id,
    });

    addAudit(state, auth, 'RETAILER_REACTIVATED', 'Retailer', retailer.id, {
      shopName: retailer.shopName,
    });

    writeState(state);
    return { retailer };
  },

  updateRetailerPermissions: async (
    id: string,
    patch: { canViewPrices?: boolean; canPlaceOrders?: boolean }
  ) => {
    const state = readState();
    const auth = requireSession(state);
    assertWholesalerPermission(auth, 'manage_retailers');

    const retailer = state.retailers.find((r) => r.id === id);
    if (!retailer) throw new LocalApiError(404, 'RETAILER_NOT_FOUND', 'Retailer not found.');

    if (patch.canViewPrices !== undefined) retailer.canViewPrices = patch.canViewPrices;
    if (patch.canPlaceOrders !== undefined) retailer.canPlaceOrders = patch.canPlaceOrders;

    addAudit(state, auth, 'RETAILER_PERMISSIONS_UPDATED', 'Retailer', retailer.id, patch);
    writeState(state);
    return { retailer };
  },

  getCategories: async (): Promise<{ categories: Category[] }> => {
    const state = readState();
    const auth = requireSession(state);
    assertCatalogueAccess(auth);
    return { categories: state.categories };
  },

  getProducts: async (params?: {
    categoryId?: string;
    purity?: string;
    availability?: string;
    search?: string;
  }): Promise<{ products: Product[] }> => {
    const state = readState();
    const auth = requireSession(state);
    assertCatalogueAccess(auth);

    let list = state.products.filter((p) => p.isActive);
    if (params?.categoryId) list = list.filter((p) => p.categoryId === params.categoryId);
    if (params?.purity) list = list.filter((p) => p.purity === params.purity);
    if (params?.availability) list = list.filter((p) => p.availability === params.availability);
    if (params?.search) {
      const q = params.search.toLowerCase();
      list = list.filter(
        (p) =>
          p.productCode.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
      );
    }

    const canViewPrices =
      auth.roleType !== 'RETAILER' || Boolean(auth.retailer?.canViewPrices);

    return {
      products: list.map((p) => ({
        ...p,
        category: state.categories.find((c) => c.id === p.categoryId),
        price: canViewPrices ? p.price : null,
        makingCharges: canViewPrices ? p.makingCharges : null,
      })),
    };
  },

  getProductById: async (idOrCode: string): Promise<{ product: Product }> => {
    const state = readState();
    const auth = requireSession(state);
    assertCatalogueAccess(auth);

    const product = state.products.find(
      (p) => (p.id === idOrCode || p.productCode === idOrCode) && (p.isActive || auth.roleType !== 'RETAILER')
    );
    if (!product) throw new LocalApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');

    const canViewPrices =
      auth.roleType !== 'RETAILER' || Boolean(auth.retailer?.canViewPrices);

    return {
      product: {
        ...product,
        category: state.categories.find((c) => c.id === product.categoryId),
        price: canViewPrices ? product.price : null,
        makingCharges: canViewPrices ? product.makingCharges : null,
      },
    };
  },

  createProduct: async (input: {
    productCode: string;
    name: string;
    categoryId: string;
    purity: GoldPurity;
    grossWeightGrams: number;
    netWeightGrams: number;
    stoneWeightGrams: number;
    makingCharges: number;
    price: number;
    availability: ProductAvailability;
    stockQuantity: number;
    description: string;
  }): Promise<{ product: Product }> => {
    const state = readState();
    const auth = requireSession(state);
    assertWholesalerPermission(auth, 'manage_products');

    const code = input.productCode.trim().toUpperCase();
    if (state.products.some((p) => p.productCode === code && p.isActive)) {
      throw new LocalApiError(409, 'DUPLICATE_CODE', `Product ID ${code} already exists.`);
    }
    if (input.netWeightGrams > input.grossWeightGrams) {
      throw new LocalApiError(400, 'INVALID_WEIGHT', 'Net gold weight cannot exceed gross weight.');
    }

    const category = state.categories.find((c) => c.id === input.categoryId);
    const product: Product = {
      id: uid('prod'),
      productCode: code,
      name: input.name.trim(),
      categoryId: input.categoryId,
      category,
      purity: input.purity,
      grossWeightGrams: input.grossWeightGrams,
      netWeightGrams: input.netWeightGrams,
      stoneWeightGrams: input.stoneWeightGrams,
      makingCharges: input.makingCharges,
      price: input.price,
      availability: input.availability,
      stockQuantity: input.stockQuantity,
      description: input.description.trim(),
      qrPayload: `GOLDLINK:PRODUCT:${code}`,
      isActive: true,
      images: [],
      createdAt: new Date().toISOString(),
    };

    state.products.unshift(product);
    addAudit(state, auth, 'PRODUCT_CREATED', 'Product', product.id, {
      productCode: product.productCode,
      name: product.name,
      price: product.price,
    });
    writeState(state);
    return { product };
  },

  updateProduct: async (
    id: string,
    patch: Partial<{
      productCode: string;
      name: string;
      categoryId: string;
      purity: GoldPurity;
      grossWeightGrams: number;
      netWeightGrams: number;
      stoneWeightGrams: number;
      makingCharges: number;
      price: number;
      availability: ProductAvailability;
      stockQuantity: number;
      description: string;
    }>
  ): Promise<{ product: Product }> => {
    const state = readState();
    const auth = requireSession(state);
    assertWholesalerPermission(auth, 'manage_products');

    const product = state.products.find((p) => p.id === id);
    if (!product) throw new LocalApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');

    const prevPrice = product.price;
    const nextGross = patch.grossWeightGrams ?? Number(product.grossWeightGrams);
    const nextNet = patch.netWeightGrams ?? Number(product.netWeightGrams);
    if (nextNet > nextGross) {
      throw new LocalApiError(400, 'INVALID_WEIGHT', 'Net gold weight cannot exceed gross weight.');
    }

    if (patch.productCode) {
      const code = patch.productCode.trim().toUpperCase();
      product.productCode = code;
      product.qrPayload = `GOLDLINK:PRODUCT:${code}`;
    }
    if (patch.name !== undefined) product.name = patch.name.trim();
    if (patch.categoryId !== undefined) {
      product.categoryId = patch.categoryId;
      product.category = state.categories.find((c) => c.id === patch.categoryId);
    }
    if (patch.purity !== undefined) product.purity = patch.purity;
    if (patch.grossWeightGrams !== undefined) product.grossWeightGrams = patch.grossWeightGrams;
    if (patch.netWeightGrams !== undefined) product.netWeightGrams = patch.netWeightGrams;
    if (patch.stoneWeightGrams !== undefined) product.stoneWeightGrams = patch.stoneWeightGrams;
    if (patch.makingCharges !== undefined) product.makingCharges = patch.makingCharges;
    if (patch.price !== undefined) product.price = patch.price;
    if (patch.availability !== undefined) product.availability = patch.availability;
    if (patch.stockQuantity !== undefined) product.stockQuantity = patch.stockQuantity;
    if (patch.description !== undefined) product.description = patch.description.trim();

    addAudit(state, auth, 'PRODUCT_UPDATED', 'Product', product.id, {
      productCode: product.productCode,
      previousPrice: prevPrice,
      newPrice: product.price,
    });
    writeState(state);
    return { product };
  },

  deleteProduct: async (id: string): Promise<void> => {
    const state = readState();
    const auth = requireSession(state);
    assertWholesalerPermission(auth, 'manage_products');

    const product = state.products.find((p) => p.id === id);
    if (!product) throw new LocalApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');

    const referenced = state.orders.some((o) => o.items.some((i) => i.productId === id));
    if (referenced) {
      product.isActive = false;
    } else {
      for (const img of product.images) {
        await deleteMediaRef(img.url).catch(() => {});
      }
      state.products = state.products.filter((p) => p.id !== id);
    }

    addAudit(state, auth, 'PRODUCT_DELETED', 'Product', id, {
      productCode: product.productCode,
      archived: referenced,
    });
    writeState(state);
  },

  addProductImages: async (productId: string, files: File[]): Promise<{ product: Product }> => {
    const state = readState();
    const auth = requireSession(state);
    assertWholesalerPermission(auth, 'manage_products');

    const product = state.products.find((p) => p.id === productId);
    if (!product) throw new LocalApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');

    for (let i = 0; i < files.length; i++) {
      const saved = await saveMediaFile(files[i]);
      product.images.push({
        id: uid('pimg'),
        productId: product.id,
        url: saved.ref,
        altText: `${product.name} - View ${product.images.length + 1}`,
        isPrimary: product.images.length === 0,
        sortOrder: product.images.length,
      });
    }

    addAudit(state, auth, 'PRODUCT_IMAGES_UPLOADED', 'Product', product.id, {
      count: files.length,
    });
    writeState(state);
    return { product };
  },

  deleteProductImage: async (productId: string, imageId: string): Promise<void> => {
    const state = readState();
    const auth = requireSession(state);
    assertWholesalerPermission(auth, 'manage_products');

    const product = state.products.find((p) => p.id === productId);
    if (!product) throw new LocalApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');

    const img = product.images.find((i) => i.id === imageId);
    if (img) {
      await deleteMediaRef(img.url).catch(() => {});
      product.images = product.images.filter((i) => i.id !== imageId);
    }
    writeState(state);
  },

  createOrder: async (input: {
    items: Array<{ productId: string; quantity: number; requestedWeightGrams?: number }>;
    specialInstructions?: string;
  }): Promise<{ order: Order }> => {
    const state = readState();
    const auth = requireSession(state);
    if (auth.roleType !== 'RETAILER' || !auth.retailer || auth.retailer.status !== 'APPROVED') {
      throw new LocalApiError(403, 'RETAILER_NOT_APPROVED', 'Only approved retailers can submit orders.');
    }
    if (!auth.retailer.canPlaceOrders) {
      throw new LocalApiError(403, 'ORDERING_DISABLED', 'Ordering is disabled for your shop by the wholesaler.');
    }

    let totalAmount = 0;
    const orderItems: Order['items'] = [];

    for (const reqItem of input.items) {
      const product = state.products.find((p) => p.id === reqItem.productId && p.isActive);
      if (!product) {
        throw new LocalApiError(404, 'PRODUCT_NOT_FOUND', 'Selected product is no longer available.');
      }
      if (product.availability === 'OUT_OF_STOCK') {
        throw new LocalApiError(400, 'OUT_OF_STOCK', `${product.productCode} is out of stock.`);
      }

      const unitPrice = Number(product.price ?? 0);
      const lineTotal = unitPrice * reqItem.quantity;
      totalAmount += lineTotal;

      orderItems.push({
        id: uid('oi'),
        productId: product.id,
        productCodeSnapshot: product.productCode,
        productNameSnapshot: product.name,
        puritySnapshot: product.purity,
        quantity: reqItem.quantity,
        requestedWeightGrams: reqItem.requestedWeightGrams ?? null,
        unitPriceSnapshot: unitPrice,
        makingChargesSnapshot: Number(product.makingCharges ?? 0),
        lineTotal,
        product,
      });
    }

    const now = new Date().toISOString();
    const datePart = now.slice(0, 10).replace(/-/g, '');
    const seq = String(state.orders.length + 1).padStart(4, '0');
    const orderNumber = `ORD-${datePart}-${seq}`;

    const newOrder: Order = {
      id: uid('ord'),
      orderNumber,
      retailerId: auth.retailer.id,
      retailer: {
        id: auth.retailer.id,
        shopName: auth.retailer.shopName,
        ownerName: auth.retailer.ownerName,
        mobileNumber: auth.retailer.mobileNumber,
        email: auth.retailer.email,
        shopAddress: auth.retailer.shopAddress,
        gstin: auth.retailer.gstin,
      },
      status: 'PENDING_ADMIN_APPROVAL',
      totalAmount,
      specialInstructions: input.specialInstructions?.trim() || null,
      adminNotes: null,
      rejectionReason: null,
      cancellationRequested: false,
      cancellationReason: null,
      cancellationRequestedAt: null,
      requestedAt: now,
      acceptedAt: null,
      processingAt: null,
      readyForDispatchAt: null,
      dispatchedAt: null,
      deliveredAt: null,
      rejectedCancelledAt: null,
      items: orderItems,
      statusHistory: [
        {
          id: uid('osh'),
          fromStatus: null,
          toStatus: 'REQUEST_SUBMITTED',
          note: 'Order request submitted by retailer',
          createdAt: now,
          changedBy: { id: auth.id, displayName: auth.displayName, roleType: auth.roleType },
        },
        {
          id: uid('osh'),
          fromStatus: 'REQUEST_SUBMITTED',
          toStatus: 'PENDING_ADMIN_APPROVAL',
          note: 'Queued for wholesaler review',
          createdAt: now,
          changedBy: { id: auth.id, displayName: auth.displayName, roleType: auth.roleType },
        },
      ],
    };

    state.orders.unshift(newOrder);

    notifyWholesalerTeam(state, 'manage_orders', {
      title: 'New Jewellery Order Request',
      body: `${auth.retailer.shopName} submitted order ${orderNumber}.`,
      type: 'NEW_ORDER_REQUEST',
      referenceType: 'ORDER',
      referenceId: newOrder.id,
    });

    addAudit(state, auth, 'ORDER_REQUEST_SUBMITTED', 'Order', newOrder.id, {
      orderNumber,
      totalAmount,
    });

    writeState(state);
    return { order: newOrder };
  },

  getOrders: async (params?: { status?: string; search?: string }): Promise<{ orders: Order[] }> => {
    const state = readState();
    const auth = requireSession(state);

    let list = [...state.orders];
    if (auth.roleType === 'RETAILER') {
      if (!auth.retailer || auth.retailer.status !== 'APPROVED') {
        throw new LocalApiError(403, 'RETAILER_NOT_APPROVED', 'Only approved retailers can view orders.');
      }
      list = list.filter((o) => o.retailerId === auth.retailer!.id);
    } else {
      assertWholesalerPermission(auth, 'manage_orders', 'update_delivery_status');
    }

    if (params?.status) list = list.filter((o) => o.status === params.status);
    if (params?.search) {
      const q = params.search.toLowerCase();
      list = list.filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(q) ||
          (o.retailer?.shopName || '').toLowerCase().includes(q) ||
          o.items.some(
            (i) =>
              i.productCodeSnapshot.toLowerCase().includes(q) ||
              i.productNameSnapshot.toLowerCase().includes(q)
          )
      );
    }

    return { orders: list };
  },

  getOrderById: async (id: string): Promise<{ order: Order }> => {
    const state = readState();
    const auth = requireSession(state);

    const order = state.orders.find((o) => o.id === id || o.orderNumber === id);
    if (!order) throw new LocalApiError(404, 'ORDER_NOT_FOUND', 'Order not found.');

    if (auth.roleType === 'RETAILER') {
      if (!auth.retailer || auth.retailer.status !== 'APPROVED') {
        throw new LocalApiError(403, 'RETAILER_NOT_APPROVED', 'Approval required.');
      }
      if (order.retailerId !== auth.retailer.id) {
        throw new LocalApiError(403, 'FORBIDDEN', 'You can only view your own shop orders.');
      }
    } else {
      assertWholesalerPermission(auth, 'manage_orders', 'update_delivery_status');
    }

    return { order };
  },

  requestOrderCancellation: async (orderId: string, reason: string): Promise<{ order: Order }> => {
    const state = readState();
    const auth = requireSession(state);
    if (auth.roleType !== 'RETAILER' || !auth.retailer || auth.retailer.status !== 'APPROVED') {
      throw new LocalApiError(403, 'FORBIDDEN', 'Approved retailer required.');
    }

    const order = state.orders.find((o) => o.id === orderId);
    if (!order) throw new LocalApiError(404, 'ORDER_NOT_FOUND', 'Order not found.');
    if (order.retailerId !== auth.retailer.id) {
      throw new LocalApiError(403, 'FORBIDDEN', 'You can only cancel your own orders.');
    }
    if (['DISPATCHED', 'DELIVERED', 'REJECTED_CANCELLED'].includes(order.status)) {
      throw new LocalApiError(400, 'CANCELLATION_NOT_ALLOWED', `Order is already ${order.status}.`);
    }

    order.cancellationRequested = true;
    order.cancellationReason = reason;
    order.cancellationRequestedAt = new Date().toISOString();

    notifyWholesalerTeam(state, 'manage_orders', {
      title: 'Order Cancellation Request',
      body: `${auth.retailer.shopName} requested cancellation for ${order.orderNumber}. Reason: ${reason}`,
      type: 'ORDER_CANCELLATION_REQUEST',
      referenceType: 'ORDER',
      referenceId: order.id,
    });

    addAudit(state, auth, 'ORDER_CANCELLATION_REQUESTED', 'Order', order.id, {
      orderNumber: order.orderNumber,
      reason,
    });

    writeState(state);
    return { order };
  },

  updateOrderStatus: async (
    orderId: string,
    input: { status: OrderStatus; note?: string; rejectionReason?: string }
  ): Promise<{ order: Order }> => {
    const state = readState();
    const auth = requireSession(state);

    if (auth.roleType === 'RETAILER') {
      throw new LocalApiError(403, 'FORBIDDEN', 'Retailers cannot update order status.');
    }

    const isDeliveryOnly = [
      'PROCESSING_MANUFACTURING',
      'READY_FOR_DISPATCH',
      'DISPATCHED',
      'DELIVERED',
    ].includes(input.status);

    if (!auth.isSuperAdmin) {
      const hasManage = auth.permissions.includes('manage_orders');
      const hasDelivery = auth.permissions.includes('update_delivery_status');
      if (!hasManage && !(hasDelivery && isDeliveryOnly)) {
        throw new LocalApiError(403, 'INSUFFICIENT_PERMISSIONS', 'Missing permission for this transition.');
      }
    }

    const order = state.orders.find((o) => o.id === orderId);
    if (!order) throw new LocalApiError(404, 'ORDER_NOT_FOUND', 'Order not found.');

    const allowed = ALLOWED_ORDER_TRANSITIONS[order.status];
    if (!allowed.includes(input.status)) {
      throw new LocalApiError(
        400,
        'INVALID_STATUS_TRANSITION',
        `Cannot transition order from ${order.status} to ${input.status}.`
      );
    }

    const prevStatus = order.status;
    const now = new Date().toISOString();
    order.status = input.status;
    if (input.note) order.adminNotes = input.note;
    if (input.rejectionReason) order.rejectionReason = input.rejectionReason;
    if (input.status === 'ACCEPTED') order.acceptedAt = now;
    if (input.status === 'PROCESSING_MANUFACTURING') order.processingAt = now;
    if (input.status === 'READY_FOR_DISPATCH') order.readyForDispatchAt = now;
    if (input.status === 'DISPATCHED') order.dispatchedAt = now;
    if (input.status === 'DELIVERED') order.deliveredAt = now;
    if (input.status === 'REJECTED_CANCELLED') order.rejectedCancelledAt = now;

    order.statusHistory.push({
      id: uid('osh'),
      fromStatus: prevStatus,
      toStatus: input.status,
      note: input.note || input.rejectionReason || null,
      createdAt: now,
      changedBy: { id: auth.id, displayName: auth.displayName, roleType: auth.roleType },
    });

    const retailer = state.retailers.find((r) => r.id === order.retailerId);
    if (retailer) {
      addNotification(state, retailer.userId, {
        title: `Order ${input.status.replace(/_/g, ' ')}`,
        body: `Order ${order.orderNumber} updated to ${input.status.replace(/_/g, ' ')}.${input.rejectionReason ? ` Reason: ${input.rejectionReason}` : ''}`,
        type: 'ORDER_STATUS',
        referenceType: 'ORDER',
        referenceId: order.id,
      });
    }

    addAudit(state, auth, 'ORDER_STATUS_UPDATED', 'Order', order.id, {
      orderNumber: order.orderNumber,
      fromStatus: prevStatus,
      toStatus: input.status,
    });

    writeState(state);
    return { order };
  },

  getNotifications: async (): Promise<{ notifications: AppNotification[]; unreadCount: number }> => {
    const state = readState();
    const auth = requireSession(state);

    const mine = state.notifications.filter((n) => n.userId === auth.id);
    return {
      notifications: mine,
      unreadCount: mine.filter((n) => !n.isRead).length,
    };
  },

  markNotificationRead: async (id: string): Promise<void> => {
    const state = readState();
    const auth = requireSession(state);
    const notif = state.notifications.find((n) => n.id === id && n.userId === auth.id);
    if (notif) {
      notif.isRead = true;
      notif.readAt = notif.readAt || new Date().toISOString();
      writeState(state);
    }
  },

  markAllNotificationsRead: async (): Promise<void> => {
    const state = readState();
    const auth = requireSession(state);
    const now = new Date().toISOString();
    state.notifications.forEach((n) => {
      if (n.userId === auth.id && !n.isRead) {
        n.isRead = true;
        n.readAt = now;
      }
    });
    writeState(state);
  },

  sendPendingReminders: async (): Promise<{ remindedCount: number }> => {
    const state = readState();
    const auth = requireSession(state);
    assertWholesalerPermission(auth, 'manage_orders');

    const pendingCount = state.orders.filter((o) => o.status === 'PENDING_ADMIN_APPROVAL').length;
    if (pendingCount > 0) {
      notifyWholesalerTeam(state, 'manage_orders', {
        title: 'Pending Order Reminder',
        body: `${pendingCount} order request(s) are currently awaiting wholesaler review.`,
        type: 'PENDING_ORDER_REMINDER',
        referenceType: 'ORDER',
      });
      writeState(state);
    }
    return { remindedCount: pendingCount };
  },

  getPermissions: async () => ({ permissions: SYSTEM_PERMISSIONS }),

  getStaffList: async (): Promise<{ staff: StaffMember[] }> => {
    const state = readState();
    const auth = requireSession(state);
    assertWholesalerPermission(auth, 'manage_staff');

    const list: StaffMember[] = state.staff.map((s) => {
      const user = state.users.find((u) => u.id === s.userId)!;
      return {
        id: s.id,
        employeeCode: s.employeeCode,
        fullName: s.fullName,
        designation: s.designation,
        department: s.department,
        isSuperAdmin: s.isSuperAdmin,
        isActive: s.isActive,
        user: {
          id: user.id,
          email: user.email,
          phoneNumber: user.phoneNumber,
          isActive: user.isActive,
          lastLoginAt: user.lastLoginAt,
        },
        permissions: s.permissionCodes.map((code) => {
          const def = SYSTEM_PERMISSIONS.find((p) => p.code === code)!;
          return { permission: { id: def.id, code: def.code, name: def.name } };
        }),
      };
    });

    return { staff: list };
  },

  createStaff: async (input: {
    fullName: string;
    email: string;
    employeeCode: string;
    designation?: string;
    temporaryPassword?: string;
    permissionCodes: string[];
  }) => {
    const state = readState();
    const auth = requireSession(state);
    assertWholesalerPermission(auth, 'manage_staff');

    const email = input.email.trim().toLowerCase();
    if (state.users.some((u) => u.email.toLowerCase() === email)) {
      throw new LocalApiError(409, 'EMAIL_EXISTS', 'A user with this email already exists.');
    }

    const userId = uid('user-stf');
    const staffId = uid('staff');

    state.users.push({
      id: userId,
      email,
      password: input.temporaryPassword || 'Staff123',
      phoneNumber: null,
      displayName: input.fullName.trim(),
      roleType: 'STAFF',
      isActive: true,
      isSuperAdmin: false,
      permissions: input.permissionCodes,
      lastLoginAt: null,
    });

    state.staff.push({
      id: staffId,
      userId,
      employeeCode: input.employeeCode.trim().toUpperCase(),
      fullName: input.fullName.trim(),
      designation: input.designation?.trim() || null,
      department: 'Operations',
      isSuperAdmin: false,
      isActive: true,
      permissionCodes: input.permissionCodes,
    });

    addAudit(state, auth, 'STAFF_CREATED', 'Staff', staffId, {
      email,
      permissions: input.permissionCodes,
    });

    writeState(state);
  },

  updateStaff: async (
    staffId: string,
    patch: { isActive?: boolean; permissionCodes?: string[] }
  ) => {
    const state = readState();
    const auth = requireSession(state);
    assertWholesalerPermission(auth, 'manage_staff');

    const stf = state.staff.find((s) => s.id === staffId);
    if (!stf) throw new LocalApiError(404, 'STAFF_NOT_FOUND', 'Staff record not found.');

    const user = state.users.find((u) => u.id === stf.userId);
    if (patch.isActive !== undefined) {
      stf.isActive = patch.isActive;
      if (user) user.isActive = patch.isActive;
    }
    if (patch.permissionCodes !== undefined) {
      stf.permissionCodes = patch.permissionCodes;
      if (user) user.permissions = patch.permissionCodes;
    }

    addAudit(state, auth, 'STAFF_UPDATED', 'Staff', staffId, patch);
    writeState(state);
  },

  getAuditLogs: async (entityType?: string): Promise<{ logs: AuditLog[] }> => {
    const state = readState();
    const auth = requireSession(state);
    assertWholesalerPermission(auth, 'view_audit_logs');

    const logs: AuditLog[] = state.auditLogs
      .filter((l) => (!entityType ? true : l.entityType === entityType))
      .map((l) => ({
        id: l.id,
        action: l.action,
        entityType: l.entityType,
        entityId: l.entityId,
        details: l.details,
        ipAddress: l.ipAddress,
        createdAt: l.createdAt,
        actor: l.actorUserId
          ? {
              id: l.actorUserId,
              displayName: l.actorDisplayName,
              email: l.actorEmail,
              roleType: l.actorRole as UserRoleType,
            }
          : null,
      }));

    return { logs };
  },

  getReports: async () => {
    const state = readState();
    const auth = requireSession(state);
    assertWholesalerPermission(auth, 'view_reports');

    const retailerTransactions = state.retailers.map((r) => {
      const rOrders = state.orders.filter((o) => o.retailerId === r.id);
      return {
        retailerId: r.id,
        shopName: r.shopName,
        ownerName: r.ownerName,
        status: r.status,
        totalOrders: rOrders.length,
        deliveredOrders: rOrders.filter((o) => o.status === 'DELIVERED').length,
        totalQuantity: rOrders.reduce(
          (sum, o) => sum + o.items.reduce((s, i) => s + i.quantity, 0),
          0
        ),
        totalValue: rOrders
          .filter((o) => o.status !== 'REJECTED_CANCELLED')
          .reduce((sum, o) => sum + Number(o.totalAmount), 0),
      };
    });

    const demandMap = new Map<
      string,
      { productId: string; productCode: string; name: string; requests: number; totalQty: number; revenue: number }
    >();
    for (const o of state.orders) {
      for (const item of o.items) {
        const cur = demandMap.get(item.productId) ?? {
          productId: item.productId,
          productCode: item.productCodeSnapshot,
          name: item.productNameSnapshot,
          requests: 0,
          totalQty: 0,
          revenue: 0,
        };
        cur.requests += 1;
        cur.totalQty += item.quantity;
        cur.revenue += Number(item.lineTotal);
        demandMap.set(item.productId, cur);
      }
    }

    const ALL_STATUSES: OrderStatus[] = [
      'REQUEST_SUBMITTED',
      'PENDING_ADMIN_APPROVAL',
      'ACCEPTED',
      'PROCESSING_MANUFACTURING',
      'READY_FOR_DISPATCH',
      'DISPATCHED',
      'DELIVERED',
      'REJECTED_CANCELLED',
    ];

    const statusBreakdown = ALL_STATUSES.map((status) => ({
      status,
      count: state.orders.filter((o) => o.status === status).length,
      value: state.orders
        .filter((o) => o.status === status)
        .reduce((sum, o) => sum + Number(o.totalAmount), 0),
    }));

    return {
      retailerTransactions,
      topProducts: Array.from(demandMap.values()).sort((a, b) => b.totalQty - a.totalQty),
      statusBreakdown,
    };
  },

  getSettings: async () => {
    const state = readState();
    const auth = requireSession(state);
    assertWholesalerPermission(auth, 'manage_settings');
    return { settings: state.settings };
  },

  updateSettings: async (patch: Partial<WholesalerSettings>) => {
    const state = readState();
    const auth = requireSession(state);
    assertWholesalerPermission(auth, 'manage_settings');
    state.settings = { ...state.settings, ...patch };
    addAudit(state, auth, 'SETTINGS_UPDATED', 'WholesalerSetting', 'default', patch);
    writeState(state);
    return { settings: state.settings };
  },
};

