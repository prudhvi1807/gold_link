import { localStore, LocalApiError } from './localStore';

export { LocalApiError as ApiError };

/**
 * Local in-browser API router backed by localStorage and IndexedDB.
 * Preserves the clean async contract across all pages without requiring
 * any backend server, PostgreSQL database, or Firebase service.
 */
export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const [pathname, queryStr] = path.split('?');
  const params = new URLSearchParams(queryStr || '');
  const body =
    options.body && !(options.body instanceof FormData) && typeof options.body === 'string'
      ? JSON.parse(options.body)
      : options.body;

  // Auth
  if (pathname === '/auth/me' && method === 'GET') {
    const user = await localStore.getCurrentUser();
    if (!user) throw new LocalApiError(401, 'UNAUTHORIZED', 'Not signed in');
    return { user } as T;
  }

  // Dashboard, Permissions, Staff, Audit, Reports, Settings
  if (pathname === '/admin/dashboard' && method === 'GET') {
    return (await localStore.getDashboard()) as T;
  }
  if (pathname === '/admin/permissions' && method === 'GET') {
    return (await localStore.getPermissions()) as T;
  }
  if (pathname === '/admin/staff' && method === 'GET') {
    return (await localStore.getStaffList()) as T;
  }
  if (pathname === '/admin/staff' && method === 'POST') {
    await localStore.createStaff(body);
    return { created: true } as T;
  }
  if (pathname.startsWith('/admin/staff/') && method === 'PATCH') {
    const id = pathname.split('/')[3];
    await localStore.updateStaff(id, body);
    return { updated: true } as T;
  }
  if (pathname === '/admin/audit-logs' && method === 'GET') {
    return (await localStore.getAuditLogs(params.get('entityType') || undefined)) as T;
  }
  if (pathname === '/admin/reports' && method === 'GET') {
    return (await localStore.getReports()) as T;
  }
  if (pathname === '/admin/settings' && method === 'GET') {
    return (await localStore.getSettings()) as T;
  }
  if (pathname === '/admin/settings' && method === 'PATCH') {
    return (await localStore.updateSettings(body)) as T;
  }

  // Retailers
  if (pathname === '/retailers' && method === 'GET') {
    return (await localStore.getRetailers({
      status: params.get('status') || undefined,
      search: params.get('search') || undefined,
    })) as T;
  }
  if (pathname.startsWith('/retailers/')) {
    const parts = pathname.split('/');
    const id = parts[2];
    const action = parts[3];
    if (!action && method === 'GET') return (await localStore.getRetailerDetail(id)) as T;
    if (action === 'approve' && method === 'PATCH') return (await localStore.approveRetailer(id, body?.notes)) as T;
    if (action === 'reject' && method === 'PATCH') return (await localStore.rejectRetailer(id, body.reason)) as T;
    if (action === 'suspend' && method === 'PATCH') return (await localStore.suspendRetailer(id, body.reason)) as T;
    if (action === 'reactivate' && method === 'PATCH') return (await localStore.reactivateRetailer(id)) as T;
    if (action === 'permissions' && method === 'PATCH') return (await localStore.updateRetailerPermissions(id, body)) as T;
  }

  // Products & Categories
  if (pathname === '/products/categories' && method === 'GET') {
    return (await localStore.getCategories()) as T;
  }
  if (pathname === '/products' && method === 'GET') {
    return (await localStore.getProducts({
      categoryId: params.get('categoryId') || undefined,
      purity: params.get('purity') || undefined,
      availability: params.get('availability') || undefined,
      search: params.get('search') || undefined,
    })) as T;
  }
  if (pathname === '/products' && method === 'POST') {
    return (await localStore.createProduct(body)) as T;
  }
  if (pathname.startsWith('/products/')) {
    const parts = pathname.split('/');
    const id = parts[2];
    const sub = parts[3];
    const imageId = parts[4];
    if (!sub && method === 'GET') return (await localStore.getProductById(id)) as T;
    if (!sub && method === 'PATCH') return (await localStore.updateProduct(id, body)) as T;
    if (!sub && method === 'DELETE') {
      await localStore.deleteProduct(id);
      return { deleted: true } as T;
    }
    if (sub === 'images' && !imageId && method === 'POST') {
      const formData = body as FormData;
      const files = formData.getAll('images').filter((f): f is File => f instanceof File);
      return (await localStore.addProductImages(id, files)) as T;
    }
    if (sub === 'images' && imageId && method === 'DELETE') {
      await localStore.deleteProductImage(id, imageId);
      return { deleted: true } as T;
    }
  }

  // Orders
  if (pathname === '/orders' && method === 'GET') {
    return (await localStore.getOrders({
      status: params.get('status') || undefined,
      search: params.get('search') || undefined,
    })) as T;
  }
  if (pathname === '/orders' && method === 'POST') {
    return (await localStore.createOrder(body)) as T;
  }
  if (pathname.startsWith('/orders/')) {
    const parts = pathname.split('/');
    const id = parts[2];
    const action = parts[3];
    if (!action && method === 'GET') return (await localStore.getOrderById(id)) as T;
    if (action === 'status' && method === 'PATCH') return (await localStore.updateOrderStatus(id, body)) as T;
    if (action === 'request-cancellation' && method === 'POST') {
      return (await localStore.requestOrderCancellation(id, body.reason)) as T;
    }
  }

  // Notifications
  if (pathname === '/notifications' && method === 'GET') {
    return (await localStore.getNotifications()) as T;
  }
  if (pathname === '/notifications/read-all' && method === 'PATCH') {
    await localStore.markAllNotificationsRead();
    return { success: true } as T;
  }
  if (pathname === '/notifications/send-pending-reminders' && method === 'POST') {
    return (await localStore.sendPendingReminders()) as T;
  }
  if (pathname.startsWith('/notifications/') && pathname.endsWith('/read') && method === 'PATCH') {
    const id = pathname.split('/')[2];
    await localStore.markNotificationRead(id);
    return { success: true } as T;
  }

  throw new LocalApiError(404, 'ROUTE_NOT_FOUND', `Unhandled local route: ${method} ${pathname}`);
}

export function formatCurrencyINR(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return 'Price Hidden';
  const num = typeof value === 'string' ? Number(value) : value;
  if (Number.isNaN(num)) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatPurity(purity: string): string {
  if (purity === 'K18') return '18K';
  if (purity === 'K22') return '22K';
  if (purity === 'K24') return '24K';
  return purity;
}
