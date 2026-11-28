import {
  Activity,
  CalendarCheck2,
  HelpCircle,
  Landmark,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { CurrencyCode, NavSection, UserProfile } from '../types';

interface SidebarProps {
  activeSection: NavSection;
  alertCount: number;
  profile: UserProfile | null;
  currency: CurrencyCode;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectSection: (section: NavSection) => void;
  onChangeCurrency: (currency: CurrencyCode) => void;
  onOpenGuide: () => void;
  onSignOut: () => void;
}

export function Sidebar({
  activeSection,
  alertCount,
  profile,
  currency,
  mobileOpen,
  onCloseMobile,
  onSelectSection,
  onChangeCurrency,
  onOpenGuide,
  onSignOut,
}: SidebarProps) {
  const navItems: {
    id: NavSection;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'loans', label: 'Loan Management', icon: Landmark },
    {
      id: 'payments',
      label: 'EMI Tracker',
      icon: CalendarCheck2,
      badge: alertCount > 0 ? alertCount : undefined,
    },
    { id: 'predictor', label: 'Risk Predictor', icon: Activity },
  ];

  const sidebarContent = (
    <div className="w-64 h-full bg-[#0F213E] text-white flex flex-col justify-between select-none">
      <div>
        {/* Brand Header */}
        <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-emerald-400/15 border border-emerald-400/30 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
            </div>
            <span className="text-base font-bold tracking-tight text-white whitespace-nowrap">
              EMI Guardian
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Primary Navigation" className="p-3.5 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectSection(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/25'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3 whitespace-nowrap">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-emerald-400' : 'text-slate-400'
                    }`}
                  />
                  {item.label}
                </span>
                {item.badge !== undefined && (
                  <span className="px-2 py-0.5 text-[11px] font-mono-num font-bold rounded-md bg-red-500 text-white">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Profile, Currency, Guide & Logout */}
      <div className="p-4 border-t border-white/10 space-y-3">
        <div>
          <label
            htmlFor="sidebar-currency"
            className="block text-[11px] font-medium text-slate-400 mb-1"
          >
            Display Currency
          </label>
          <select
            id="sidebar-currency"
            value={currency}
            onChange={(e) => onChangeCurrency(e.target.value as CurrencyCode)}
            className="w-full px-3 py-1.5 rounded-lg bg-white/10 border border-white/15 text-xs font-medium text-white focus:outline-none focus:ring-2 focus:ring-emerald-400/40"
          >
            <option value="INR" className="text-slate-900">INR (₹)</option>
            <option value="USD" className="text-slate-900">USD ($)</option>
            <option value="EUR" className="text-slate-900">EUR (€)</option>
            <option value="GBP" className="text-slate-900">GBP (£)</option>
          </select>
        </div>

        <button
          type="button"
          onClick={onOpenGuide}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
        >
          <HelpCircle className="w-4 h-4 text-emerald-400 shrink-0" />
          Firebase Setup &amp; Rules
        </button>

        <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-white truncate">
              {profile?.fullName || 'Account'}
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {profile?.email || ''}
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            title="Sign Out"
            aria-label="Sign Out"
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Static Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-50 h-full">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
}
