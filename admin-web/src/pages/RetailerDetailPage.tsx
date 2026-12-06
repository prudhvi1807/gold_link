import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Ban,
  CheckCircle,
  ExternalLink,
  FileText,
  RefreshCw,
  Shield,
  Store,
} from 'lucide-react';
import { apiRequest, formatCurrencyINR } from '../lib/api';
import { Order, Retailer } from '../types';
import { OrderStatusBadge, RetailerStatusBadge } from '../components/StatusBadge';
import { MediaImage } from '../components/MediaImage';

interface RetailerDetailResponse {
  retailer: Retailer & { orders: Order[] };
  transactionSummary: {
    totalOrders: number;
    totalOrderValue: number;
  };
}

export const RetailerDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<RetailerDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [suspendReason, setSuspendReason] = useState('');
  const [showSuspendModal, setShowSuspendModal] = useState(false);

  const loadDetail = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await apiRequest<RetailerDetailResponse>(`/retailers/${id}`);
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [id]);

  const togglePermission = async (field: 'canViewPrices' | 'canPlaceOrders', value: boolean) => {
    if (!data) return;
    setBusy(true);
    try {
      await apiRequest(`/retailers/${data.retailer.id}/permissions`, {
        method: 'PATCH',
        body: JSON.stringify({ [field]: value }),
      });
      await loadDetail();
    } finally {
      setBusy(false);
    }
  };

  const handleApprove = async () => {
    if (!data) return;
    setBusy(true);
    try {
      await apiRequest(`/retailers/${data.retailer.id}/approve`, {
        method: 'PATCH',
        body: JSON.stringify({ notes: 'Approved from retailer profile' }),
      });
      await loadDetail();
    } finally {
      setBusy(false);
    }
  };

  const handleReactivate = async () => {
    if (!data) return;
    setBusy(true);
    try {
      await apiRequest(`/retailers/${data.retailer.id}/reactivate`, { method: 'PATCH' });
      await loadDetail();
    } finally {
      setBusy(false);
    }
  };

  const handleSuspend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    setBusy(true);
    try {
      await apiRequest(`/retailers/${data.retailer.id}/suspend`, {
        method: 'PATCH',
        body: JSON.stringify({ reason: suspendReason.trim() }),
      });
      setShowSuspendModal(false);
      setSuspendReason('');
      await loadDetail();
    } finally {
      setBusy(false);
    }
  };

  if (loading || !data) {
    return (
      <div className="h-64 rounded-xl bg-[#131317] border border-[#26231B] animate-pulse" />
    );
  }

  const { retailer, transactionSummary } = data;

  return (
    <div className="space-y-6">
      <Link
        to="/retailers"
        className="inline-flex items-center gap-2 text-xs text-[#C9A449] hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Retailer Directory
      </Link>

      <div className="rounded-2xl border border-[#29251C] bg-[#131317] p-6">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex flex-col gap-5 sm:flex-row">
            {retailer.shopPhotoUrl ? (
              <MediaImage
                src={retailer.shopPhotoUrl}
                alt={retailer.shopName}
                className="h-28 w-28 rounded-xl object-cover border border-[#302B20]"
              />
            ) : (
              <div className="flex h-28 w-28 items-center justify-center rounded-xl border border-[#302B20] bg-[#1A191E] text-[#8D8577]">
                <Store className="h-8 w-8" />
              </div>
            )}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="font-display text-3xl font-semibold text-[#FAF7F0]">
                  {retailer.shopName}
                </h1>
                <RetailerStatusBadge status={retailer.status} />
              </div>
              <p className="text-sm text-[#D4AF37]">Owner: {retailer.ownerName}</p>
              <p className="text-xs text-[#B8B1A4]">
                {retailer.mobileNumber} • {retailer.email}
              </p>
              <p className="text-xs text-[#9E9689]">{retailer.shopAddress}</p>
              <p className="text-xs text-[#B8B1A4]">
                GSTIN: <span className="font-mono text-[#E8D28E]">{retailer.gstin || 'N/A'}</span> •{' '}
                Reg: {retailer.businessRegistrationDetails}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {retailer.status === 'PENDING' && (
              <button
                disabled={busy}
                onClick={handleApprove}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-[#0B0B0D] hover:bg-emerald-400 cursor-pointer"
              >
                <CheckCircle className="h-4 w-4" />
                Approve Retailer
              </button>
            )}
            {(retailer.status === 'SUSPENDED' || retailer.status === 'REJECTED') && (
              <button
                disabled={busy}
                onClick={handleReactivate}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-4 py-2 text-xs font-semibold text-[#0B0B0D] hover:bg-[#E5C65C] cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" />
                Reactivate Access
              </button>
            )}
            {retailer.status === 'APPROVED' && (
              <button
                disabled={busy}
                onClick={() => setShowSuspendModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 cursor-pointer"
              >
                <Ban className="h-4 w-4" />
                Suspend & Revoke Access
              </button>
            )}
          </div>
        </div>

        {/* Verification Documents */}
        {retailer.verificationDocuments?.length > 0 && (
          <div className="mt-6 border-t border-[#24211A] pt-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#9E9689] mb-3">
              Verification Documents
            </h2>
            <div className="flex flex-wrap gap-2.5">
              {retailer.verificationDocuments.map((doc, idx) => (
                <a
                  key={idx}
                  href={doc.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-[#302B20] bg-[#18181E] px-3.5 py-2 text-xs text-[#E8D28E] hover:border-[#D4AF37]"
                >
                  <FileText className="h-3.5 w-3.5" />
                  {doc.name}
                  <ExternalLink className="h-3 w-3" />
                </a>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Permissions & Transaction Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#26231B] bg-[#131317] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-[#D4AF37]" />
            <h2 className="font-display text-xl font-semibold text-[#FAF7F0]">
              Wholesaler-Controlled Permissions
            </h2>
          </div>
          <label className="flex items-center justify-between rounded-xl border border-[#24211A] bg-[#18181D] p-4 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-[#FAF7F0]">View Catalogue Pricing & Making Charges</p>
              <p className="text-xs text-[#9E9689]">Allow this shop to see wholesale prices in the app</p>
            </div>
            <input
              type="checkbox"
              checked={retailer.canViewPrices}
              disabled={busy}
              onChange={(e) => togglePermission('canViewPrices', e.target.checked)}
              className="h-4 w-4 accent-[#D4AF37]"
            />
          </label>
          <label className="flex items-center justify-between rounded-xl border border-[#24211A] bg-[#18181D] p-4 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-[#FAF7F0]">Submit Jewellery Order Requests</p>
              <p className="text-xs text-[#9E9689]">Allow this shop to place new wholesale product requests</p>
            </div>
            <input
              type="checkbox"
              checked={retailer.canPlaceOrders}
              disabled={busy}
              onChange={(e) => togglePermission('canPlaceOrders', e.target.checked)}
              className="h-4 w-4 accent-[#D4AF37]"
            />
          </label>
        </div>

        <div className="rounded-2xl border border-[#26231B] bg-[#131317] p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#FAF7F0]">
              Retailer Transaction Summary
            </h2>
            <p className="text-xs text-[#9E9689] mt-0.5">Lifetime wholesale activity for this shop</p>
          </div>
          <div className="grid grid-cols-2 gap-4 mt-4">
            <div className="rounded-xl border border-[#24211A] bg-[#18181D] p-4">
              <p className="text-xs text-[#9E9689]">Total Orders</p>
              <p className="mt-1 font-display text-3xl text-[#FAF7F0]">
                {transactionSummary.totalOrders}
              </p>
            </div>
            <div className="rounded-xl border border-[#24211A] bg-[#18181D] p-4">
              <p className="text-xs text-[#9E9689]">Cumulative Value</p>
              <p className="mt-1 font-display text-3xl text-[#D4AF37]">
                {formatCurrencyINR(transactionSummary.totalOrderValue)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Retailer-wise Order History */}
      <div className="rounded-2xl border border-[#26231B] bg-[#131317] p-6">
        <h2 className="font-display text-xl font-semibold text-[#FAF7F0] mb-4">
          Retailer-Wise Order History
        </h2>
        {retailer.orders.length === 0 ? (
          <p className="text-xs text-[#8D8577] py-6 text-center">
            No orders submitted by this retailer yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#25221A] text-[#8D8577] uppercase">
                  <th className="py-2.5 pr-4">Order ID</th>
                  <th className="py-2.5 pr-4">Items</th>
                  <th className="py-2.5 pr-4">Amount</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E1C17]">
                {retailer.orders.map((order) => (
                  <tr key={order.id} className="hover:bg-[#18181E]">
                    <td className="py-3 pr-4 font-mono text-[#E8D28E]">
                      <Link to={`/orders/${order.id}`} className="hover:underline">
                        {order.orderNumber}
                      </Link>
                    </td>
                    <td className="py-3 pr-4 text-[#B8B1A4]">
                      {order.items.map((i) => `${i.productCodeSnapshot} (x${i.quantity})`).join(', ')}
                    </td>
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

      {showSuspendModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={handleSuspend}
            className="w-full max-w-md rounded-2xl border border-[#2D291F] bg-[#141418] p-6 space-y-4"
          >
            <h3 className="font-display text-xl font-semibold text-[#FAF7F0]">
              Suspend Retailer Account
            </h3>
            <p className="text-xs text-[#9E9689]">
              Suspending immediately revokes catalogue access and active authentication tokens.
            </p>
            <textarea
              required
              minLength={3}
              rows={3}
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              placeholder="Reason for suspension..."
              className="w-full rounded-xl border border-[#2C281E] bg-[#1A1A20] p-3 text-sm text-[#FAF7F0] focus:border-[#D4AF37] focus:outline-none"
            />
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowSuspendModal(false)}
                className="rounded-lg border border-[#2E2A20] px-4 py-2 text-xs text-[#B8B1A4]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-rose-500 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-400"
              >
                Confirm Suspension
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

