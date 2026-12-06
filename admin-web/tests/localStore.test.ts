import { beforeEach, describe, expect, it } from 'vitest';
import { localStore, LocalApiError } from '../src/lib/localStore';

describe('GoldLink Local Demo Mode - Demo Accounts & Workflows', () => {
  beforeEach(async () => {
    await localStore.resetDemoData();
  });

  it('authenticates all three predefined demo accounts without external services', async () => {
    const admin = await localStore.login('admin@goldlink.demo', 'Admin123');
    expect(admin.roleType).toBe('SUPER_ADMIN');
    expect(admin.isSuperAdmin).toBe(true);

    const staff = await localStore.login('staff@goldlink.demo', 'Staff123');
    expect(staff.roleType).toBe('STAFF');
    expect(staff.isSuperAdmin).toBe(false);

    const retailer = await localStore.login('retailer@goldlink.demo', 'Retailer123');
    expect(retailer.roleType).toBe('RETAILER');
    expect(retailer.retailer?.status).toBe('APPROVED');

    await expect(localStore.login('admin@goldlink.demo', 'WrongPassword')).rejects.toThrow(
      LocalApiError
    );
  });

  it('blocks newly registered pending retailer from catalogue until admin approves, then unlocks immediately', async () => {
    const reg = await localStore.registerRetailer({
      ownerName: 'Meera Kapoor',
      shopName: 'Kapoor Heritage Jewels',
      mobileNumber: '+91 98111 22334',
      email: 'meera@kapoorjewels.demo',
      password: 'Password123',
      shopAddress: '12 Karol Bagh, New Delhi',
      gstin: '07AAACK1234F1Z2',
      businessRegistrationDetails: 'DL-REG-9021',
    });

    expect(reg.retailer.status).toBe('PENDING');
    expect(reg.message).toContain('awaiting wholesaler verification');

    // Pending retailer CANNOT view products or categories
    await expect(localStore.getProducts()).rejects.toThrow(LocalApiError);
    await expect(localStore.getCategories()).rejects.toThrow(LocalApiError);

    // Admin signs in and approves the retailer
    await localStore.login('admin@goldlink.demo', 'Admin123');
    await localStore.approveRetailer(reg.retailer.id, 'Verified locally');

    // Retailer signs back in and immediately gains catalogue access + approval notification
    const retAfter = await localStore.login('meera@kapoorjewels.demo', 'Password123');
    expect(retAfter.retailer?.status).toBe('APPROVED');

    const { products } = await localStore.getProducts();
    expect(products.length).toBeGreaterThanOrEqual(4);

    const { notifications } = await localStore.getNotifications();
    expect(notifications.some((n) => n.title.includes('Approved'))).toBe(true);
  });

  it('reflects retailer orders immediately in admin dashboard and reflects admin status updates back to retailer', async () => {
    // Retailer adds/submits order
    await localStore.login('retailer@goldlink.demo', 'Retailer123');
    const { products } = await localStore.getProducts();
    const { order } = await localStore.createOrder({
      items: [{ productId: products[0].id, quantity: 2 }],
      specialInstructions: 'Ring sizes 14 and 16',
    });

    expect(order.status).toBe('PENDING_ADMIN_APPROVAL');

    // Admin sees new order immediately
    await localStore.login('admin@goldlink.demo', 'Admin123');
    const adminOrders = await localStore.getOrders();
    expect(adminOrders.orders.some((o) => o.id === order.id)).toBe(true);

    // Admin accepts and moves to processing
    await localStore.updateOrderStatus(order.id, { status: 'ACCEPTED', note: 'Confirmed in stock' });
    await localStore.updateOrderStatus(order.id, {
      status: 'PROCESSING_MANUFACTURING',
      note: 'Sizing in progress',
    });

    // Retailer immediately sees updated status and status timeline
    await localStore.login('retailer@goldlink.demo', 'Retailer123');
    const { order: updatedForRetailer } = await localStore.getOrderById(order.id);
    expect(updatedForRetailer.status).toBe('PROCESSING_MANUFACTURING');
    expect(updatedForRetailer.statusHistory.length).toBe(4);
  });

  it('supports product CRUD, staff permissions, and retailer suspension', async () => {
    await localStore.login('admin@goldlink.demo', 'Admin123');

    const { product } = await localStore.createProduct({
      productCode: 'GL-CHN-999',
      name: '22K Italian Rope Chain',
      categoryId: 'cat-2',
      purity: 'K22',
      grossWeightGrams: 24.5,
      netWeightGrams: 24.5,
      stoneWeightGrams: 0,
      makingCharges: 14000,
      price: 205000,
      availability: 'IN_STOCK',
      stockQuantity: 4,
      description: 'Solid 22K gold rope chain',
    });
    expect(product.productCode).toBe('GL-CHN-999');

    await localStore.updateProduct(product.id, { price: 210000 });
    const fetched = await localStore.getProductById(product.id);
    expect(fetched.product.price).toBe(210000);

    // Staff lacks manage_staff permission
    await localStore.login('staff@goldlink.demo', 'Staff123');
    await expect(localStore.getStaffList()).rejects.toThrow(LocalApiError);

    // Admin suspends retailer -> retailer immediately loses catalogue access
    await localStore.login('admin@goldlink.demo', 'Admin123');
    await localStore.suspendRetailer('ret-1', 'Account paused in demo');

    await localStore.login('retailer@goldlink.demo', 'Retailer123');
    await expect(localStore.getProducts()).rejects.toThrow(LocalApiError);
  });
});
