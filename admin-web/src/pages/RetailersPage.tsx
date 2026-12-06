import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Store } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { Retailer, RetailerStatus } from '../types';
import { RetailerStatusBadge } from '../components/StatusBadge';

const STATUS_FILTERS: Array<{ label: string; value: string }> = [
  { label: 'All Shops', value: '' },
  { label: 'Approved', value: 'APPROVED' },
  { label: 'Pending', value: 'PENDING' },
  { label: 'Suspended', value: 'SUSPENDED' },
  { label: 'Rejected', value: 'REJECTED' },
];

export const RetailersPage: React.FC = () => {
  const [retailers, setRetailers] = useState<Retailer[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const loadRetailers = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set('status', statusFilter);
      if (search.trim()) params.set('search', search.trim());
      const res = await apiRequest<{ retailers: Retailer[] }>(`/retailers?${params.toString()}`);
      setRetailers(res.retailers);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRetailers();
  }, [statusFilter]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadRetailers();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#C9A449]">Partner Directory</p>
          <h1 className="font-display text-3xl font-semibold text-[#FAF7F0] mt-1">
            Retailer Management
          </h1>
        </div>
        <Link
          to="/retailers/requests"
          className="rounded-lg border border-[#D4AF37]/40 bg-[#1B1811] px-4 py-2 text-xs font-semibold text-[#E8D28E] hover:bg-[#D4AF37] hover:text-[#0B0B0D] transition"
        >
          Pending Approval Queue
        </Link>
      </div>

      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.value || 'ALL'}
              onClick={() => setStatusFilter(f.value)}
              className={`rounded-lg px-3.5 py-2 text-xs font-medium transition cursor-pointer ${
                statusFilter === f.value
                  ? 'bg-[#D4AF37] text-[#0B0B0D] font-semibold'
                  : 'border border-[#27241C] bg-[#141418] text-[#B8B1A4] hover:border-[#D4AF37]/40'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSearch} className="relative w-full md:w-80">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8D8577]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search shop, owner, mobile, GSTIN..."
            className="w-full rounded-xl border border-[#27241C] bg-[#141418] py-2.5 pl-9 pr-4 text-xs text-[#FAF7F0] placeholder-[#6B6559] focus:border-[#D4AF37] focus:outline-none"
          />
        </form>
      </div>

      {loading ? (
        <div className="h-64 rounded-xl bg-[#131317] border border-[#26231B] animate-pulse" />
      ) : retailers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#2B271E] bg-[#121216] p-12 text-center">
          <Store className="mx-auto h-10 w-10 text-[#6F685B]" />
          <p className="mt-3 text-sm text-[#B8B1A4]">No retailer shops match the current filter.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#26231B] bg-[#131317]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#25221A] text-[#8D8577] uppercase tracking-wider">
                <th className="px-5 py-3.5">Shop Name</th>
                <th className="px-5 py-3.5">Owner</th>
                <th className="px-5 py-3.5">Contact</th>
                <th className="px-5 py-3.5">GSTIN</th>
                <th className="px-5 py-3.5">Permissions</th>
                <th className="px-5 py-3.5">Orders</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E1C17]">
              {retailers.map((r) => (
                <tr key={r.id} className="hover:bg-[#18181E]">
                  <td className="px-5 py-4 font-semibold text-[#FAF7F0]">{r.shopName}</td>
                  <td className="px-5 py-4 text-[#D4AF37]">{r.ownerName}</td>
                  <td className="px-5 py-4 text-[#B8B1A4]">
                    <div>{r.mobileNumber}</div>
                    <div className="text-[11px] text-[#7D7669]">{r.email}</div>
                  </td>
                  <td className="px-5 py-4 font-mono text-[#E8D28E]">{r.gstin || '—'}</td>
                  <td className="px-5 py-4 text-[11px] text-[#B8B1A4]">
                    <div>Prices: {r.canViewPrices ? 'Yes' : 'Hidden'}</div>
                    <div>Ordering: {r.canPlaceOrders ? 'Enabled' : 'Disabled'}</div>
                  </td>
                  <td className="px-5 py-4 text-[#FAF7F0]">{r._count?.orders ?? 0}</td>
                  <td className="px-5 py-4">
                    <RetailerStatusBadge status={r.status as RetailerStatus} />
                  </td>
                  <td className="px-5 py-4 text-right">
                    <Link
                      to={`/retailers/${r.id}`}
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

