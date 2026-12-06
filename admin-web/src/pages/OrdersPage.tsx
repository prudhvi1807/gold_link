import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ClipboardList, Search } from 'lucide-react';
import { apiRequest, formatCurrencyINR } from '../lib/api';
import { Order, OrderStatus } from '../types';
import { OrderStatusBadge } from '../components/StatusBadge';

const STATUS_TABS: Array<{ label: string; value: string }> = [
  { label: 'All Orders', value: '' },
  { label: 'Pending Approval', value: 'PENDING_ADMIN_APPROVAL' },
  { label: 'Accepted', value: 'ACCEPTED' },
  { label: 'Processing', value: 'PROCESSING_MANUFACTURING' },
  { label: 'Ready', value: 'READY_FOR_DISPATCH' },
  { label: 'Dispatched', value: 'DISPATCHED' },
  { label: 'Delivered', value: 'DELIVERED' },
  { label: 'Rejected / Cancelled', value: 'REJECTED_CANCELLED' },
];

export const OrdersPage: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set('status', statusFilter);
      if (search.trim()) params.set('search', search.trim());
      const res = await apiRequest<{ orders: Order[] }>(`/orders?${params.toString()}`);
      setOrders(res.orders);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, [statusFilter]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadOrders();
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-[#C9A449]">Wholesale Fulfilment</p>
        <h1 className="font-display text-3xl font-semibold text-[#FAF7F0] mt-1">
          Order Management
        </h1>
      </div>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.value || 'ALL'}
              onClick={() => setStatusFilter(tab.value)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                statusFilter === tab.value
                  ? 'bg-[#D4AF37] text-[#0B0B0D] font-semibold'
                  : 'border border-[#27241C] bg-[#141418] text-[#B8B1A4] hover:border-[#D4AF37]/40'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearch} className="relative w-full lg:w-72">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8D8577]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Order ID, shop, or product ID..."
            className="w-full rounded-xl border border-[#27241C] bg-[#141418] py-2 pl-9 pr-4 text-xs text-[#FAF7F0] placeholder-[#6B6559] focus:border-[#D4AF37] focus:outline-none"
          />
        </form>
      </div>

      {loading ? (
        <div className="h-64 rounded-2xl bg-[#131317] border border-[#26231B] animate-pulse" />
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#2B271E] bg-[#121216] p-12 text-center">
          <ClipboardList className="mx-auto h-10 w-10 text-[#6F685B]" />
          <p className="mt-3 text-sm text-[#B8B1A4]">No orders found for the selected filter.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#26231B] bg-[#131317]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#25221A] text-[#8D8577] uppercase tracking-wider">
                <th className="px-5 py-3.5">Order ID</th>
                <th className="px-5 py-3.5">Retailer Shop</th>
                <th className="px-5 py-3.5">Requested Products</th>
                <th className="px-5 py-3.5">Total</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Requested</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E1C17]">
              {orders.map((order) => (
                <tr key={order.id} className="hover:bg-[#18181E]">
                  <td className="px-5 py-4 font-mono font-semibold text-[#E8D28E]">
                    <div>{order.orderNumber}</div>
                    {order.cancellationRequested && (
                      <span className="mt-1 inline-flex items-center gap-1 rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] text-rose-300">
                        <AlertTriangle className="h-3 w-3" />
                        Cancel Requested
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <p className="font-medium text-[#FAF7F0]">{order.retailer?.shopName}</p>
                    <p className="text-[11px] text-[#8D8577]">{order.retailer?.ownerName}</p>
                  </td>
                  <td className="px-5 py-4 text-[#B8B1A4]">
                    {order.items.map((item) => (
                      <div key={item.id}>
                        <span className="font-mono text-[#D4AF37]">{item.productCodeSnapshot}</span> —{' '}
                        {item.productNameSnapshot} × {item.quantity}
                      </div>
                    ))}
                  </td>
                  <td className="px-5 py-4 font-semibold text-[#FAF7F0]">
                    {formatCurrencyINR(order.totalAmount)}
                  </td>
                  <td className="px-5 py-4">
                    <OrderStatusBadge status={order.status as OrderStatus} />
                  </td>
                  <td className="px-5 py-4 text-[#9E9689]">
                    {new Date(order.requestedAt).toLocaleDateString()}
                  </td>
                  <td className="px-5 py-4 text-right">
                    <Link
                      to={`/orders/${order.id}`}
                      className="rounded-lg border border-[#322D21] px-3 py-1.5 text-xs font-medium text-[#E8D28E] hover:border-[#D4AF37]"
                    >
                      Manage
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

