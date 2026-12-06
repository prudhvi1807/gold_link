import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AppNotification,
  Category,
  GoldPurity,
  Order,
  OrderStatus,
  Product,
  ProductAvailability,
  RetailerProfile,
} from '../types';
import { deleteLocalMediaFile, saveLocalMediaFile } from './mediaStorage';

const STATE_KEY = '@goldlink_demo_state_v1';
const SESSION_KEY = '@goldlink_demo_session_v1';
const PREFS_KEY = '@goldlink_demo_prefs_v1';

export type MobileRoleType = 'SUPER_ADMIN' | 'STAFF' | 'RETAILER';

export interface MobileUserAccount {
  id: string;
  email: string;
  password: string;
  phoneNumber: string | null;
  displayName: string;
  roleType: MobileRoleType;
  isActive: boolean;
  isSuperAdmin: boolean;
  permissions: string[];
  retailer: RetailerProfile | null;
}

interface MobileDemoState {
  users: Array<{
    id: string;
    email: string;
    password: string;
    phoneNumber: string | null;
    displayName: string;
    roleType: MobileRoleType;
    isActive: boolean;
    isSuperAdmin: boolean;
    permissions: string[];
  }>;
  retailers: RetailerProfile[];
  categories: Category[];
  products: Product[];
  orders: Order[];
  notifications: Array<AppNotification & { userId: string }>;
}

const ALL_PERMS = [
  'manage_products',
  'manage_orders',
  'update_delivery_status',
  'view_retailers',
  'manage_retailers',
  'view_reports',
  'view_audit_logs',
  'manage_staff',
  'manage_settings',
];

function createInitialMobileState(): MobileDemoState {
  const now = new Date().toISOString();
  const yesterday = new Date(Date.now() - 86400000).toISOString();

  const categories: Category[] = [
    { id: 'cat-1', slug: 'gold-rings', name: 'Gold rings', description: '22K and 18K hallmark wholesale gold rings' },
    { id: 'cat-2', slug: 'gold-chains', name: 'Gold chains', description: 'Machine-made and handcrafted wholesale gold chains' },
    { id: 'cat-3', slug: 'necklaces', name: 'Necklaces', description: 'Bridal, choker, and daily-wear gold necklaces' },
    { id: 'cat-4', slug: 'bangles', name: 'Bangles', description: 'Traditional and contemporary wholesale gold bangles' },
    { id: 'cat-5', slug: 'bracelets', name: 'Bracelets', description: 'Solid gold bracelets and kadas' },
    { id: 'cat-6', slug: 'earrings', name: 'Earrings', description: 'Jhumkas, studs, drops, and chandbalis' },
    { id: 'cat-7', slug: 'pendants', name: 'Pendants', description: 'Religious, floral, and solitaire-ready pendants' },
    { id: 'cat-8', slug: 'wedding-jewellery', name: 'Wedding jewellery', description: 'Complete bridal sets and mangalsutras' },
    { id: 'cat-9', slug: 'antique-jewellery', name: 'Antique jewellery', description: 'Temple, nakshi, and heritage antique gold collections' },
  ];

  const users: MobileDemoState['users'] = [
    {
      id: 'user-admin-demo',
      email: 'admin@goldlink.demo',
      password: 'Admin123',
      phoneNumber: '+91 98200 11001',
      displayName: 'Aarav Mehta (Wholesaler)',
      roleType: 'SUPER_ADMIN',
      isActive: true,
      isSuperAdmin: true,
      permissions: ALL_PERMS,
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
    },
  ];

  const retailers: Array<RetailerProfile & { userId?: string }> = [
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
      verificationDocuments: [{ name: 'GST_Certificate_Mahalakshmi.pdf', url: '#demo-gst' }],
      status: 'APPROVED',
      canViewPrices: true,
      canPlaceOrders: true,
      rejectionReason: null,
      suspensionReason: null,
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
      verificationDocuments: [{ name: 'Kaveri_Trade_License.pdf', url: '#demo-trade' }],
      status: 'PENDING',
      canViewPrices: true,
      canPlaceOrders: true,
      rejectionReason: null,
      suspensionReason: null,
      createdAt: now,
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
      description: 'Precision-cast 22K 916 BIS hallmarked wholesale ring with satin-brushed bevel.',
      qrPayload: 'GOLDLINK:PRODUCT:GL-RNG-001',
      images: [],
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
      description: 'Hand-embossed heritage temple nakshi craftsmanship with Kemp ruby accents.',
      qrPayload: 'GOLDLINK:PRODUCT:GL-NCK-002',
      images: [],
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
      description: 'Pair of wide bridal gold patla bangles with screw-lock clasps.',
      qrPayload: 'GOLDLINK:PRODUCT:GL-BNG-003',
      images: [],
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
      description: 'Lightweight 18K diamond-cut tiered jhumkas engineered for daily wear.',
      qrPayload: 'GOLDLINK:PRODUCT:GL-EAR-004',
      images: [],
    },
  ];

  const orders: Array<Order & { retailerId?: string; retailerShopName?: string }> = [
    {
      id: 'ord-1',
      retailerId: 'ret-1',
      retailerShopName: 'Sri Mahalakshmi Jewellers',
      orderNumber: 'ORD-20261206-0001',
      status: 'PENDING_ADMIN_APPROVAL',
      totalAmount: 189000,
      specialInstructions: 'Please include BIS HUID tags for Size 16 and Size 18.',
      rejectionReason: null,
      cancellationRequested: false,
      cancellationReason: null,
      requestedAt: now,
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
          lineTotal: 189000,
          product: products[0],
        },
      ],
      statusHistory: [
        {
          id: 'osh-1',
          fromStatus: null,
          toStatus: 'REQUEST_SUBMITTED',
          note: 'Order request submitted by retailer',
          createdAt: now,
        },
        {
          id: 'osh-2',
          fromStatus: 'REQUEST_SUBMITTED',
          toStatus: 'PENDING_ADMIN_APPROVAL',
          note: 'Queued for wholesaler review',
          createdAt: now,
        },
      ],
    },
  ];

  const notifications: MobileDemoState['notifications'] = [
    {
      id: 'notif-1',
      userId: 'user-admin-demo',
      title: 'New Retailer Registration',
      body: 'Kaveri Gold Palace awaits manual approval.',
      type: 'NEW_RETAILER_REGISTRATION',
      referenceType: 'RETAILER',
      referenceId: 'ret-2',
      isRead: false,
      createdAt: now,
    },
    {
      id: 'notif-2',
      userId: 'user-retailer-demo',
      title: 'Welcome to GoldLink Demo',
      body: 'Your account Sri Mahalakshmi Jewellers is approved for private wholesale catalogue access.',
      type: 'RETAILER_APPROVED',
      referenceType: 'RETAILER',
      referenceId: 'ret-1',
      isRead: false,
      createdAt: yesterday,
    },
  ];

  return { users, retailers: retailers as RetailerProfile[], categories, products, orders: orders as Order[], notifications };
}

async function readState(): Promise<MobileDemoState> {
  const raw = await AsyncStorage.getItem(STATE_KEY);
  if (!raw) {
    const init = createInitialMobileState();
    await AsyncStorage.setItem(STATE_KEY, JSON.stringify(init));
    return init;
  }
  return JSON.parse(raw) as MobileDemoState;
}

async function writeState(state: MobileDemoState): Promise<void> {
  await AsyncStorage.setItem(STATE_KEY, JSON.stringify(state));
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function getActiveAccount(state: MobileDemoState): Promise<MobileUserAccount> {
  const userId = await AsyncStorage.getItem(SESSION_KEY);
  if (!userId) throw new Error('Not signed in');
  const user = state.users.find((u) => u.id === userId);
  if (!user) throw new Error('Session not found');
  const retailer =
    (state.retailers as Array<RetailerProfile & { userId?: string }>).find(
      (r) => r.userId === user.id || r.email === user.email
    ) || null;
  return { ...user, retailer };
}

export const mobileLocalStore = {
  resetDemoData: async () => {
    const init = createInitialMobileState();
    await writeState(init);
    await AsyncStorage.removeItem(SESSION_KEY);
  },

  getPreferences: async (): Promise<{ defaultPurity: string }> => {
    const raw = await AsyncStorage.getItem(PREFS_KEY);
    return raw ? JSON.parse(raw) : { defaultPurity: '' };
  },

  updatePreferences: async (prefs: { defaultPurity: string }) => {
    await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  },

  login: async (email: string, password: string): Promise<MobileUserAccount> => {
    const state = await readState();
    const user = state.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    if (!user || user.password !== password) {
      throw new Error('Invalid email or password.');
    }
    await AsyncStorage.setItem(SESSION_KEY, user.id);
    return getActiveAccount(state);
  },

  logout: async () => {
    await AsyncStorage.removeItem(SESSION_KEY);
  },

  getCurrentAccount: async (): Promise<MobileUserAccount | null> => {
    const userId = await AsyncStorage.getItem(SESSION_KEY);
    if (!userId) return null;
    const state = await readState();
    try {
      return await getActiveAccount(state);
    } catch {
      return null;
    }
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
    shopPhotoUri?: string | null;
    shopPhotoName?: string;
    verificationFiles?: Array<{ uri: string; name: string }>;
  }): Promise<MobileUserAccount> => {
    const state = await readState();
    const email = input.email.trim().toLowerCase();
    if (state.users.some((u) => u.email.toLowerCase() === email)) {
      throw new Error('An account with this email already exists.');
    }

    let persistedShopPhoto: string | null = null;
    if (input.shopPhotoUri) {
      const saved = await saveLocalMediaFile(input.shopPhotoUri, input.shopPhotoName || 'shop.jpg');
      persistedShopPhoto = saved.uri;
    }

    const docs: RetailerProfile['verificationDocuments'] = [];
    for (const file of input.verificationFiles || []) {
      const saved = await saveLocalMediaFile(file.uri, file.name);
      docs.push({ name: saved.name, url: saved.uri });
    }

    const now = new Date().toISOString();
    const userId = uid('user-ret');
    const retailerId = uid('ret');

    state.users.push({
      id: userId,
      email,
      password: input.password,
      phoneNumber: input.mobileNumber.trim(),
      displayName: input.ownerName.trim(),
      roleType: 'RETAILER',
      isActive: true,
      isSuperAdmin: false,
      permissions: [],
    });

    (state.retailers as Array<RetailerProfile & { userId?: string }>).unshift({
      id: retailerId,
      userId,
      ownerName: input.ownerName.trim(),
      shopName: input.shopName.trim(),
      mobileNumber: input.mobileNumber.trim(),
      email,
      shopAddress: input.shopAddress.trim(),
      gstin: input.gstin?.trim() || null,
      businessRegistrationDetails: input.businessRegistrationDetails.trim(),
      shopPhotoUrl: persistedShopPhoto,
      verificationDocuments: docs,
      status: 'PENDING',
      canViewPrices: true,
      canPlaceOrders: true,
      rejectionReason: null,
      suspensionReason: null,
      createdAt: now,
    });

    for (const u of state.users.filter((u) => u.roleType !== 'RETAILER')) {
      state.notifications.unshift({
        id: uid('notif'),
        userId: u.id,
        title: 'New Retailer Registration',
        body: `${input.shopName.trim()} registered and awaits wholesaler verification.`,
        type: 'NEW_RETAILER_REGISTRATION',
        referenceType: 'RETAILER',
        referenceId: retailerId,
        isRead: false,
        createdAt: now,
      });
    }

    await writeState(state);
    await AsyncStorage.setItem(SESSION_KEY, userId);
    return getActiveAccount(state);
  },

  getCategories: async (): Promise<{ categories: Category[] }> => {
    const state = await readState();
    const acc = await getActiveAccount(state);
    if (acc.roleType === 'RETAILER' && acc.retailer?.status !== 'APPROVED') {
      throw new Error('Account awaiting wholesaler verification.');
    }
    return { categories: state.categories };
  },

  getProducts: async (params?: { categoryId?: string; purity?: string; search?: string }) => {
    const state = await readState();
    const acc = await getActiveAccount(state);
    if (acc.roleType === 'RETAILER' && acc.retailer?.status !== 'APPROVED') {
      throw new Error('Account awaiting wholesaler verification.');
    }

    let list = state.products;
    if (params?.categoryId) list = list.filter((p) => p.categoryId === params.categoryId);
    if (params?.purity) list = list.filter((p) => p.purity === params.purity);
    if (params?.search) {
      const q = params.search.toLowerCase();
      list = list.filter(
        (p) =>
          p.productCode.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
      );
    }

    const canViewPrices = acc.roleType !== 'RETAILER' || Boolean(acc.retailer?.canViewPrices);
    return {
      products: list.map((p) => ({
        ...p,
        price: canViewPrices ? p.price : null,
        makingCharges: canViewPrices ? p.makingCharges : null,
      })),
    };
  },

  getProductById: async (id: string) => {
    const state = await readState();
    const acc = await getActiveAccount(state);
    if (acc.roleType === 'RETAILER' && acc.retailer?.status !== 'APPROVED') {
      throw new Error('Approval required.');
    }
    const product = state.products.find((p) => p.id === id || p.productCode === id);
    if (!product) throw new Error('Product not found');
    const canViewPrices = acc.roleType !== 'RETAILER' || Boolean(acc.retailer?.canViewPrices);
    return {
      product: {
        ...product,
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
    makingCharges: number;
    price: number;
    availability: ProductAvailability;
    description: string;
    imageUris?: Array<{ uri: string; name: string }>;
  }) => {
    const state = await readState();
    const acc = await getActiveAccount(state);
    if (acc.roleType === 'RETAILER') throw new Error('Forbidden');

    const productId = uid('prod');
    const images: Product['images'] = [];
    for (let i = 0; i < (input.imageUris || []).length; i++) {
      const item = input.imageUris![i];
      const saved = await saveLocalMediaFile(item.uri, item.name);
      images.push({
        id: uid('pimg'),
        url: saved.uri,
        altText: input.name,
        isPrimary: i === 0,
      });
    }

    const product: Product = {
      id: productId,
      productCode: input.productCode.trim().toUpperCase(),
      name: input.name.trim(),
      categoryId: input.categoryId,
      category: state.categories.find((c) => c.id === input.categoryId),
      purity: input.purity,
      grossWeightGrams: input.grossWeightGrams,
      netWeightGrams: input.netWeightGrams,
      stoneWeightGrams: Math.max(0, input.grossWeightGrams - input.netWeightGrams),
      makingCharges: input.makingCharges,
      price: input.price,
      availability: input.availability,
      stockQuantity: 5,
      description: input.description.trim(),
      qrPayload: `GOLDLINK:PRODUCT:${input.productCode.trim().toUpperCase()}`,
      images,
    };

    state.products.unshift(product);
    await writeState(state);
    return { product };
  },

  deleteProduct: async (productId: string) => {
    const state = await readState();
    const prod = state.products.find((p) => p.id === productId);
    if (prod) {
      for (const img of prod.images) {
        await deleteLocalMediaFile(img.url);
      }
      state.products = state.products.filter((p) => p.id !== productId);
      await writeState(state);
    }
  },

  createOrder: async (input: {
    items: Array<{ productId: string; quantity: number; requestedWeightGrams?: number }>;
    specialInstructions?: string;
  }) => {
    const state = await readState();
    const acc = await getActiveAccount(state);
    if (acc.roleType !== 'RETAILER' || !acc.retailer || acc.retailer.status !== 'APPROVED') {
      throw new Error('Only approved retailers can submit orders.');
    }
    if (!acc.retailer.canPlaceOrders) {
      throw new Error('Ordering is currently disabled for your shop.');
    }

    let totalAmount = 0;
    const orderItems: Order['items'] = [];

    for (const reqItem of input.items) {
      const product = state.products.find((p) => p.id === reqItem.productId);
      if (!product) throw new Error('Product not found');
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
        lineTotal,
        product,
      });
    }

    const now = new Date().toISOString();
    const orderNumber = `ORD-${now.slice(0, 10).replace(/-/g, '')}-${String(state.orders.length + 1).padStart(4, '0')}`;

    const newOrder: Order & { retailerId?: string; retailerShopName?: string } = {
      id: uid('ord'),
      retailerId: acc.retailer.id,
      retailerShopName: acc.retailer.shopName,
      orderNumber,
      status: 'PENDING_ADMIN_APPROVAL',
      totalAmount,
      specialInstructions: input.specialInstructions ?? null,
      rejectionReason: null,
      cancellationRequested: false,
      cancellationReason: null,
      requestedAt: now,
      items: orderItems,
      statusHistory: [
        { id: uid('osh'), fromStatus: null, toStatus: 'REQUEST_SUBMITTED', note: 'Submitted by retailer', createdAt: now },
        { id: uid('osh'), fromStatus: 'REQUEST_SUBMITTED', toStatus: 'PENDING_ADMIN_APPROVAL', note: 'Awaiting wholesaler approval', createdAt: now },
      ],
    };

    state.orders.unshift(newOrder);

    for (const u of state.users.filter((u) => u.roleType !== 'RETAILER')) {
      state.notifications.unshift({
        id: uid('notif'),
        userId: u.id,
        title: 'New Order Request',
        body: `${acc.retailer.shopName} submitted order ${orderNumber}.`,
        type: 'NEW_ORDER_REQUEST',
        referenceType: 'ORDER',
        referenceId: newOrder.id,
        isRead: false,
        createdAt: now,
      });
    }

    await writeState(state);
    return { order: newOrder };
  },

  getOrders: async () => {
    const state = await readState();
    const acc = await getActiveAccount(state);
    if (acc.roleType === 'RETAILER') {
      return {
        orders: (state.orders as Array<Order & { retailerId?: string }>).filter(
          (o) => o.retailerId === acc.retailer?.id
        ),
      };
    }
    return { orders: state.orders };
  },

  getOrderById: async (orderId: string) => {
    const state = await readState();
    const acc = await getActiveAccount(state);
    const order = (state.orders as Array<Order & { retailerId?: string }>).find(
      (o) => o.id === orderId
    );
    if (!order) throw new Error('Order not found');
    if (acc.roleType === 'RETAILER' && order.retailerId !== acc.retailer?.id) {
      throw new Error('You can only view your own orders');
    }
    return { order };
  },

  requestCancellation: async (orderId: string, reason: string) => {
    const state = await readState();
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) throw new Error('Order not found');
    order.cancellationRequested = true;
    order.cancellationReason = reason;
    await writeState(state);
    return { order };
  },

  getRetailers: async () => {
    const state = await readState();
    return { retailers: state.retailers };
  },

  updateRetailerStatus: async (
    retailerId: string,
    status: 'APPROVED' | 'REJECTED' | 'SUSPENDED',
    reason?: string
  ) => {
    const state = await readState();
    const ret = (state.retailers as Array<RetailerProfile & { userId?: string }>).find(
      (r) => r.id === retailerId
    );
    if (!ret) throw new Error('Retailer not found');
    ret.status = status;
    if (status === 'REJECTED') ret.rejectionReason = reason || 'Rejected by wholesaler';
    if (status === 'SUSPENDED') ret.suspensionReason = reason || 'Suspended by wholesaler';
    if (status === 'APPROVED') {
      ret.rejectionReason = null;
      ret.suspensionReason = null;
    }
    const user = state.users.find((u) => u.id === ret.userId || u.email === ret.email);
    if (user) {
      user.isActive = status !== 'SUSPENDED';
      state.notifications.unshift({
        id: uid('notif'),
        userId: user.id,
        title: `Retailer Account ${status}`,
        body: `Your GoldLink shop status is now ${status}.`,
        type: 'RETAILER_STATUS',
        referenceType: 'RETAILER',
        referenceId: ret.id,
        isRead: false,
        createdAt: new Date().toISOString(),
      });
    }
    await writeState(state);
    return { retailer: ret };
  },

  updateOrderStatus: async (orderId: string, nextStatus: OrderStatus, note?: string) => {
    const state = await readState();
    const order = (state.orders as Array<Order & { retailerId?: string }>).find(
      (o) => o.id === orderId
    );
    if (!order) throw new Error('Order not found');
    const prev = order.status;
    order.status = nextStatus;
    const now = new Date().toISOString();
    order.statusHistory.push({
      id: uid('osh'),
      fromStatus: prev,
      toStatus: nextStatus,
      note: note || null,
      createdAt: now,
    });
    const ret = (state.retailers as Array<RetailerProfile & { userId?: string }>).find(
      (r) => r.id === order.retailerId
    );
    const user = ret ? state.users.find((u) => u.id === ret.userId || u.email === ret.email) : null;
    if (user) {
      state.notifications.unshift({
        id: uid('notif'),
        userId: user.id,
        title: `Order ${nextStatus.replace(/_/g, ' ')}`,
        body: `Order ${order.orderNumber} is now ${nextStatus.replace(/_/g, ' ')}.`,
        type: 'ORDER_STATUS',
        referenceType: 'ORDER',
        referenceId: order.id,
        isRead: false,
        createdAt: now,
      });
    }
    await writeState(state);
    return { order };
  },

  getNotifications: async () => {
    const state = await readState();
    const acc = await getActiveAccount(state);
    const mine = state.notifications.filter((n) => n.userId === acc.id);
    return { notifications: mine, unreadCount: mine.filter((n) => !n.isRead).length };
  },

  markNotificationRead: async (id: string) => {
    const state = await readState();
    const n = state.notifications.find((item) => item.id === id);
    if (n) {
      n.isRead = true;
      await writeState(state);
    }
  },

  markAllNotificationsRead: async () => {
    const state = await readState();
    const acc = await getActiveAccount(state);
    state.notifications.forEach((n) => {
      if (n.userId === acc.id) n.isRead = true;
    });
    await writeState(state);
  },
};

