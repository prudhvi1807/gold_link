import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, CheckCircle, Clock, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest, formatCurrencyINR, formatPurity } from '../lib/api';
import { Order, OrderStatus } from '../types';
import { OrderStatusBadge } from '../components/StatusBadge';
import { MediaImage } from '../components/MediaImage';

const NEXT_STEPS: Record<OrderStatus, Array<{ to: OrderStatus; label: string; style: string }>> = {
  REQUEST_SUBMITTED: [
    { to: 'ACCEPTED', label: 'Accept Order', style: 'bg-emerald-500 text-[#0B0B0D]' },
    { to: 'REJECTED_CANCELLED', label: 'Reject Order', style: 'border border-rose-500/40 bg-rose-500/10 text-rose-300' },
  ],
  PENDING_ADMIN_APPROVAL: [
    { to: 'ACCEPTED', label: 'Accept Order', style: 'bg-emerald-500 text-[#0B0B0D]' },
    { to: 'REJECTED_CANCELLED', label: 'Reject Order', style: 'border border-rose-500/40 bg-rose-500/10 text-rose-300' },
  ],
  ACCEPTED: [
    { to: 'PROCESSING_MANUFACTURING', label: 'Move to Processing / Manufacturing', style: 'bg-[#D4AF37] text-[#0B0B0D]' },
    { to: 'READY_FOR_DISPATCH', label: 'Mark Ready for Dispatch', style: 'bg-teal-500 text-[#0B0B0D]' },
    { to: 'REJECTED_CANCELLED', label: 'Cancel Order', style: 'border border-rose-500/40 bg-rose-500/10 text-rose-300' },
  ],
  PROCESSING_MANUFACTURING: [
    { to: 'READY_FOR_DISPATCH', label: 'Mark Ready for Dispatch', style: 'bg-teal-500 text-[#0B0B0D]' },
    { to: 'REJECTED_CANCELLED', label: 'Cancel Order', style: 'border border-rose-500/40 bg-rose-500/10 text-rose-300' },
  ],
  READY_FOR_DISPATCH: [
    { to: 'DISPATCHED', label: 'Mark Dispatched', style: 'bg-cyan-500 text-[#0B0B0D]' },
    { to: 'REJECTED_CANCELLED', label: 'Cancel Order', style: 'border border-rose-500/40 bg-rose-500/10 text-rose-300' },
  ],
  DISPATCHED: [
    { to: 'DELIVERED', label: 'Mark Delivered', style: 'bg-emerald-500 text-[#0B0B0D]' },
  ],
  DELIVERED: [],
  REJECTED_CANCELLED: [],
};

export const OrderDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { hasPermission } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const loadOrder = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await apiRequest<{ order: Order }>(`/orders/${id}`);
      setOrder(res.order);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrder();
  }, [id]);

  const handleTransition = async (toStatus: OrderStatus) => {
    if (!order) return;
    let rejectionReason: string | undefined;
    if (toStatus === 'REJECTED_CANCELLED') {
      const promptReason = window.prompt('Enter rejection or cancellation reason:');
      if (!promptReason || promptReason.trim().length < 3) {
        return;
      }
      rejectionReason = promptReason.trim();
    }

    setBusy(true);
    try {
      await apiRequest(`/orders/${order.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: toStatus,
          note: note.trim() || undefined,
          rejectionReason,
        }),
      });
      setNote('');
      await loadOrder();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Status update failed');
    } finally {
      setBusy(false);
    }
  };

  if (loading || !order) {
    return (
      <div className="h-64 rounded-2xl bg-[#131317] border border-[#26231B] animate-pulse" />
    );
  }

  const actions = NEXT_STEPS[order.status].filter((action) => {
    if (action.to === 'ACCEPTED' || action.to === 'REJECTED_CANCELLED') {
      return hasPermission('manage_orders');
    }
    return hasPermission('manage_orders') || hasPermission('update_delivery_status');
  });

  return (
    <div className="space-y-6">
      <Link
        to="/orders"
        className="inline-flex items-center gap-2 text-xs text-[#C9A449] hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Order Management
      </Link>

      <div className="rounded-2xl border border-[#29251C] bg-[#131317] p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="font-mono text-xs text-[#D4AF37]">{order.orderNumber}</p>
            <h1 className="font-display text-3xl font-semibold text-[#FAF7F0] mt-1">
              {order.retailer?.shopName}
            </h1>
            <p className="text-xs text-[#9E9689] mt-1">
              Requested on {new Date(order.requestedAt).toLocaleString()} • Owner:{' '}
              {order.retailer?.ownerName} ({order.retailer?.mobileNumber})
            </p>
          </div>
          <OrderStatusBadge status={order.status} />
        </div>

        {order.cancellationRequested && (
          <div className="mt-5 flex items-start gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
            <div>
              <p className="font-semibold">Retailer Requested Order Cancellation</p>
              <p className="mt-0.5">Reason: {order.cancellationReason}</p>
            </div>
          </div>
        )}

        {order.specialInstructions && (
          <div className="mt-5 rounded-xl border border-[#2A261C] bg-[#18181D] p-4 text-xs">
            <p className="font-semibold uppercase tracking-wider text-[#C9A449]">
              Retailer Special Instructions
            </p>
            <p className="mt-1 text-[#E8E2D6]">{order.specialInstructions}</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Items */}
        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-2xl border border-[#26231B] bg-[#131317] p-6">
            <h2 className="font-display text-xl font-semibold text-[#FAF7F0] mb-4">
              Requested Jewellery Items
            </h2>
            <div className="space-y-3">
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 rounded-xl border border-[#24211A] bg-[#18181D] p-4"
                >
                  <div className="flex items-center gap-4">
                    {item.product?.images?.[0]?.url ? (
                      <MediaImage
                        src={item.product.images[0].url}
                        alt={item.productNameSnapshot}
                        className="h-16 w-16 rounded-lg object-cover border border-[#2E2A20]"
                      />
                    ) : (
                      <div className="h-16 w-16 rounded-lg bg-[#201F25] border border-[#2E2A20]" />
                    )}
                    <div>
                      <p className="font-mono text-xs text-[#D4AF37]">{item.productCodeSnapshot}</p>
                      <p className="font-semibold text-sm text-[#FAF7F0]">
                        {item.productNameSnapshot}
                      </p>
                      <p className="text-xs text-[#9E9689]">
                        {formatPurity(item.puritySnapshot)} • Qty: {item.quantity}
                        {item.requestedWeightGrams ? ` • Requested Wt: ${item.requestedWeightGrams}g` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-[#9E9689]">
                      {formatCurrencyINR(item.unitPriceSnapshot)} / unit
                    </p>
                    <p className="font-display text-xl font-semibold text-[#E8D28E]">
                      {formatCurrencyINR(item.lineTotal)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-[#24211A] pt-4">
              <span className="text-sm font-medium text-[#B8B1A4]">Total Wholesale Value</span>
              <span className="font-display text-3xl font-semibold text-[#D4AF37]">
                {formatCurrencyINR(order.totalAmount)}
              </span>
            </div>
          </div>

          {/* Workflow Controls */}
          {actions.length > 0 && (
            <div className="rounded-2xl border border-[#26231B] bg-[#131317] p-6 space-y-4">
              <h2 className="font-display text-xl font-semibold text-[#FAF7F0]">
                Update Order Status
              </h2>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional internal / dispatch note for the retailer..."
                className="w-full rounded-xl border border-[#2C281E] bg-[#18181E] px-4 py-2.5 text-xs text-[#FAF7F0] focus:border-[#D4AF37] focus:outline-none"
              />
              <div className="flex flex-wrap gap-3">
                {actions.map((act) => (
                  <button
                    key={act.to}
                    disabled={busy}
                    onClick={() => handleTransition(act.to)}
                    className={`rounded-lg px-4 py-2.5 text-xs font-semibold transition disabled:opacity-50 cursor-pointer ${act.style}`}
                  >
                    {act.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Status Transition Timeline */}
        <div className="rounded-2xl border border-[#26231B] bg-[#131317] p-6">
          <h2 className="font-display text-xl font-semibold text-[#FAF7F0] mb-5">
            Order Audit Timeline
          </h2>
          <div className="space-y-5">
            {order.statusHistory.map((h) => (
              <div key={h.id} className="relative flex gap-3 pl-2">
                <div className="mt-1 shrink-0">
                  {h.toStatus === 'DELIVERED' ? (
                    <CheckCircle className="h-4 w-4 text-emerald-400" />
                  ) : h.toStatus === 'REJECTED_CANCELLED' ? (
                    <XCircle className="h-4 w-4 text-rose-400" />
                  ) : (
                    <Clock className="h-4 w-4 text-[#D4AF37]" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#FAF7F0]">
                    {h.toStatus.replace(/_/g, ' ')}
                  </p>
                  {h.note && <p className="mt-0.5 text-xs text-[#B8B1A4]">{h.note}</p>}
                  <p className="mt-1 text-[11px] text-[#7D7669]">
                    {new Date(h.createdAt).toLocaleString()}
                    {h.changedBy ? ` • ${h.changedBy.displayName}` : ''}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

