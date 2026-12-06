import React from 'react';
import { OrderStatus, ProductAvailability, RetailerStatus } from '../types';

const RETAILER_STYLES: Record<RetailerStatus, string> = {
  PENDING: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  APPROVED: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  REJECTED: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
  SUSPENDED: 'border-zinc-500/40 bg-zinc-500/15 text-zinc-300',
};

const ORDER_LABELS: Record<OrderStatus, { label: string; style: string }> = {
  REQUEST_SUBMITTED: {
    label: 'Request Submitted',
    style: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
  },
  PENDING_ADMIN_APPROVAL: {
    label: 'Pending Approval',
    style: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  },
  ACCEPTED: {
    label: 'Accepted',
    style: 'border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#E8D28E]',
  },
  PROCESSING_MANUFACTURING: {
    label: 'Processing / Mfg',
    style: 'border-indigo-500/40 bg-indigo-500/10 text-indigo-300',
  },
  READY_FOR_DISPATCH: {
    label: 'Ready for Dispatch',
    style: 'border-teal-500/40 bg-teal-500/10 text-teal-300',
  },
  DISPATCHED: {
    label: 'Dispatched',
    style: 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300',
  },
  DELIVERED: {
    label: 'Delivered',
    style: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  },
  REJECTED_CANCELLED: {
    label: 'Rejected / Cancelled',
    style: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
  },
};

const AVAILABILITY_STYLES: Record<ProductAvailability, { label: string; style: string }> = {
  IN_STOCK: {
    label: 'In Stock',
    style: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  },
  MADE_TO_ORDER: {
    label: 'Made to Order',
    style: 'border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#E8D28E]',
  },
  OUT_OF_STOCK: {
    label: 'Out of Stock',
    style: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
  },
};

export const RetailerStatusBadge: React.FC<{ status: RetailerStatus }> = ({ status }) => (
  <span
    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-wide ${RETAILER_STYLES[status]}`}
  >
    {status}
  </span>
);

export const OrderStatusBadge: React.FC<{ status: OrderStatus }> = ({ status }) => {
  const meta = ORDER_LABELS[status];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-wide ${meta.style}`}
    >
      {meta.label}
    </span>
  );
};

export const AvailabilityBadge: React.FC<{ availability: ProductAvailability }> = ({ availability }) => {
  const meta = AVAILABILITY_STYLES[availability];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-wide ${meta.style}`}
    >
      {meta.label}
    </span>
  );
};

