import {
  BarChart3,
  BellRing,
  Kanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Settings,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import type { UserProfile } from '../types/crm';
import { AdminAvatar } from './AdminAvatar';

export type ActiveScreen =
  | 'dashboard'
  | 'leads'
  | 'lead-details'
  | 'customers'
  | 'finances'
  | 'activities'
  | 'reports'
  | 'settings';

interface HeaderProps {
  activeScreen: ActiveScreen;
  profile: UserProfile;
  onNavigate: (screen: ActiveScreen) => void;
  onAddLead: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: Array<{ id: ActiveScreen; label: string; icon: LucideIcon }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'leads', label: 'Leads', icon: Kanban },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'finances', label: 'Finances', icon: Wallet },
  { id: 'activities', label: 'Activities', icon: BellRing },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
];

export function Header({ activeScreen, profile, onNavigate, onAddLead, onSignOut }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setProfileDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isNavActive = (itemId: ActiveScreen) =>
    activeScreen === itemId || (itemId === 'leads' && activeScreen === 'lead-details');

  const handleSelect = (screen: ActiveScreen) => {
    onNavigate(screen);
    setMobileMenuOpen(false);
    setProfileDropdownOpen(false);
  };

  return (
    <header className="mirror-header sticky top-0 z-30 print:hidden">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-2 px-3 sm:h-16 sm:gap-6 sm:px-6 lg:gap-8 lg:px-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="font-display shrink-0 cursor-pointer whitespace-nowrap text-[16px] font-bold tracking-tight text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-4 sm:text-xl"
        >
          LeadConvert
        </button>

        {/* Zone 2: Desktop single-line nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden h-full shrink-0 items-center gap-4 xl:gap-6 lg:flex"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex h-full shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap border-b-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-4px] ${
                  active
                    ? 'border-[#16A34A] text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${active ? 'text-[#16A34A]' : 'text-slate-400'}`}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary action + Profile Avatar (Settings & Dropdown) + Mobile Menu Toggle */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onAddLead}
            aria-label="Add Lead"
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg bg-[#16A34A] px-2.5 py-1.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#15803D] focus-visible:outline-2 focus-visible:outline-offset-2 sm:min-h-[40px] sm:gap-1.5 sm:px-4 sm:py-2 sm:text-sm"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">Add</span>
            <span className="hidden sm:inline">Add Lead</span>
          </button>

          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setProfileDropdownOpen((prev) => !prev)}
              aria-label="Open profile menu"
              aria-expanded={profileDropdownOpen}
              title={`${profile.name} · ${profile.role}`}
              className={`cursor-pointer rounded-full transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 ${
                activeScreen === 'settings' || profileDropdownOpen
                  ? 'ring-2 ring-[#16A34A] ring-offset-2'
                  : ''
              }`}
            >
              <AdminAvatar src={profile.avatarUrl} name={profile.name} size="sm" />
            </button>

            {profileDropdownOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-slate-200/90 bg-white p-2 shadow-xl z-50">
                <div className="border-b border-slate-100 px-3 py-2.5">
                  <p className="truncate font-display text-sm font-bold text-slate-900">
                    {profile.name}
                  </p>
                  <p className="truncate text-xs text-slate-500">{profile.email}</p>
                </div>
                <div className="py-1">
                  <button
                    type="button"
                    onClick={() => handleSelect('settings')}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Settings className="h-4 w-4 text-slate-400" />
                    <span>Settings &amp; Profile</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileDropdownOpen(false);
                      onSignOut();
                    }}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-[#DC2626] hover:bg-red-50"
                  >
                    <LogOut className="h-4 w-4 text-[#DC2626]" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 lg:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-slate-200 bg-white px-4 pb-4 pt-2 shadow-lg lg:hidden"
        >
          <div className="mb-2 flex items-center gap-3 border-b border-slate-100 pb-3 pt-1">
            <AdminAvatar src={profile.avatarUrl} name={profile.name} size="md" />
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-semibold text-slate-900">
                {profile.name}
              </p>
              <p className="truncate text-xs text-slate-500">
                {profile.role} · {profile.businessName}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isNavActive(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`flex min-h-[44px] w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 text-left text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#F0FDF4] text-[#15803D]'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${active ? 'text-[#16A34A]' : 'text-slate-400'}`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => handleSelect('settings')}
              className={`flex min-h-[44px] w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 text-left text-sm font-medium transition-colors ${
                activeScreen === 'settings'
                  ? 'bg-[#F0FDF4] text-[#15803D]'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Settings
                className={`h-4 w-4 shrink-0 ${
                  activeScreen === 'settings' ? 'text-[#16A34A]' : 'text-slate-400'
                }`}
                aria-hidden="true"
              />
              <span>Settings &amp; Profile</span>
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
