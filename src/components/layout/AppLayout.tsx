import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowLeftRight,
  ChevronDown,
  ChevronRight,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  UserCircle,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/authContextValue';
import { useTheme } from '../../context/themeContextValue';
import { getDashboardRouteForRole, getNavigationSections } from '../../constants/navigation';
import { ROLE_METADATA, type WorkspaceRole } from '../../constants/roles';
import { PageTransition } from '../ui/Motion';
import { NotificationsMenu } from './NotificationsMenu';

const SIDEBAR_COLLAPSED_KEY = 'veridoxa_sidebar_collapsed';

function buildBreadcrumbs(
  pathname: string,
  navSections: ReturnType<typeof getNavigationSections>,
  roleShortLabel: string,
  dashboardHome: string,
) {
  if (pathname === '/profile') {
    return [
      { label: roleShortLabel, to: dashboardHome },
      { label: 'My Profile & Security' },
    ];
  }
  if (pathname.startsWith('/hr/employees/')) {
    return [
      { label: roleShortLabel, to: dashboardHome },
      { label: 'Employees', to: '/admin/users' },
      { label: 'Employee Profile' },
    ];
  }
  if (pathname.startsWith('/projects/')) {
    return [
      { label: roleShortLabel, to: dashboardHome },
      { label: 'Projects', to: '/projects' },
      { label: 'Project Detail' },
    ];
  }
  for (const sec of navSections) {
    const found = sec.items.find((it) => it.to === pathname);
    if (found) {
      return [
        { label: roleShortLabel, to: dashboardHome },
        ...(sec.title ? [{ label: sec.title }] : []),
        { label: found.label },
      ];
    }
  }
  return [{ label: roleShortLabel, to: dashboardHome }, { label: 'Workspace' }];
}

export function AppLayout() {
  const {
    user,
    logout,
    hasPermission,
    hasRole,
    activeRole,
    availableRoles,
    isRolePreview,
    setActiveRole,
  } = useAuth();
  const { roleTheme } = useTheme();
  const prefersReduced = useReducedMotion();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(
    () => window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true',
  );
  const [railExpandedByClick, setRailExpandedByClick] = useState(false);
  const [railHovered, setRailHovered] = useState(false);
  const [railTooltip, setRailTooltip] = useState<{ label: string; top: number } | null>(null);
  const isIconRailMode = roleTheme.sidebarStyle === 'icon-rail';
  const desktopCollapsed = isIconRailMode ? !(railExpandedByClick || railHovered) : collapsed;
  const [quickQuery, setQuickQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const navSections = useMemo(
    () => getNavigationSections(activeRole, { hasPermission, hasRole }),
    [activeRole, hasPermission, hasRole],
  );

  const activeRoleMeta = ROLE_METADATA[activeRole];
  const dashboardHome = getDashboardRouteForRole(activeRole);

  const searchableItems = useMemo(() => {
    const items = navSections.flatMap((sec) =>
      sec.items.map((item) => ({
        ...item,
        section: sec.title || 'Workspace',
      })),
    );
    items.push({
      to: '/profile',
      label: 'My Profile & Security',
      icon: UserCircle,
      visible: true,
      section: 'Account',
    });
    return items;
  }, [navSections]);

  const matchedQuickItems = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (!q) return searchableItems.slice(0, 6);
    return searchableItems.filter(
      (it) => it.label.toLowerCase().includes(q) || it.section.toLowerCase().includes(q),
    );
  }, [quickQuery, searchableItems]);

  const breadcrumbs = buildBreadcrumbs(
    location.pathname,
    navSections,
    activeRoleMeta.shortLabel,
    dashboardHome,
  );

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchRef.current && !searchRef.current.contains(target)) setSearchFocused(false);
      if (profileRef.current && !profileRef.current.contains(target)) setProfileOpen(false);
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        setSearchFocused(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const toggleCollapse = () => {
    if (isIconRailMode) {
      setRailExpandedByClick((prev) => !prev);
      return;
    }
    setCollapsed((prev) => {
      const next = !prev;
      window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      return next;
    });
  };

  const handleLogout = async () => {
    setProfileOpen(false);
    await logout();
    navigate('/login');
  };

  const handleRoleSwitch = (nextRole: WorkspaceRole) => {
    setActiveRole(nextRole);
    navigate(getDashboardRouteForRole(nextRole));
    setMobileOpen(false);
  };

  const initials = useMemo(() => {
    const parts = (user?.fullName || 'U').trim().split(/\s+/);
    return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || 'U';
  }, [user?.fullName]);

  const renderSidebarBody = (isCollapsed: boolean, onNavigate?: () => void) => (
    <div
      className="flex h-full flex-col border-r transition-colors"
      style={{
        backgroundColor: 'var(--sidebar-bg)',
        borderColor: 'var(--sidebar-border)',
        color: 'var(--sidebar-text)',
      }}
    >
      {/* Brand header */}
      <div
        className={`flex h-16 shrink-0 items-center border-b px-4 ${isCollapsed ? 'justify-center' : 'justify-between'
          }`}
        style={{ borderColor: 'var(--sidebar-border)' }}
      >
        {!isCollapsed ? (
          <div className="min-w-0">
            <div
              className="font-display truncate text-base font-bold tracking-tight"
              style={{ color: 'var(--sidebar-brand-text)' }}
            >
              Brave studio Lab
            </div>
            <div className="truncate text-[11px]" style={{ color: 'var(--sidebar-muted)' }}>
              {roleTheme.themeName}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (isIconRailMode) setRailExpandedByClick((prev) => !prev);
            }}
            aria-label={isIconRailMode ? 'Expand sidebar rail' : 'Brave studio Lab'}
            className="flex h-9 w-9 items-center justify-center rounded-xl font-display text-sm font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            style={{
              backgroundColor: 'var(--sidebar-active-bg)',
              color: 'var(--sidebar-active-text)',
            }}
            title={isIconRailMode ? 'Click to pin sidebar open' : 'Brave studio Lab'}
          >
            B
          </button>
        )}

        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            aria-label="Close navigation menu"
            className="sidebar-nav-link flex h-8 w-8 items-center justify-center rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 lg:hidden"
            style={{ color: 'var(--sidebar-text)' }}
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Multi-role switcher inside sidebar */}
      {availableRoles.length > 1 && !isCollapsed && (
        <div
          className="border-b px-3 py-3"
          style={{ borderColor: 'var(--sidebar-border)' }}
        >
          <label
            htmlFor="sidebar-role-switch"
            className="mb-1 flex items-center gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--sidebar-muted)' }}
          >
            <ArrowLeftRight className="h-3 w-3" />
            Switch Role Workspace
          </label>
          <select
            id="sidebar-role-switch"
            value={activeRole}
            onChange={(e) => handleRoleSwitch(e.target.value as WorkspaceRole)}
            className="w-full rounded-lg border px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            style={{
              backgroundColor: 'var(--sidebar-input-bg)',
              borderColor: 'var(--sidebar-input-border)',
              color: 'var(--sidebar-brand-text)',
            }}
          >
            {availableRoles.map((r) => (
              <option key={r} value={r} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">
                {ROLE_METADATA[r].label}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Navigation Sections */}
      <nav
        aria-label="Primary sidebar navigation"
        className="sidebar-scroll flex-1 space-y-5 overflow-y-auto px-3 py-4"
      >
        {navSections.map((section, idx) => (
          <div key={section.title || idx}>
            {section.title && !isCollapsed && (
              <div
                className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--sidebar-muted)' }}
              >
                {section.title}
              </div>
            )}
            <div className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    title={isCollapsed ? item.label : undefined}
                    aria-label={isCollapsed ? item.label : undefined}
                    onClick={onNavigate}
                    onMouseEnter={(e) => {
                      if (isCollapsed && isIconRailMode) {
                        const rect = e.currentTarget.getBoundingClientRect();
                        setRailTooltip({ label: item.label, top: rect.top + rect.height / 2 });
                      }
                    }}
                    onMouseLeave={() => {
                      if (railTooltip) setRailTooltip(null);
                    }}
                    className={({ isActive }) =>
                      `sidebar-nav-link flex items-center py-2.5 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                        isCollapsed ? 'justify-center px-2' : 'gap-3 px-3.5'
                      } ${isActive ? 'shadow-sm' : ''}`
                    }
                    style={({ isActive }) => ({
                      borderRadius: 'var(--sidebar-pill-radius)',
                      ...(isActive
                        ? {
                            backgroundColor: 'var(--sidebar-active-bg)',
                            color: 'var(--sidebar-active-text)',
                          }
                        : { color: 'var(--sidebar-text)' }),
                    })}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!isCollapsed && <span className="truncate">{item.label}</span>}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer User & Sign Out */}
      <div className="border-t p-3" style={{ borderColor: 'var(--sidebar-border)' }}>
        <NavLink
          to="/profile"
          title={isCollapsed ? `${user?.fullName} (${user?.employeeCode})` : undefined}
          onClick={onNavigate}
          className={({ isActive }) =>
            `sidebar-nav-link flex items-center py-2 text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
              isCollapsed ? 'justify-center px-2' : 'gap-3 px-3'
            } ${isActive ? 'shadow-sm' : ''}`
          }
          style={({ isActive }) => ({
            borderRadius: 'var(--sidebar-pill-radius)',
            ...(isActive
              ? {
                  backgroundColor: 'var(--sidebar-active-bg)',
                  color: 'var(--sidebar-active-text)',
                }
              : { color: 'var(--sidebar-text)' }),
          })}
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold leading-none" style={{ backgroundColor: 'var(--sidebar-active-bg)', color: 'var(--sidebar-active-text)' }}>
            {initials}
          </div>
          {!isCollapsed && (
            <div className="min-w-0 flex-1 leading-tight">
              <div className="truncate font-semibold">{user?.fullName}</div>
              <div className="mt-0.5 truncate text-xs opacity-75">
                {user?.employeeCode}
              </div>
            </div>
          )}
        </NavLink>
        <button
          type="button"
          onClick={handleLogout}
          title={isCollapsed ? 'Sign Out' : undefined}
          aria-label="Sign Out"
          className={`sidebar-logout-btn mt-1 flex w-full items-center py-2 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 ${
            isCollapsed ? 'justify-center px-2' : 'gap-3 px-3.5'
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!isCollapsed && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div
      className="flex h-screen overflow-hidden"
      style={{ backgroundColor: 'var(--surface-page)' }}
    >
      {/* Desktop Collapsible / Icon-Rail Sidebar */}
      <aside
        onMouseEnter={() => {
          if (isIconRailMode) {
            setRailHovered(true);
            setRailTooltip(null);
          }
        }}
        onMouseLeave={() => {
          if (isIconRailMode) {
            setRailHovered(false);
            setRailTooltip(null);
          }
        }}
        className={`relative hidden shrink-0 transition-[width] duration-200 lg:block ${
          desktopCollapsed ? 'w-20' : 'w-64'
        }`}
      >
        {renderSidebarBody(desktopCollapsed)}
        {isIconRailMode && desktopCollapsed && railTooltip && (
          <div
            role="tooltip"
            style={{ top: railTooltip.top }}
            className="pointer-events-none fixed left-[84px] z-50 -translate-y-1/2 whitespace-nowrap rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white shadow-lg"
          >
            {railTooltip.label}
          </div>
        )}
      </aside>

      {/* Mobile Drawer Sidebar */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={prefersReduced ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={prefersReduced ? undefined : { opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={prefersReduced ? false : { x: -264 }}
              animate={{ x: 0 }}
              exit={prefersReduced ? undefined : { x: -264 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="relative z-10 h-full w-64 shrink-0 shadow-2xl"
            >
              {renderSidebarBody(false, () => setMobileOpen(false))}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Bar */}
        <header
          className="z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 sm:px-6"
          style={{ backgroundColor: 'var(--surface-card)' }}
        >
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={toggleCollapse}
              aria-label={
                isIconRailMode
                  ? railExpandedByClick
                    ? 'Unpin sidebar rail'
                    : 'Pin sidebar expanded'
                  : collapsed
                    ? 'Expand sidebar'
                    : 'Collapse sidebar'
              }
              title={
                isIconRailMode
                  ? railExpandedByClick
                    ? 'Collapse rail'
                    : 'Pin rail open'
                  : collapsed
                    ? 'Expand sidebar'
                    : 'Collapse sidebar'
              }
              className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 lg:inline-flex"
            >
              {desktopCollapsed ? (
                <PanelLeftOpen className="h-5 w-5" />
              ) : (
                <PanelLeftClose className="h-5 w-5" />
              )}
            </button>

            {/* Quick Page Jump Search */}
            <div ref={searchRef} className="relative w-full max-w-xs sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                aria-label="Quick jump to page"
                placeholder="Jump to page..."
                value={quickQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setQuickQuery(e.target.value);
                  setSearchFocused(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && matchedQuickItems.length > 0) {
                    navigate(matchedQuickItems[0].to);
                    setQuickQuery('');
                    setSearchFocused(false);
                  }
                }}
                className="input-field h-9 py-1.5 pl-10 text-xs sm:text-sm"
              />
              {searchFocused && (
                <div className="absolute left-0 top-full z-30 mt-1.5 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
                  {matchedQuickItems.length === 0 ? (
                    <div className="px-3 py-3 text-xs text-slate-500">
                      No matching pages for your role.
                    </div>
                  ) : (
                    <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto">
                      {matchedQuickItems.map((item) => {
                        const Icon = item.icon;
                        return (
                          <li key={item.to}>
                            <button
                              type="button"
                              onClick={() => {
                                navigate(item.to);
                                setQuickQuery('');
                                setSearchFocused(false);
                              }}
                              className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-slate-50 focus:bg-slate-50 focus:outline-none"
                            >
                              <span className="flex items-center gap-2 font-semibold text-slate-800">
                                <Icon className="h-3.5 w-3.5 shrink-0 text-brand-700" />
                                {item.label}
                              </span>
                              <span className="text-[11px] text-slate-400">{item.section}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {availableRoles.length > 1 && (
              <div className="hidden items-center gap-1.5 md:flex">
                <span className="text-xs font-medium text-slate-500">Role:</span>
                <select
                  aria-label="Active role workspace"
                  value={activeRole}
                  onChange={(e) => handleRoleSwitch(e.target.value as WorkspaceRole)}
                  className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 focus:border-brand-600 focus:outline-none"
                >
                  {availableRoles.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_METADATA[r].label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Notifications Feed */}
            <NotificationsMenu key={user?.id ?? 'anon'} />

            {/* Profile Menu */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                aria-label="Open profile menu"
                aria-expanded={profileOpen}
                onClick={() => setProfileOpen((prev) => !prev)}
                className="flex h-9 items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 text-left text-xs transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
              >
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[11px] font-bold leading-none text-[var(--brand-on-primary)]">
                  {initials}
                </div>
                <div className="hidden max-w-[130px] leading-none sm:block">
                  <div className="truncate font-semibold text-slate-900">{user?.fullName}</div>
                </div>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 top-full z-30 mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
                  <div className="border-b border-slate-100 pb-2.5">
                    <div className="truncate text-sm font-bold text-slate-900">
                      {user?.fullName}
                    </div>
                    <div className="truncate text-xs text-slate-500">{user?.email}</div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${activeRoleMeta.badgeClass}`}
                      >
                        {activeRoleMeta.label}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600">
                        {user?.employeeCode}
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 space-y-1">
                    <Link
                      to="/profile"
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <UserCircle className="h-4 w-4 shrink-0" />
                      My Profile &amp; Security
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                    >
                      <LogOut className="h-4 w-4 shrink-0" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Breadcrumbs Bar */}
        <div
          className="flex shrink-0 items-center justify-between border-b border-slate-200/80 px-4 py-2 text-xs text-slate-500 sm:px-6 lg:px-8"
          style={{ backgroundColor: 'var(--surface-card)' }}
        >
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5">
            {breadcrumbs.map((crumb, idx) => (
              <span key={idx} className="inline-flex items-center gap-1.5">
                {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-slate-400" />}
                {crumb.to ? (
                  <Link
                    to={crumb.to}
                    className="font-medium text-slate-600 hover:text-brand-700"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span
                    className={
                      idx === breadcrumbs.length - 1 ? 'font-semibold text-slate-900' : ''
                    }
                  >
                    {crumb.label}
                  </span>
                )}
              </span>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            {isRolePreview && (
              <button
                type="button"
                onClick={() => handleRoleSwitch('ROLE_SUPER_ADMIN')}
                className="inline-flex items-center gap-1 rounded-full bg-brand-100 px-2.5 py-0.5 text-[11px] font-semibold text-brand-900 transition hover:bg-brand-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                title="Return to Super Admin workspace"
              >
                Preview: {activeRoleMeta.shortLabel} • Exit
              </button>
            )}
            <span className="hidden text-[11px] text-slate-500 sm:inline">
              {roleTheme.themeName}
            </span>
          </div>
        </div>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <PageTransition key={location.pathname}>
            <Outlet />
          </PageTransition>
        </main>
      </div>
    </div>
  );
}
