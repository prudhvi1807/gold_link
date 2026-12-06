import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Crown,
  Lock,
  Mail,
  Sparkles,
  Store,
  UploadCloud,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@goldlink.demo', pass: 'Admin123', role: 'Wholesaler Owner' },
  { label: 'Retailer', email: 'retailer@goldlink.demo', pass: 'Retailer123', role: 'Verified Shop' },
  { label: 'Staff', email: 'staff@goldlink.demo', pass: 'Staff123', role: 'Operations Staff' },
];

export const LoginPage: React.FC = () => {
  const { loginWithEmail, registerRetailer, error: authContextError } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Registration fields
  const [ownerName, setOwnerName] = useState('');
  const [shopName, setShopName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [shopAddress, setShopAddress] = useState('');
  const [gstin, setGstin] = useState('');
  const [businessReg, setBusinessReg] = useState('');
  const [shopPhotoFile, setShopPhotoFile] = useState<File | null>(null);
  const [verificationFiles, setVerificationFiles] = useState<File[]>([]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const loggedIn = await loginWithEmail(email.trim(), password);
      navigate(loggedIn.roleType === 'RETAILER' ? '/retailer' : '/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickFill = (demoEmail: string, demoPass: string) => {
    setMode('login');
    setEmail(demoEmail);
    setPassword(demoPass);
    setError(null);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await registerRetailer({
        ownerName,
        shopName,
        mobileNumber,
        email: regEmail,
        password: regPassword,
        shopAddress,
        gstin,
        businessRegistrationDetails: businessReg,
        shopPhotoFile,
        verificationFiles,
      });
      navigate('/retailer');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0B0B0D] px-4 py-10">
      <div className="w-full max-w-lg rounded-2xl border border-[#2C281E] bg-[#121216] p-8 shadow-2xl">
        {/* DEMO MODE Banner */}
        <div className="mb-6 flex items-center justify-between rounded-xl border border-[#D4AF37]/40 bg-[#1B1811] px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#E8D28E]">
            <Sparkles className="h-4 w-4 text-[#D4AF37]" />
            <span>DEMO MODE</span>
          </div>
          <span className="text-[11px] text-[#B8B1A4]">
            Local Storage & IndexedDB (Offline Ready)
          </span>
        </div>

        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-xl border border-[#D4AF37]/40 bg-[#1B1811] text-[#D4AF37]">
            <Crown className="h-7 w-7" />
          </div>
          <h1 className="font-display text-3xl font-semibold tracking-wider text-[#FAF7F0]">
            GOLDLINK
          </h1>
          <p className="mt-1 text-xs uppercase tracking-[0.22em] text-[#C9A449]">
            Private Gold Jewellery Wholesale Platform
          </p>
        </div>

        {/* Mode Tabs */}
        <div className="mb-6 grid grid-cols-2 gap-2 rounded-xl bg-[#17171D] p-1 border border-[#25221A]">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
              mode === 'login'
                ? 'bg-[#D4AF37] text-[#0B0B0D]'
                : 'text-[#B8B1A4] hover:text-[#FAF7F0]'
            }`}
          >
            <Lock className="h-3.5 w-3.5" />
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
              mode === 'register'
                ? 'bg-[#D4AF37] text-[#0B0B0D]'
                : 'text-[#B8B1A4] hover:text-[#FAF7F0]'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            Register Retailer Shop
          </button>
        </div>

        {(error || authContextError) && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
            <span>{error || authContextError}</span>
          </div>
        )}

        {mode === 'login' ? (
          <>
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#B8B1A4]">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8D8577]" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@goldlink.demo"
                    className="w-full rounded-xl border border-[#2C281E] bg-[#18181E] py-3 pl-10 pr-4 text-sm text-[#FAF7F0] placeholder-[#6B6559] focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-[#B8B1A4]">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8D8577]" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-[#2C281E] bg-[#18181E] py-3 pl-10 pr-4 text-sm text-[#FAF7F0] placeholder-[#6B6559] focus:border-[#D4AF37] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-[#D4AF37] py-3 text-sm font-semibold tracking-wide text-[#0B0B0D] transition hover:bg-[#E5C65C] disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Signing In...' : 'Sign In'}
              </button>
            </form>

            {/* Predefined Demo Credentials */}
            <div className="mt-6 rounded-xl border border-[#27241C] bg-[#16161B] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C9A449] mb-3">
                Quick-Fill Demo Accounts
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => handleQuickFill(acc.email, acc.pass)}
                    className="rounded-lg border border-[#2E2A20] bg-[#1C1B21] p-2.5 text-left hover:border-[#D4AF37] transition cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-[#FAF7F0]">{acc.label}</p>
                    <p className="text-[10px] text-[#C9A449] truncate">{acc.email}</p>
                    <p className="text-[10px] text-[#8D8577] font-mono mt-0.5">{acc.pass}</p>
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : (
          <form onSubmit={handleRegister} className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                required
                placeholder="Owner Name *"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="rounded-xl border border-[#2C281E] bg-[#18181E] px-3.5 py-2.5 text-xs text-[#FAF7F0]"
              />
              <input
                required
                placeholder="Jewellery Shop Name *"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
                className="rounded-xl border border-[#2C281E] bg-[#18181E] px-3.5 py-2.5 text-xs text-[#FAF7F0]"
              />
              <input
                required
                placeholder="Mobile Number *"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                className="rounded-xl border border-[#2C281E] bg-[#18181E] px-3.5 py-2.5 text-xs text-[#FAF7F0]"
              />
              <input
                required
                type="email"
                placeholder="Shop Email *"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                className="rounded-xl border border-[#2C281E] bg-[#18181E] px-3.5 py-2.5 text-xs text-[#FAF7F0]"
              />
              <input
                required
                type="password"
                minLength={6}
                placeholder="Create Password *"
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                className="rounded-xl border border-[#2C281E] bg-[#18181E] px-3.5 py-2.5 text-xs text-[#FAF7F0]"
              />
              <input
                placeholder="GSTIN (optional)"
                value={gstin}
                onChange={(e) => setGstin(e.target.value.toUpperCase())}
                className="rounded-xl border border-[#2C281E] bg-[#18181E] px-3.5 py-2.5 font-mono text-xs text-[#FAF7F0]"
              />
            </div>

            <input
              required
              placeholder="Shop Address *"
              value={shopAddress}
              onChange={(e) => setShopAddress(e.target.value)}
              className="w-full rounded-xl border border-[#2C281E] bg-[#18181E] px-3.5 py-2.5 text-xs text-[#FAF7F0]"
            />

            <input
              required
              placeholder="Business Registration / Hallmark License Details *"
              value={businessReg}
              onChange={(e) => setBusinessReg(e.target.value)}
              className="w-full rounded-xl border border-[#2C281E] bg-[#18181E] px-3.5 py-2.5 text-xs text-[#FAF7F0]"
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#3A3426] bg-[#18181E] px-3 py-2.5 text-xs text-[#E8D28E] hover:border-[#D4AF37]">
                <Store className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                <span className="truncate">
                  {shopPhotoFile ? shopPhotoFile.name : 'Shop Photo (IndexedDB)'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setShopPhotoFile(e.target.files?.[0] || null)}
                  className="hidden"
                />
              </label>

              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#3A3426] bg-[#18181E] px-3 py-2.5 text-xs text-[#E8D28E] hover:border-[#D4AF37]">
                <UploadCloud className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                <span className="truncate">
                  {verificationFiles.length > 0
                    ? `${verificationFiles.length} KYC doc(s)`
                    : 'KYC Docs (IndexedDB)'}
                </span>
                <input
                  type="file"
                  multiple
                  accept="image/*,application/pdf"
                  onChange={(e) => setVerificationFiles(Array.from(e.target.files || []))}
                  className="hidden"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#D4AF37] py-3 text-sm font-semibold text-[#0B0B0D] hover:bg-[#E5C65C] disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Submitting Registration...' : 'Register for Wholesaler Verification'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
