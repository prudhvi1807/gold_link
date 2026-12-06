import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { AuditLog } from '../types';

export const AuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [entityType, setEntityType] = useState('');
  const [loading, setLoading] = useState(true);

  const loadLogs = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (entityType) params.set('entityType', entityType);
      const res = await apiRequest<{ logs: AuditLog[] }>(`/admin/audit-logs?${params.toString()}`);
      setLogs(res.logs);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, [entityType]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#C9A449]">Security Trail</p>
          <h1 className="font-display text-3xl font-semibold text-[#FAF7F0] mt-1">
            Platform Audit Logs
          </h1>
        </div>
        <select
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
          className="rounded-xl border border-[#27241C] bg-[#141418] px-3.5 py-2 text-xs text-[#FAF7F0]"
        >
          <option value="">All Entities</option>
          <option value="Retailer">Retailers</option>
          <option value="Product">Products</option>
          <option value="Order">Orders</option>
          <option value="Staff">Staff</option>
          <option value="WholesalerSetting">Settings</option>
        </select>
      </div>

      {loading ? (
        <div className="h-64 rounded-2xl bg-[#131317] border border-[#26231B] animate-pulse" />
      ) : logs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#2C281E] bg-[#121216] p-12 text-center">
          <ShieldCheck className="mx-auto h-10 w-10 text-[#6F685B]" />
          <p className="mt-3 text-sm text-[#B8B1A4]">No audit events recorded yet.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#26231B] bg-[#131317]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#25221A] text-[#8D8577] uppercase">
                <th className="px-5 py-3.5">Timestamp</th>
                <th className="px-5 py-3.5">Actor</th>
                <th className="px-5 py-3.5">Action</th>
                <th className="px-5 py-3.5">Entity</th>
                <th className="px-5 py-3.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E1C17]">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-[#18181E]">
                  <td className="px-5 py-3.5 whitespace-nowrap text-[#9E9689]">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td className="px-5 py-3.5">
                    <p className="font-medium text-[#FAF7F0]">{log.actor?.displayName || 'System'}</p>
                    <p className="text-[11px] text-[#7D7669]">{log.actor?.roleType || 'SYSTEM'}</p>
                  </td>
                  <td className="px-5 py-3.5 font-mono text-[#E8D28E]">{log.action}</td>
                  <td className="px-5 py-3.5 text-[#B8B1A4]">
                    {log.entityType} ({log.entityId.slice(0, 8)}…)
                  </td>
                  <td className="px-5 py-3.5 font-mono text-[11px] text-[#9E9689] max-w-md truncate">
                    {JSON.stringify(log.details)}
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

