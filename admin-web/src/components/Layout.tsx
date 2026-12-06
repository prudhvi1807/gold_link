import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  ClipboardList,
  Crown,
  Gem,
  LayoutDashboard,
  LogOut,
  Menu,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sparkles,
  Store,
  User,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { localStore } from '../lib/localStore';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: string;
}

const WHOLESALER_NAV: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/retailers/requests', label: 'Approval Queue', icon: UserCheck, permission: 'view_retailers' },
  { to: '/retailers', label: 'Retailer Shops', icon: Store, permission: 'view_retailers' },
  { to: '/products', label: 'Jewellery Catalogue', icon: Gem },
  { to: '/orders', label: 'Order Management', icon: ClipboardList, permission: 'manage_orders' },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/staff', label: 'Staff & Permissions', icon: Users, permission: 'manage_staff' },
  { to: '/reports', label: 'Reports', icon: BarChart3, permission: 'view_reports' },
  { to: '/audit-logs', label: 'Audit Logs', icon: ShieldCheck, permission: 'view_audit_logs' },
  { to: '/settings', label: 'Settings', icon: Settings, permission: 'manage_settings' },
];

const RETAILER_NAV: NavItem[] = [
  { to: '/retailer', label: 'Catalogue & Browse', icon: Gem },
  { to: '/retailer/orders', label: 'My Orders & Tracking', icon: ClipboardList },
  { to: '/retailer/notifications', label: 'Notifications', icon: Bell },
  { to: '/retailer/profile', label: 'Shop Profile', icon: User },
];

export const Layout: React.FC = () => {
  const { user, logout, hasPermission } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const isRetailer = user?.roleType === 'RETAILER';
  const isApprovedRetailer = isRetailer && user?.retailer?.status === 'APPROVED';

  useEffect(() => {
    let active = true;
    const fetchUnread = async () => {
      try {
        const res = await apiRequest<{ unreadCount: number }>('/notifications?limit=1');
        if (active) setUnreadCount(res.unreadCount);
      } catch {
        // Ignore
      }
    };
    fetchUnread();
    const timer = setInterval(fetchUnread, 3000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [user?.id]);

  const visibleNav = isRetailer
    ? isApprovedRetailer
      ? RETAILER_NAV
      : [{ to: '/retailer', label: 'Verification Status', icon: UserCheck }]
    : WHOLESALER_NAV.filter((item) => {
        if (!item.permission) return true;
        if (item.to === '/orders') {
          return hasPermission('manage_orders') || hasPermission('update_delivery_status');
        }
        if (item.to === '/retailers/requests' || item.to === '/retailers') {
          return hasPermission('view_retailers') || hasPermission('manage_retailers');
        }
        return hasPermission(item.permission);
      });

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleResetDemo = async () => {
    if (!window.confirm('Reset all local demo data (retailers, products, orders, notifications) back to defaults?')) {
      return;
    }
    await localStore.resetDemoData();
    await logout();
    navigate('/login');
  };

  const notifTarget = isRetailer ? '/retailer/notifications' : '/notifications';

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#111115] border-r border-[#27241C]">
      <div>
        <div className="flex items-center gap-3 px-6 py-6 border-b border-[#27241C]">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#D4AF37]/40 bg-[#1B1811] text-[#D4AF37]">
            <Crown className="h-5 w-5" />
          </div>
          <div>
            <p className="font-display text-xl font-semibold tracking-wider text-[#FAF7F0]">
              GOLDLINK
            </p>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#C9A449]">
              {isRetailer ? 'Retailer Portal' : 'Private Wholesale'}
            </p>
          </div>
        </div>

        <nav className="mt-4 space-y-1 px-3">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/' || item.to === '/retailers' || item.to === '/retailer'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#1D1A12] text-[#E8D28E] border border-[#D4AF37]/30'
                      : 'text-[#B8B1A4] hover:bg-[#18181E] hover:text-[#FAF7F0] border border-transparent'
                  }`
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </span>
                {(item.to === '/notifications' || item.to === '/retailer/notifications') &&
                  unreadCount > 0 && (
                    <span className="rounded-full bg-[#D4AF37] px-2 py-0.5 text-[11px] font-semibold text-[#0B0B0D]">
                      {unreadCount}
                    </span>
                  )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[#27241C] p-4 space-y-2">
        <div className="rounded-lg bg-[#17171C] p-3 border border-[#24221C]">
          <p className="text-xs font-semibold text-[#FAF7F0] truncate">
            {isRetailer ? user?.retailer?.shopName || user?.displayName : user?.displayName}
          </p>
          <p className="text-[11px] text-[#9A9386] truncate">{user?.email || user?.phoneNumber}</p>
          <span className="mt-1.5 inline-block rounded bg-[#D4AF37]/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#D4AF37]">
            {user?.isSuperAdmin ? 'Super Admin' : user?.roleType}
          </span>
        </div>

        <button
          onClick={handleResetDemo}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#2D2A22] px-3 py-2 text-[11px] font-medium text-[#B8B1A4] hover:border-[#D4AF37]/50 hover:text-[#E8D28E] transition-colors cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Demo Data
        </button>

        <button
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#2D2A22] px-3 py-2 text-xs font-medium text-[#C8C1B4] hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300 transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          Switch Account / Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#0B0B0D] text-[#FAF7F0]">
      <aside className="hidden w-64 shrink-0 lg:block">{SidebarContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 shrink-0">{SidebarContent}</div>
          <div className="flex-1 bg-black/70" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      <div className="flex flex-1 flex-col min-w-0">
        <header className="flex h-16 items-center justify-between border-b border-[#22201A] bg-[#0E0E12]/95 px-4 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="rounded-lg border border-[#2A271E] p-2 text-[#D4AF37] lg:hidden"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/40 bg-[#1B1811] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#E8D28E]">
              <Sparkles className="h-3 w-3 text-[#D4AF37]" />
              DEMO MODE • Local Storage
            </span>
          </div>
          <div className="flex items-center gap-3">
            <NavLink
              to={notifTarget}
              className="relative rounded-lg border border-[#27241C] bg-[#141418] p-2 text-[#C8C1B4] hover:border-[#D4AF37]/40 hover:text-[#E8D28E]"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#D4AF37] text-[10px] font-bold text-[#0B0B0D]">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </NavLink>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
