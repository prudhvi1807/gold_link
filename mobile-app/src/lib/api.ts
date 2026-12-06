import { mobileLocalStore } from './localStore';
import { OrderStatus } from '../types';

export class MobileApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function mobileApiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const [pathname, queryStr] = path.split('?');
  const params = new URLSearchParams(queryStr || '');
  const body =
    options.body && typeof options.body === 'string' ? JSON.parse(options.body) : undefined;

  if (pathname === '/products/categories' && method === 'GET') {
    return (await mobileLocalStore.getCategories()) as T;
  }
  if (pathname === '/products' && method === 'GET') {
    return (await mobileLocalStore.getProducts({
      categoryId: params.get('categoryId') || undefined,
      purity: params.get('purity') || undefined,
      search: params.get('search') || undefined,
    })) as T;
  }
  if (pathname.startsWith('/products/') && method === 'GET') {
    return (await mobileLocalStore.getProductById(pathname.split('/')[2])) as T;
  }
  if (pathname === '/orders' && method === 'GET') {
    return (await mobileLocalStore.getOrders()) as T;
  }
  if (pathname === '/orders' && method === 'POST') {
    return (await mobileLocalStore.createOrder(body)) as T;
  }
  if (pathname.startsWith('/orders/') && pathname.endsWith('/request-cancellation') && method === 'POST') {
    return (await mobileLocalStore.requestCancellation(pathname.split('/')[2], body.reason)) as T;
  }
  if (pathname.startsWith('/orders/') && pathname.endsWith('/status') && method === 'PATCH') {
    return (await mobileLocalStore.updateOrderStatus(
      pathname.split('/')[2],
      body.status as OrderStatus,
      body.note
    )) as T;
  }
  if (pathname.startsWith('/orders/') && method === 'GET') {
    return (await mobileLocalStore.getOrderById(pathname.split('/')[2])) as T;
  }
  if (pathname === '/notifications' && method === 'GET') {
    return (await mobileLocalStore.getNotifications()) as T;
  }
  if (pathname === '/notifications/read-all' && method === 'PATCH') {
    await mobileLocalStore.markAllNotificationsRead();
    return { success: true } as T;
  }
  if (pathname.startsWith('/notifications/') && pathname.endsWith('/read') && method === 'PATCH') {
    await mobileLocalStore.markNotificationRead(pathname.split('/')[2]);
    return { success: true } as T;
  }

  throw new MobileApiError(404, 'NOT_FOUND', `Unhandled mobile local route: ${method} ${pathname}`);
}

export function formatINR(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return 'Price Hidden';
  const num = typeof value === 'string' ? Number(value) : value;
  if (Number.isNaN(num)) return '—';
  return `₹${num.toLocaleString('en-IN')}`;
}

export function formatPurityLabel(purity: string): string {
  if (purity === 'K18') return '18K';
  if (purity === 'K22') return '22K';
  if (purity === 'K24') return '24K';
  return purity;
}
