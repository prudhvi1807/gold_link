import React, { useEffect, useState } from 'react';
import { Plus, ShieldAlert, Users } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { StaffMember } from '../types';

interface PermissionItem {
  id: string;
  code: string;
  name: string;
  description: string | null;
}

export const StaffPage: React.FC = () => {
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [permissions, setPermissions] = useState<PermissionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [designation, setDesignation] = useState('');
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [selectedPerms, setSelectedPerms] = useState<string[]>([
    'manage_orders',
    'update_delivery_status',
  ]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [staffRes, permRes] = await Promise.all([
        apiRequest<{ staff: StaffMember[] }>('/admin/staff'),
        apiRequest<{ permissions: PermissionItem[] }>('/admin/permissions'),
      ]);
      setStaffList(staffRes.staff);
      setPermissions(permRes.permissions);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const togglePermInForm = (code: string) => {
    setSelectedPerms((prev) =>
      prev.includes(code) ? prev.filter((p) => p !== code) : [...prev, code]
    );
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await apiRequest('/admin/staff', {
        method: 'POST',
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          employeeCode: employeeCode.trim(),
          designation: designation.trim() || undefined,
          temporaryPassword: temporaryPassword || undefined,
          permissionCodes: selectedPerms,
          isSuperAdmin: false,
        }),
      });
      setShowModal(false);
      setFullName('');
      setEmail('');
      setEmployeeCode('');
      setDesignation('');
      setTemporaryPassword('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create staff account');
    } finally {
      setSaving(false);
    }
  };

  const toggleStaffPermission = async (member: StaffMember, permCode: string) => {
    const current = member.permissions.map((p) => p.permission.code);
    const next = current.includes(permCode)
      ? current.filter((c) => c !== permCode)
      : [...current, permCode];

    await apiRequest(`/admin/staff/${member.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ permissionCodes: next }),
    });
    await loadData();
  };

  const toggleStaffActive = async (member: StaffMember) => {
    await apiRequest(`/admin/staff/${member.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !member.isActive }),
    });
    await loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#C9A449]">Access Control</p>
          <h1 className="font-display text-3xl font-semibold text-[#FAF7F0] mt-1">
            Staff & Permissions
          </h1>
          <p className="text-xs text-[#9E9689] mt-1">
            Staff never inherit Super Admin privileges unless explicitly granted.
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#D4AF37] px-4 py-2.5 text-xs font-semibold text-[#0B0B0D] hover:bg-[#E5C65C] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          Add Staff Member
        </button>
      </div>

      {loading ? (
        <div className="h-56 rounded-2xl bg-[#131317] border border-[#26231B] animate-pulse" />
      ) : staffList.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#2C281E] bg-[#121216] p-12 text-center">
          <Users className="mx-auto h-10 w-10 text-[#6F685B]" />
          <p className="mt-3 text-sm text-[#B8B1A4]">No delegated staff accounts created yet.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {staffList.map((member) => {
            const memberCodes = member.permissions.map((p) => p.permission.code);
            return (
              <div
                key={member.id}
                className="rounded-2xl border border-[#26231B] bg-[#131317] p-6 space-y-4"
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs text-[#D4AF37]">
                        {member.employeeCode}
                      </span>
                      <h2 className="font-display text-xl font-semibold text-[#FAF7F0]">
                        {member.fullName}
                      </h2>
                      {member.isSuperAdmin && (
                        <span className="inline-flex items-center gap-1 rounded bg-[#D4AF37]/20 px-2 py-0.5 text-[10px] font-semibold text-[#E8D28E]">
                          <ShieldAlert className="h-3 w-3" /> Super Admin Grant
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#9E9689]">
                      {member.user.email} • {member.designation || 'Operations Staff'}
                    </p>
                  </div>
                  <button
                    onClick={() => toggleStaffActive(member)}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                      member.isActive
                        ? 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                        : 'border border-rose-500/40 bg-rose-500/10 text-rose-300'
                    }`}
                  >
                    {member.isActive ? 'Active (Click to Suspend)' : 'Suspended (Reactivate)'}
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {permissions.map((perm) => {
                    const checked = memberCodes.includes(perm.code);
                    return (
                      <label
                        key={perm.id}
                        className={`flex items-center justify-between rounded-xl border p-3 text-xs cursor-pointer ${
                          checked
                            ? 'border-[#D4AF37]/40 bg-[#1B1811] text-[#FAF7F0]'
                            : 'border-[#24211A] bg-[#17171C] text-[#9E9689]'
                        }`}
                      >
                        <span>{perm.name}</span>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleStaffPermission(member, perm.code)}
                          className="accent-[#D4AF37]"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={handleCreateStaff}
            className="w-full max-w-lg rounded-2xl border border-[#2D291F] bg-[#141418] p-6 space-y-4"
          >
            <h3 className="font-display text-2xl font-semibold text-[#FAF7F0]">
              Create Staff Account
            </h3>
            {error && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
                {error}
              </div>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                required
                placeholder="Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="rounded-xl border border-[#2C281E] bg-[#1A1A20] px-3.5 py-2.5 text-xs text-[#FAF7F0]"
              />
              <input
                required
                placeholder="Employee Code (e.g. STF-001)"
                value={employeeCode}
                onChange={(e) => setEmployeeCode(e.target.value.toUpperCase())}
                className="rounded-xl border border-[#2C281E] bg-[#1A1A20] px-3.5 py-2.5 font-mono text-xs text-[#FAF7F0]"
              />
              <input
                required
                type="email"
                placeholder="Work Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="rounded-xl border border-[#2C281E] bg-[#1A1A20] px-3.5 py-2.5 text-xs text-[#FAF7F0]"
              />
              <input
                placeholder="Designation (e.g. Dispatch Lead)"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                className="rounded-xl border border-[#2C281E] bg-[#1A1A20] px-3.5 py-2.5 text-xs text-[#FAF7F0]"
              />
              <input
                type="password"
                minLength={8}
                placeholder="Temporary Password (min 8 chars)"
                value={temporaryPassword}
                onChange={(e) => setTemporaryPassword(e.target.value)}
                className="sm:col-span-2 rounded-xl border border-[#2C281E] bg-[#1A1A20] px-3.5 py-2.5 text-xs text-[#FAF7F0]"
              />
            </div>

            <div>
              <p className="mb-2 text-xs font-medium text-[#B8B1A4]">Assigned Permissions</p>
              <div className="grid grid-cols-2 gap-2">
                {permissions.map((p) => (
                  <label
                    key={p.id}
                    className="flex items-center gap-2 rounded-lg border border-[#28241C] bg-[#19191F] p-2 text-xs text-[#E8E2D6] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedPerms.includes(p.code)}
                      onChange={() => togglePermInForm(p.code)}
                      className="accent-[#D4AF37]"
                    />
                    <span>{p.name}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg border border-[#2E2A20] px-4 py-2 text-xs text-[#B8B1A4]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#D4AF37] px-5 py-2 text-xs font-semibold text-[#0B0B0D] cursor-pointer"
              >
                {saving ? 'Provisioning...' : 'Create Staff'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

