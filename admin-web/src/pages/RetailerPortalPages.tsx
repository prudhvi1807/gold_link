import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle,
  Clock,
  RefreshCw,
  Search,
  ShoppingBag,
  Store,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest, formatCurrencyINR, formatPurity } from '../lib/api';
import { Category, GoldPurity, Order, Product } from '../types';
import { AvailabilityBadge, OrderStatusBadge, RetailerStatusBadge } from '../components/StatusBadge';
import { MediaImage } from '../components/MediaImage';

export const RetailerHomeOrGatePage: React.FC = () => {
  const { user, refreshProfile } = useAuth();
  const retailer = user?.retailer;

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedPurity, setSelectedPurity] = useState<GoldPurity | ''>('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);

  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [qty, setQty] = useState('1');
  const [reqWeight, setReqWeight] = useState('');
  const [instructions, setInstructions] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [orderBanner, setOrderBanner] = useState<string | null>(null);

  const isApproved = retailer?.status === 'APPROVED';

  const loadCatalogue = async () => {
    if (!isApproved) return;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedCategory) params.set('categoryId', selectedCategory);
      if (selectedPurity) params.set('purity', selectedPurity);
      if (search.trim()) params.set('search', search.trim());

      const [prodRes, catRes] = await Promise.all([
        apiRequest<{ products: Product[] }>(`/products?${params.toString()}`),
        apiRequest<{ categories: Category[] }>('/products/categories'),
      ]);
      setProducts(prodRes.products);
      setCategories(catRes.categories);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCatalogue();
  }, [isApproved, selectedCategory, selectedPurity]);

  if (!retailer) {
    return (
      <div className="rounded-2xl border border-[#29251C] bg-[#131317] p-8 text-center">
        <p className="text-sm text-[#B8B1A4]">No retailer profile associated with this account.</p>
      </div>
    );
  }

  // Strictly block PENDING, REJECTED, and SUSPENDED retailers from catalogue
  if (retailer.status !== 'APPROVED') {
    const isRejected = retailer.status === 'REJECTED';
    const isSuspended = retailer.status === 'SUSPENDED';

    return (
      <div className="mx-auto max-w-xl py-8">
        <div className="rounded-2xl border border-[#2C281E] bg-[#131317] p-8 text-center space-y-5">
          <div className="flex justify-center">
            <RetailerStatusBadge status={retailer.status} />
          </div>
          <h1 className="font-display text-3xl font-semibold text-[#FAF7F0]">
            {retailer.shopName}
          </h1>
          <div className="rounded-xl border border-[#26231B] bg-[#18181D] p-5 text-sm text-[#E8E2D6] leading-relaxed">
            {isRejected ? (
              <>
                <p className="font-semibold text-rose-300 mb-1">Registration Not Approved</p>
                <p>
                  Reason: {retailer.rejectionReason || 'Contact the wholesaler for verification details.'}
                </p>
              </>
            ) : isSuspended ? (
              <>
                <p className="font-semibold text-rose-300 mb-1">Account Suspended</p>
                <p>
                  Reason: {retailer.suspensionReason || 'Your wholesale access has been suspended.'}
                </p>
              </>
            ) : (
              <p>
                Your account is awaiting wholesaler verification. You will receive a notification
                once your account is approved.
              </p>
            )}
          </div>
          <p className="text-xs text-[#8D8577]">
            Catalogue access remains locked until the wholesaler approves your shop account.
          </p>
          <button
            onClick={() => refreshProfile()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2.5 text-xs font-semibold text-[#0B0B0D] hover:bg-[#E5C65C] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Approval Status
          </button>
        </div>
      </div>
    );
  }

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProduct) return;
    setSubmitting(true);
    try {
      const res = await apiRequest<{ order: Order }>('/orders', {
        method: 'POST',
        body: JSON.stringify({
          items: [
            {
              productId: activeProduct.id,
              quantity: Number(qty),
              ...(reqWeight.trim() ? { requestedWeightGrams: Number(reqWeight) } : {}),
            },
          ],
          specialInstructions: instructions.trim() || undefined,
        }),
      });
      setOrderBanner(`Order ${res.order.orderNumber} submitted for wholesaler approval.`);
      setActiveProduct(null);
      setQty('1');
      setReqWeight('');
      setInstructions('');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Order failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#C9A449]">
            Verified Partner • {retailer.shopName}
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#FAF7F0] mt-1">
            Private Gold Jewellery Catalogue
          </h1>
        </div>
      </div>

      {orderBanner && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-xs text-emerald-200">
          <span>{orderBanner}</span>
          <button onClick={() => setOrderBanner(null)} className="cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2.5">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="rounded-xl border border-[#27241C] bg-[#141418] px-3.5 py-2 text-xs text-[#FAF7F0]"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={selectedPurity}
            onChange={(e) => setSelectedPurity(e.target.value as GoldPurity | '')}
            className="rounded-xl border border-[#27241C] bg-[#141418] px-3.5 py-2 text-xs text-[#FAF7F0]"
          >
            <option value="">All Purities</option>
            <option value="K24">24K Gold</option>
            <option value="K22">22K Gold</option>
            <option value="K18">18K Gold</option>
          </select>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadCatalogue();
          }}
          className="relative w-full md:w-80"
        >
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8D8577]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Product ID or name..."
            className="w-full rounded-xl border border-[#27241C] bg-[#141418] py-2.5 pl-9 pr-4 text-xs text-[#FAF7F0]"
          />
        </form>
      </div>

      {loading ? (
        <div className="h-64 rounded-2xl bg-[#131317] border border-[#26231B] animate-pulse" />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => (
            <div
              key={product.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-[#26231B] bg-[#131317] hover:border-[#D4AF37]/40 transition"
            >
              <div className="relative h-52 bg-[#19181D]">
                <MediaImage
                  src={product.images[0]?.url}
                  alt={product.name}
                  className="h-full w-full object-cover"
                />
                <span className="absolute left-3 top-3 rounded-md bg-black/75 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#E8D28E] border border-[#D4AF37]/30">
                  {product.productCode}
                </span>
                <div className="absolute right-3 top-3">
                  <AvailabilityBadge availability={product.availability} />
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <div className="flex items-center justify-between text-[11px] text-[#C9A449]">
                    <span>{product.category?.name}</span>
                    <span className="font-semibold">{formatPurity(product.purity)}</span>
                  </div>
                  <h2 className="mt-1 font-display text-xl font-semibold text-[#FAF7F0]">
                    {product.name}
                  </h2>
                  <p className="mt-2 text-xs text-[#9E9689] line-clamp-2">{product.description}</p>
                  <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-[#18181E] p-2.5 text-[11px] border border-[#232018]">
                    <div>
                      <p className="text-[#8D8577]">Gross</p>
                      <p className="font-semibold text-[#FAF7F0]">{product.grossWeightGrams}g</p>
                    </div>
                    <div>
                      <p className="text-[#8D8577]">Net Gold</p>
                      <p className="font-semibold text-[#FAF7F0]">{product.netWeightGrams}g</p>
                    </div>
                    <div>
                      <p className="text-[#8D8577]">Making</p>
                      <p className="font-semibold text-[#FAF7F0]">
                        {formatCurrencyINR(product.makingCharges)}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#221F18] pt-4">
                  <div>
                    <p className="text-[11px] text-[#8D8577]">Wholesale Price</p>
                    <p className="font-display text-2xl font-semibold text-[#D4AF37]">
                      {formatCurrencyINR(product.price)}
                    </p>
                  </div>
                  <button
                    disabled={!retailer.canPlaceOrders || product.availability === 'OUT_OF_STOCK'}
                    onClick={() => setActiveProduct(product)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-2 text-xs font-semibold text-[#0B0B0D] hover:bg-[#E5C65C] disabled:opacity-40 cursor-pointer"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    Request Order
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Submit Order Request Modal */}
      {activeProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={handleSubmitOrder}
            className="w-full max-w-md rounded-2xl border border-[#2D291F] bg-[#141418] p-6 space-y-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="font-mono text-xs text-[#D4AF37]">{activeProduct.productCode}</p>
                <h3 className="font-display text-2xl font-semibold text-[#FAF7F0]">
                  {activeProduct.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveProduct(null)}
                className="text-[#8D8577] hover:text-[#FAF7F0] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {activeProduct.images.length > 0 && (
              <div className="flex gap-2 overflow-x-auto">
                {activeProduct.images.map((img) => (
                  <MediaImage
                    key={img.id}
                    src={img.url}
                    alt={activeProduct.name}
                    className="h-20 w-20 rounded-lg object-cover border border-[#2C281E] shrink-0"
                  />
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-[#B8B1A4]">Quantity *</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  className="w-full rounded-xl border border-[#2C281E] bg-[#1A1A20] px-3 py-2 text-sm text-[#FAF7F0]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[#B8B1A4]">Requested Weight (g)</label>
                <input
                  type="number"
                  step="0.01"
                  value={reqWeight}
                  onChange={(e) => setReqWeight(e.target.value)}
                  placeholder={`${activeProduct.netWeightGrams}g`}
                  className="w-full rounded-xl border border-[#2C281E] bg-[#1A1A20] px-3 py-2 text-sm text-[#FAF7F0]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#B8B1A4]">Special Instructions</label>
              <textarea
                rows={3}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Ring size, hallmarking notes, delivery timeline..."
                className="w-full rounded-xl border border-[#2C281E] bg-[#1A1A20] p-3 text-xs text-[#FAF7F0]"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setActiveProduct(null)}
                className="rounded-lg border border-[#2E2A20] px-4 py-2 text-xs text-[#B8B1A4]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-[#D4AF37] px-5 py-2 text-xs font-semibold text-[#0B0B0D] hover:bg-[#E5C65C] cursor-pointer"
              >
                {submitting ? 'Submitting...' : 'Submit Order Request'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export const RetailerOrdersPage: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ orders: Order[] }>('/orders');
      setOrders(res.orders);
      if (selectedOrder) {
        const refreshed = res.orders.find((o) => o.id === selectedOrder.id) || null;
        setSelectedOrder(refreshed);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const handleRequestCancel = async (order: Order) => {
    const reason = window.prompt('Enter reason for cancellation request:');
    if (!reason || reason.trim().length < 3) return;
    await apiRequest(`/orders/${order.id}/request-cancellation`, {
      method: 'POST',
      body: JSON.stringify({ reason: reason.trim() }),
    });
    await loadOrders();
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-[#C9A449]">Order History & Tracking</p>
        <h1 className="font-display text-3xl font-semibold text-[#FAF7F0] mt-1">My Shop Orders</h1>
      </div>

      {loading ? (
        <div className="h-52 rounded-2xl bg-[#131317] border border-[#26231B] animate-pulse" />
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#2C281E] bg-[#121216] p-12 text-center text-sm text-[#8D8577]">
          No wholesale orders submitted yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="space-y-3">
            {orders.map((order) => (
              <div
                key={order.id}
                onClick={() => setSelectedOrder(order)}
                className={`rounded-2xl border p-5 cursor-pointer transition ${
                  selectedOrder?.id === order.id
                    ? 'border-[#D4AF37] bg-[#1B1811]'
                    : 'border-[#26231B] bg-[#131317] hover:border-[#D4AF37]/40'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-[#E8D28E]">
                    {order.orderNumber}
                  </span>
                  <OrderStatusBadge status={order.status} />
                </div>
                <p className="mt-2 text-xs text-[#FAF7F0]">
                  {order.items
                    .map((i) => `${i.productCodeSnapshot} — ${i.productNameSnapshot} (×${i.quantity})`)
                    .join(', ')}
                </p>
                <div className="mt-3 flex items-center justify-between text-xs">
                  <span className="text-[#8D8577]">
                    {new Date(order.requestedAt).toLocaleDateString()}
                  </span>
                  <span className="font-semibold text-[#D4AF37]">
                    {formatCurrencyINR(order.totalAmount)}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-[#26231B] bg-[#131317] p-6">
            {!selectedOrder ? (
              <p className="text-xs text-[#8D8577] py-12 text-center">
                Select an order to view its live status transition timeline.
              </p>
            ) : (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-mono text-xs text-[#D4AF37]">{selectedOrder.orderNumber}</p>
                    <h2 className="font-display text-2xl font-semibold text-[#FAF7F0]">
                      Order Tracking
                    </h2>
                  </div>
                  <OrderStatusBadge status={selectedOrder.status} />
                </div>

                {selectedOrder.cancellationRequested && (
                  <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
                    <span>Cancellation requested: {selectedOrder.cancellationReason}</span>
                  </div>
                )}

                <div className="space-y-4">
                  {selectedOrder.statusHistory.map((h) => (
                    <div key={h.id} className="flex gap-3">
                      <div className="mt-0.5 shrink-0">
                        {h.toStatus === 'DELIVERED' ? (
                          <CheckCircle className="h-4 w-4 text-emerald-400" />
                        ) : h.toStatus === 'REJECTED_CANCELLED' ? (
                          <XCircle className="h-4 w-4 text-rose-400" />
                        ) : (
                          <Clock className="h-4 w-4 text-[#D4AF37]" />
                        )}
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-[#FAF7F0]">
                          {h.toStatus.replace(/_/g, ' ')}
                        </p>
                        {h.note && <p className="text-xs text-[#B8B1A4]">{h.note}</p>}
                        <p className="text-[11px] text-[#7D7669]">
                          {new Date(h.createdAt).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {!selectedOrder.cancellationRequested &&
                  !['DISPATCHED', 'DELIVERED', 'REJECTED_CANCELLED'].includes(selectedOrder.status) && (
                    <button
                      onClick={() => handleRequestCancel(selectedOrder)}
                      className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                    >
                      Request Cancellation
                    </button>
                  )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const RetailerProfilePage: React.FC = () => {
  const { user } = useAuth();
  const r = user?.retailer;
  if (!r) return null;

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-[#C9A449]">Partner Account</p>
        <h1 className="font-display text-3xl font-semibold text-[#FAF7F0] mt-1">
          Shop Profile & Verification
        </h1>
      </div>

      <div className="rounded-2xl border border-[#26231B] bg-[#131317] p-6 space-y-4">
        <div className="flex items-center gap-4">
          {r.shopPhotoUrl ? (
            <MediaImage
              src={r.shopPhotoUrl}
              alt={r.shopName}
              className="h-20 w-20 rounded-xl object-cover border border-[#302B20]"
            />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-xl border border-[#302B20] bg-[#1B1A1E]">
              <Store className="h-7 w-7 text-[#D4AF37]" />
            </div>
          )}
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#FAF7F0]">{r.shopName}</h2>
            <p className="text-sm text-[#D4AF37]">Owner: {r.ownerName}</p>
            <div className="mt-1">
              <RetailerStatusBadge status={r.status} />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-[#24211A] pt-4 text-xs sm:grid-cols-2">
          <div>
            <p className="text-[#8D8577]">Mobile</p>
            <p className="text-[#FAF7F0]">{r.mobileNumber}</p>
          </div>
          <div>
            <p className="text-[#8D8577]">Email</p>
            <p className="text-[#FAF7F0]">{r.email}</p>
          </div>
          <div>
            <p className="text-[#8D8577]">GSTIN</p>
            <p className="font-mono text-[#E8D28E]">{r.gstin || '—'}</p>
          </div>
          <div>
            <p className="text-[#8D8577]">Permissions</p>
            <p className="text-[#FAF7F0]">
              Prices: {r.canViewPrices ? 'Visible' : 'Hidden'} • Ordering:{' '}
              {r.canPlaceOrders ? 'Enabled' : 'Disabled'}
            </p>
          </div>
          <div className="sm:col-span-2">
            <p className="text-[#8D8577]">Address</p>
            <p className="text-[#FAF7F0]">{r.shopAddress}</p>
          </div>
          <div className="sm:col-span-2">
            <p className="text-[#8D8577]">Business Registration</p>
            <p className="text-[#FAF7F0]">{r.businessRegistrationDetails}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

