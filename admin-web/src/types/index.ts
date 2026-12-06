export type UserRoleType = 'SUPER_ADMIN' | 'STAFF' | 'RETAILER';
export type RetailerStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
export type GoldPurity = 'K18' | 'K22' | 'K24';
export type ProductAvailability = 'IN_STOCK' | 'MADE_TO_ORDER' | 'OUT_OF_STOCK';

export type OrderStatus =
  | 'REQUEST_SUBMITTED'
  | 'PENDING_ADMIN_APPROVAL'
  | 'ACCEPTED'
  | 'PROCESSING_MANUFACTURING'
  | 'READY_FOR_DISPATCH'
  | 'DISPATCHED'
  | 'DELIVERED'
  | 'REJECTED_CANCELLED';

export interface VerificationDoc {
  name: string;
  url: string;
  storagePath?: string;
  uploadedAt?: string;
}

export interface Retailer {
  id: string;
  userId: string;
  ownerName: string;
  shopName: string;
  mobileNumber: string;
  email: string;
  shopAddress: string;
  gstin: string | null;
  businessRegistrationDetails: string;
  shopPhotoUrl: string | null;
  verificationDocuments: VerificationDoc[];
  status: RetailerStatus;
  canViewPrices: boolean;
  canPlaceOrders: boolean;
  reviewNotes: string | null;
  rejectionReason: string | null;
  suspensionReason: string | null;
  approvedAt: string | null;
  rejectedAt: string | null;
  suspendedAt: string | null;
  createdAt: string;
  _count?: { orders: number };
}

export interface AuthUser {
  id: string;
  firebaseUid: string;
  email: string | null;
  phoneNumber: string | null;
  displayName: string;
  roleType: UserRoleType;
  isActive: boolean;
  isSuperAdmin: boolean;
  permissions: string[];
  retailer?: Retailer | null;
  staff?: {
    id: string;
    employeeCode: string;
    isSuperAdmin: boolean;
    isActive: boolean;
  } | null;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  sortOrder: number;
}

export interface ProductImage {
  id: string;
  productId: string;
  url: string;
  altText: string | null;
  isPrimary: boolean;
  sortOrder: number;
}

export interface Product {
  id: string;
  productCode: string;
  name: string;
  categoryId: string;
  category?: Category;
  purity: GoldPurity;
  grossWeightGrams: string | number;
  netWeightGrams: string | number;
  stoneWeightGrams: string | number;
  makingCharges: string | number | null;
  price: string | number | null;
  availability: ProductAvailability;
  stockQuantity: number;
  description: string;
  qrPayload: string | null;
  isActive: boolean;
  images: ProductImage[];
  createdAt: string;
}

export interface OrderItem {
  id: string;
  productId: string;
  productCodeSnapshot: string;
  productNameSnapshot: string;
  puritySnapshot: GoldPurity;
  quantity: number;
  requestedWeightGrams: string | number | null;
  unitPriceSnapshot: string | number;
  makingChargesSnapshot: string | number;
  lineTotal: string | number;
  product?: Product;
}

export interface OrderStatusHistoryEntry {
  id: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  note: string | null;
  createdAt: string;
  changedBy?: {
    id: string;
    displayName: string;
    roleType: UserRoleType;
  } | null;
}

export interface Order {
  id: string;
  orderNumber: string;
  retailerId: string;
  retailer?: {
    id: string;
    shopName: string;
    ownerName: string;
    mobileNumber?: string;
    email?: string;
    shopAddress?: string;
    gstin?: string | null;
  };
  status: OrderStatus;
  totalAmount: string | number;
  specialInstructions: string | null;
  adminNotes: string | null;
  rejectionReason: string | null;
  cancellationRequested: boolean;
  cancellationReason: string | null;
  cancellationRequestedAt: string | null;
  requestedAt: string;
  acceptedAt: string | null;
  processingAt: string | null;
  readyForDispatchAt: string | null;
  dispatchedAt: string | null;
  deliveredAt: string | null;
  rejectedCancelledAt: string | null;
  items: OrderItem[];
  statusHistory: OrderStatusHistoryEntry[];
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  type: string;
  referenceType: string | null;
  referenceId: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface StaffMember {
  id: string;
  employeeCode: string;
  fullName: string;
  designation: string | null;
  department: string | null;
  isSuperAdmin: boolean;
  isActive: boolean;
  user: {
    id: string;
    email: string | null;
    phoneNumber: string | null;
    isActive: boolean;
    lastLoginAt: string | null;
  };
  permissions: Array<{
    permission: {
      id: string;
      code: string;
      name: string;
    };
  }>;
}

export interface AuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  details: Record<string, unknown>;
  ipAddress: string | null;
  createdAt: string;
  actor: {
    id: string;
    displayName: string;
    email: string | null;
    roleType: UserRoleType;
  } | null;
}
