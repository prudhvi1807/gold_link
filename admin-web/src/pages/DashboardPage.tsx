import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Gem,
  PackageCheck,
  ShoppingBag,
  Store,
  Truck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { apiRequest, formatCurrencyINR } from '../lib/api';
import { Order, Retailer } from '../types';
import { OrderStatusBadge, RetailerStatusBadge } from '../components/StatusBadge';

interface DashboardData {
  kpis: {
    totalRegisteredRetailers: number;
    pendingRetailers: number;
    approvedRetailers: number;
    rejectedRetailers: number;
    suspendedRetailers: number;
    totalProducts: number;
    newProductRequests: number;
    pendingOrders: number;
    processingOrders: number;
    dispatchedOrders: number;
    deliveredOrders: number;
    rejectedOrders: number;
  };
  recentOrders: Order[];
  recentRetailerRequests: Retailer[];
  categoryBreakdown: Array<{ id: string; name: string; productCount: number }>;
}

export const DashboardPage: React.FC = () => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<DashboardData>('/admin/dashboard')
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load dashboard'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-64 rounded bg-[#18181E]" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 10 }).map((_, idx) => (
            <div key={idx} className="h-28 rounded-xl bg-[#141418] border border-[#24211A]" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-6 text-sm text-rose-200">
        {error || 'Unable to load dashboard metrics'}
      </div>
    );
  }

  const { kpis } = data;

  const retailerCards = [
    { label: 'Total Retailers', value: kpis.totalRegisteredRetailers, icon: Store, accent: 'text-[#E8D28E]' },
    { label: 'Pending Approvals', value: kpis.pendingRetailers, icon: Clock, accent: 'text-amber-300' },
    { label: 'Approved Retailers', value: kpis.approvedRetailers, icon: UserCheck, accent: 'text-emerald-300' },
    { label: 'Rejected Retailers', value: kpis.rejectedRetailers, icon: XCircle, accent: 'text-rose-300' },
    { label: 'Jewellery Products', value: kpis.totalProducts, icon: Gem, accent: 'text-[#D4AF37]' },
  ];

  const orderCards = [
    { label: 'New Requests', value: kpis.newProductRequests, icon: ShoppingBag, accent: 'text-sky-300' },
    { label: 'Pending Orders', value: kpis.pendingOrders, icon: Clock, accent: 'text-amber-300' },
    { label: 'Processing / Mfg', value: kpis.processingOrders, icon: PackageCheck, accent: 'text-indigo-300' },
    { label: 'Dispatched Orders', value: kpis.dispatchedOrders, icon: Truck, accent: 'text-cyan-300' },
    { label: 'Delivered Orders', value: kpis.deliveredOrders, icon: CheckCircle2, accent: 'text-emerald-300' },
  ];

  const maxCategoryCount = Math.max(...data.categoryBreakdown.map((c) => c.productCount), 1);

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#C9A449]">Executive Overview</p>
          <h1 className="font-display text-3xl font-semibold text-[#FAF7F0] mt-1">
            Wholesale Operations Dashboard
          </h1>
        </div>
        <div className="flex gap-3">
          <Link
            to="/retailers/requests"
            className="rounded-lg border border-[#D4AF37]/40 bg-[#1B1811] px-4 py-2 text-xs font-semibold text-[#E8D28E] hover:bg-[#D4AF37] hover:text-[#0B0B0D] transition"
          >
            Review Pending Retailers ({kpis.pendingRetailers})
          </Link>
          <Link
            to="/products/new"
            className="rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0B0B0D] hover:bg-[#E5C65C] transition"
          >
            + Add Product
          </Link>
        </div>
      </div>

      {/* KPI Row 1: Retailers & Catalogue */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {retailerCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-xl border border-[#26231B] bg-[#131317] p-5 transition hover:border-[#D4AF37]/40"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#9E9689]">{card.label}</span>
                <Icon className={`h-4 w-4 ${card.accent}`} />
              </div>
              <p className="mt-3 font-display text-3xl font-semibold text-[#FAF7F0]">{card.value}</p>
            </div>
          );
        })}
      </div>

      {/* KPI Row 2: Order Pipeline */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {orderCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-xl border border-[#26231B] bg-[#131317] p-5 transition hover:border-[#D4AF37]/40"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#9E9689]">{card.label}</span>
                <Icon className={`h-4 w-4 ${card.accent}`} />
              </div>
              <p className="mt-3 font-display text-3xl font-semibold text-[#FAF7F0]">{card.value}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Category Distribution Chart */}
        <div className="rounded-xl border border-[#26231B] bg-[#131317] p-6">
          <h2 className="font-display text-xl font-semibold text-[#FAF7F0]">
            Catalogue by Category
          </h2>
          <p className="text-xs text-[#9E9689] mt-0.5">Active products across the 9 collections</p>

          <div className="mt-5 space-y-3.5">
            {data.categoryBreakdown.map((cat) => (
              <div key={cat.id}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-[#E6DFD1]">{cat.name}</span>
                  <span className="font-semibold text-[#D4AF37]">{cat.productCount}</span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#1E1E24] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#D4AF37]"
                    style={{ width: `${Math.max(4, (cat.productCount / maxCategoryCount) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Order Requests */}
        <div className="lg:col-span-2 rounded-xl border border-[#26231B] bg-[#131317] p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#FAF7F0]">
                Recent Order Requests
              </h2>
              <p className="text-xs text-[#9E9689]">Latest wholesale requests from verified shops</p>
            </div>
            <Link to="/orders" className="text-xs font-medium text-[#D4AF37] hover:underline">
              View All Orders →
            </Link>
          </div>

          {data.recentOrders.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#2C281E] py-10 text-center text-xs text-[#8D8577]">
              No jewellery order requests submitted yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#25221A] text-[#8D8577] uppercase tracking-wider">
                    <th className="py-2.5 pr-4">Order ID</th>
                    <th className="py-2.5 pr-4">Retailer Shop</th>
                    <th className="py-2.5 pr-4">Amount</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E1C17]">
                  {data.recentOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-[#191920]">
                      <td className="py-3 pr-4 font-mono font-medium text-[#E8D28E]">
                        <Link to={`/orders/${order.id}`} className="hover:underline">
                          {order.orderNumber}
                        </Link>
                      </td>
                      <td className="py-3 pr-4 text-[#FAF7F0]">{order.retailer?.shopName}</td>
                      <td className="py-3 pr-4 text-[#FAF7F0]">
                        {formatCurrencyINR(order.totalAmount)}
                      </td>
                      <td className="py-3 pr-4">
                        <OrderStatusBadge status={order.status} />
                      </td>
                      <td className="py-3 text-right text-[#9E9689]">
                        {new Date(order.requestedAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Pending Retailer Verifications */}
      <div className="rounded-xl border border-[#26231B] bg-[#131317] p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#FAF7F0]">
              Awaiting Manual Verification
            </h2>
            <p className="text-xs text-[#9E9689]">
              Retailers cannot view the catalogue until manually approved
            </p>
          </div>
          <Link to="/retailers/requests" className="text-xs font-medium text-[#D4AF37] hover:underline">
            Open Verification Queue →
          </Link>
        </div>

        {data.recentRetailerRequests.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#2C281E] py-8 text-center text-xs text-[#8D8577]">
            No pending retailer registration requests.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {data.recentRetailerRequests.map((r) => (
              <Link
                key={r.id}
                to={`/retailers/${r.id}`}
                className="rounded-xl border border-[#26231B] bg-[#18181D] p-4 hover:border-[#D4AF37]/50 transition"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-sm text-[#FAF7F0]">{r.shopName}</p>
                    <p className="text-xs text-[#9E9689]">{r.ownerName}</p>
                  </div>
                  <RetailerStatusBadge status={r.status} />
                </div>
                <p className="mt-2 text-xs text-[#B8B1A4]">{r.mobileNumber}</p>
                <p className="mt-1 text-[11px] text-[#7F786B] truncate">{r.shopAddress}</p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

