import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { apiRequest } from '../lib/api';

interface WholesalerSettings {
  businessName: string;
  supportPhone: string | null;
  supportEmail: string | null;
  pendingOrderReminderHrs: number;
  requireGstin: boolean;
}

export const SettingsPage: React.FC = () => {
  const [businessName, setBusinessName] = useState('');
  const [supportPhone, setSupportPhone] = useState('');
  const [supportEmail, setSupportEmail] = useState('');
  const [pendingOrderReminderHrs, setPendingOrderReminderHrs] = useState('24');
  const [requireGstin, setRequireGstin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    apiRequest<{ settings: WholesalerSettings }>('/admin/settings')
      .then((res) => {
        if (res.settings) {
          setBusinessName(res.settings.businessName);
          setSupportPhone(res.settings.supportPhone || '');
          setSupportEmail(res.settings.supportEmail || '');
          setPendingOrderReminderHrs(String(res.settings.pendingOrderReminderHrs));
          setRequireGstin(res.settings.requireGstin);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      await apiRequest('/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          businessName: businessName.trim(),
          supportPhone: supportPhone.trim() || null,
          supportEmail: supportEmail.trim() || null,
          pendingOrderReminderHrs: Number(pendingOrderReminderHrs),
          requireGstin,
        }),
      });
      setSavedNotice(true);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="h-64 rounded-2xl bg-[#131317] border border-[#26231B] animate-pulse" />
    );
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-[#C9A449]">Configuration</p>
        <h1 className="font-display text-3xl font-semibold text-[#FAF7F0] mt-1">
          Wholesaler Platform Settings
        </h1>
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-2xl border border-[#26231B] bg-[#131317] p-6"
      >
        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#B8B1A4]">
            Wholesale Business Name
          </label>
          <input
            required
            value={businessName}
            onChange={(e) => setBusinessName(e.target.value)}
            className="w-full rounded-xl border border-[#2C281E] bg-[#18181E] px-3.5 py-2.5 text-sm text-[#FAF7F0]"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#B8B1A4]">Support Phone</label>
            <input
              value={supportPhone}
              onChange={(e) => setSupportPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full rounded-xl border border-[#2C281E] bg-[#18181E] px-3.5 py-2.5 text-sm text-[#FAF7F0]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#B8B1A4]">Support Email</label>
            <input
              type="email"
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
              placeholder="desk@goldlinkwholesale.com"
              className="w-full rounded-xl border border-[#2C281E] bg-[#18181E] px-3.5 py-2.5 text-sm text-[#FAF7F0]"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-[#B8B1A4]">
            Pending Order Reminder Threshold (Hours)
          </label>
          <input
            type="number"
            min={1}
            max={168}
            value={pendingOrderReminderHrs}
            onChange={(e) => setPendingOrderReminderHrs(e.target.value)}
            className="w-40 rounded-xl border border-[#2C281E] bg-[#18181E] px-3.5 py-2.5 text-sm text-[#FAF7F0]"
          />
        </div>

        <label className="flex items-center justify-between rounded-xl border border-[#24211A] bg-[#18181D] p-4 cursor-pointer">
          <div>
            <p className="text-sm font-medium text-[#FAF7F0]">Require GSTIN on Retailer Registration</p>
            <p className="text-xs text-[#9E9689]">Enforce GSTIN entry during mobile onboarding</p>
          </div>
          <input
            type="checkbox"
            checked={requireGstin}
            onChange={(e) => setRequireGstin(e.target.checked)}
            className="h-4 w-4 accent-[#D4AF37]"
          />
        </label>

        {savedNotice && (
          <p className="text-xs text-emerald-300">Platform settings saved successfully.</p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-[#D4AF37] px-5 py-2.5 text-xs font-semibold text-[#0B0B0D] hover:bg-[#E5C65C] cursor-pointer"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </form>
    </div>
  );
};

