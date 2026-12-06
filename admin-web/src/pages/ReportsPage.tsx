import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { apiRequest, formatCurrencyINR } from '../lib/api';

interface ReportsResponse {
  retailerTransactions: Array<{
    retailerId: string;
    shopName: string;
    ownerName: string;
    status: string;
    totalOrders: number;
    deliveredOrders: number;
    totalQuantity: number;
    totalValue: number;
  }>;
  topProducts: Array<{
    productId: string;
    productCode: string;
    name: string;
    requests: number;
    totalQty: number;
    revenue: number;
  }>;
  statusBreakdown: Array<{
    status: string;
    count: number;
    value: number;
  }>;
}

export const ReportsPage: React.FC = () => {
  const [data, setData] = useState<ReportsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<ReportsResponse>('/admin/reports')
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  const exportCsv = () => {
    if (!data) return;
    const rows = [
      ['Shop Name', 'Owner', 'Status', 'Total Orders', 'Delivered Orders', 'Total Qty', 'Total Value (INR)'],
      ...data.retailerTransactions.map((r) => [
        r.shopName,
        r.ownerName,
        r.status,
        String(r.totalOrders),
        String(r.deliveredOrders),
        String(r.totalQuantity),
        String(r.totalValue),
      ]),
    ];
    const csv = rows.map((row) => row.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `goldlink-retailer-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (loading || !data) {
    return (
      <div className="h-64 rounded-2xl bg-[#131317] border border-[#26231B] animate-pulse" />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#C9A449]">Business Intelligence</p>
          <h1 className="font-display text-3xl font-semibold text-[#FAF7F0] mt-1">
            Wholesale Reports & Analytics
          </h1>
        </div>
        <button
          onClick={exportCsv}
          className="inline-flex items-center gap-2 rounded-lg border border-[#D4AF37]/40 bg-[#1B1811] px-4 py-2 text-xs font-semibold text-[#E8D28E] hover:bg-[#D4AF37] hover:text-[#0B0B0D] cursor-pointer"
        >
          <Download className="h-4 w-4" />
          Export Retailer Ledger CSV
        </button>
      </div>

      {/* Order Status Summary */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {data.statusBreakdown.map((s) => (
          <div key={s.status} className="rounded-xl border border-[#26231B] bg-[#131317] p-4">
            <p className="text-[11px] text-[#9E9689]">{s.status.replace(/_/g, ' ')}</p>
            <p className="mt-1 font-display text-2xl font-semibold text-[#FAF7F0]">{s.count}</p>
            <p className="mt-0.5 text-xs text-[#D4AF37]">{formatCurrencyINR(s.value)}</p>
          </div>
        ))}
      </div>

      {/* Retailer-wise Transaction History */}
      <div className="rounded-2xl border border-[#26231B] bg-[#131317] p-6">
        <h2 className="font-display text-xl font-semibold text-[#FAF7F0] mb-4">
          Retailer-Wise Transaction Summary
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#25221A] text-[#8D8577] uppercase">
                <th className="py-2.5 pr-4">Retailer Shop</th>
                <th className="py-2.5 pr-4">Owner</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 pr-4">Orders</th>
                <th className="py-2.5 pr-4">Delivered</th>
                <th className="py-2.5 pr-4">Pieces</th>
                <th className="py-2.5 text-right">Order Volume</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E1C17]">
              {data.retailerTransactions.map((r) => (
                <tr key={r.retailerId}>
                  <td className="py-3 pr-4 font-semibold text-[#FAF7F0]">{r.shopName}</td>
                  <td className="py-3 pr-4 text-[#B8B1A4]">{r.ownerName}</td>
                  <td className="py-3 pr-4 text-[#C9A449]">{r.status}</td>
                  <td className="py-3 pr-4 text-[#FAF7F0]">{r.totalOrders}</td>
                  <td className="py-3 pr-4 text-emerald-300">{r.deliveredOrders}</td>
                  <td className="py-3 pr-4 text-[#B8B1A4]">{r.totalQuantity}</td>
                  <td className="py-3 text-right font-semibold text-[#D4AF37]">
                    {formatCurrencyINR(r.totalValue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Top Requested Products */}
      <div className="rounded-2xl border border-[#26231B] bg-[#131317] p-6">
        <h2 className="font-display text-xl font-semibold text-[#FAF7F0] mb-4">
          Most Requested Jewellery Items
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#25221A] text-[#8D8577] uppercase">
                <th className="py-2.5 pr-4">Product ID</th>
                <th className="py-2.5 pr-4">Product Name</th>
                <th className="py-2.5 pr-4">Order Count</th>
                <th className="py-2.5 pr-4">Total Qty</th>
                <th className="py-2.5 text-right">Total Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E1C17]">
              {data.topProducts.map((p) => (
                <tr key={p.productId}>
                  <td className="py-3 pr-4 font-mono text-[#E8D28E]">{p.productCode}</td>
                  <td className="py-3 pr-4 text-[#FAF7F0]">{p.name}</td>
                  <td className="py-3 pr-4 text-[#B8B1A4]">{p.requests}</td>
                  <td className="py-3 pr-4 text-[#FAF7F0]">{p.totalQty}</td>
                  <td className="py-3 text-right font-semibold text-[#D4AF37]">
                    {formatCurrencyINR(p.revenue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

