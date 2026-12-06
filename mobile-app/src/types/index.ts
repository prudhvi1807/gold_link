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

export interface VerificationDocument {
  name: string;
  url: string;
  storagePath?: string;
}

export interface RetailerProfile {
  id: string;
  ownerName: string;
  shopName: string;
  mobileNumber: string;
  email: string;
  shopAddress: string;
  gstin: string | null;
  businessRegistrationDetails: string;
  shopPhotoUrl: string | null;
  verificationDocuments: VerificationDocument[];
  status: RetailerStatus;
  canViewPrices: boolean;
  canPlaceOrders: boolean;
  rejectionReason: string | null;
  suspensionReason: string | null;
  createdAt: string;
}

export interface AuthMeResponse {
  user: {
    id: string;
    firebaseUid: string;
    email: string | null;
    phoneNumber: string | null;
    displayName: string;
    roleType: 'SUPER_ADMIN' | 'STAFF' | 'RETAILER';
    isActive: boolean;
    retailer: RetailerProfile | null;
  };
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string | null;
}

export interface ProductImage {
  id: string;
  url: string;
  altText: string | null;
  isPrimary: boolean;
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
  images: ProductImage[];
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
  lineTotal: string | number;
  product?: Product;
}

export interface OrderStatusHistory {
  id: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  note: string | null;
  createdAt: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  totalAmount: string | number;
  specialInstructions: string | null;
  rejectionReason: string | null;
  cancellationRequested: boolean;
  cancellationReason: string | null;
  requestedAt: string;
  items: OrderItem[];
  statusHistory: OrderStatusHistory[];
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  type: string;
  referenceType: string | null;
  referenceId: string | null;
  isRead: boolean;
  createdAt: string;
}

