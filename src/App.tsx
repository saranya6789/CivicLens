import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ClipboardList,
  Compass,
  FilePlus2,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Plus,
  ShieldCheck,
  UserCircle2,
  X,
} from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import {
  fetchAdminReports,
  fetchMyReports,
  fetchMyStats,
  fetchReports,
  fetchStats,
  toggleConfirmation,
  verifyAdminAccess,
} from './lib/api.ts';
import type { CivicReport, CivicStats } from './types/civic.ts';
import { DashboardHome } from './components/DashboardHome.tsx';
import { CommunityBoard } from './components/CommunityBoard.tsx';
import { ReportForm } from './components/ReportForm.tsx';
import { ReportDetailModal } from './components/ReportDetailModal.tsx';
import { AdminConsole } from './components/AdminConsole.tsx';
import { ProfileView } from './components/ProfileView.tsx';
import {
  LoginSelectionPage,
  type SelectedPortal,
} from './components/LoginSelectionPage.tsx';
import { AccessDeniedView } from './components/AccessDeniedView.tsx';

type PortalMode = 'selection' | 'community' | 'admin' | 'access-denied';
type CommunityPage = 'dashboard' | 'board' | 'report' | 'mine' | 'profile';

function isAdminPathRequested(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.location.pathname === '/admin' ||
    window.location.pathname.startsWith('/admin/') ||
    window.location.hash === '#admin'
  );
}

function CivicLensShell() {
  const {
    user,
    loading: authLoading,
    authError,
    signInWithGoogle,
    signOutUser,
    refreshProfile,
    clearAuthError,
  } = useAuth();

  const [portalMode, setPortalMode] = useState<PortalMode>('selection');
  const [selectionInitialPortal, setSelectionInitialPortal] =
    useState<SelectedPortal>(() => (isAdminPathRequested() ? 'admin' : null));
  const [adminVerified, setAdminVerified] = useState(false);
  const [verifyingAdminRoute, setVerifyingAdminRoute] = useState(false);
  const [accessDeniedReason, setAccessDeniedReason] = useState<string | null>(
    null
  );

  const [page, setPage] = useState<CommunityPage>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Strictly separated data buckets: personal (myReports/myStats) vs public board vs admin
  const [publicReports, setPublicReports] = useState<CivicReport[]>([]);
  const [publicStats, setPublicStats] = useState<CivicStats | null>(null);
  const [myReports, setMyReports] = useState<CivicReport[]>([]);
  const [myStats, setMyStats] = useState<CivicStats | null>(null);
  const [adminReports, setAdminReports] = useState<CivicReport[]>([]);
  const [loadingReports, setLoadingReports] = useState(false);
  const [reportsError, setReportsError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [status, setStatus] = useState('All');
  const [selectedReport, setSelectedReport] = useState<{
    id: number;
    mineOnly: boolean;
  } | null>(null);

  const requestSeqRef = useRef(0);

  const clearAdminUrl = useCallback(() => {
    if (typeof window !== 'undefined' && isAdminPathRequested()) {
      window.history.replaceState({}, '', '/');
    }
  }, []);

  const enterAdminWithBackendCheck = useCallback(async () => {
    if (!user) {
      setAdminVerified(false);
      setSelectionInitialPortal('admin');
      setPortalMode('selection');
      return;
    }

    setVerifyingAdminRoute(true);
    setAccessDeniedReason(null);
    try {
      const verification = await verifyAdminAccess();
      if (verification.verified && verification.user.role === 'admin') {
        setAdminVerified(true);
        setPortalMode('admin');
        if (typeof window !== 'undefined' && window.location.hash !== '#admin') {
          window.history.replaceState({}, '', '/#admin');
        }
      } else {
        setAdminVerified(false);
        setAccessDeniedReason(
          'Access denied: Backend verification confirmed your account does not hold Administrator permissions.'
        );
        setPortalMode('access-denied');
      }
    } catch (err) {
      setAdminVerified(false);
      setAccessDeniedReason(
        err instanceof Error
          ? err.message
          : 'Administrator permissions verified by the backend are required to view the Admin Dashboard.'
      );
      setPortalMode('access-denied');
    } finally {
      setVerifyingAdminRoute(false);
    }
  }, [user]);

  // Enforce backend authorization when direct /admin or #admin URL is accessed
  useEffect(() => {
    if (authLoading) return;

    const handleLocationCheck = () => {
      if (isAdminPathRequested()) {
        if (!user) {
          setAdminVerified(false);
          setSelectionInitialPortal('admin');
          setPortalMode('selection');
        } else {
          void enterAdminWithBackendCheck();
        }
      }
    };

    handleLocationCheck();
    window.addEventListener('hashchange', handleLocationCheck);
    window.addEventListener('popstate', handleLocationCheck);
    return () => {
      window.removeEventListener('hashchange', handleLocationCheck);
      window.removeEventListener('popstate', handleLocationCheck);
    };
  }, [authLoading, user, enterAdminWithBackendCheck]);

  // Clear user-scoped report caches whenever authenticated user identity changes or signs out
  useEffect(() => {
    setMyReports([]);
    setMyStats(null);
    setSelectedReport(null);
    if (!user || user.role !== 'admin') {
      setAdminReports([]);
      setAdminVerified(false);
      if (portalMode === 'admin') {
        setAccessDeniedReason(
          'Your administrator session ended or lacks backend administrator permissions.'
        );
        setPortalMode(user ? 'access-denied' : 'selection');
      }
    }
  }, [user, portalMode]);

  const loadBoardData = useCallback(async () => {
    if (portalMode !== 'community' && portalMode !== 'admin') {
      return;
    }

    const reqId = ++requestSeqRef.current;
    setLoadingReports(true);
    setReportsError(null);

    try {
      if (portalMode === 'admin') {
        if (!user || user.role !== 'admin') {
          setAdminReports([]);
          setLoadingReports(false);
          return;
        }
        const [adminList, summary] = await Promise.all([
          fetchAdminReports(),
          fetchStats(),
        ]);
        if (requestSeqRef.current !== reqId) return;
        setAdminReports(adminList);
        setPublicStats(summary);
        return;
      }

      // Personal Dashboard and My Reports fetch strictly user-owned reports & stats from backend
      if (page === 'dashboard' || page === 'mine') {
        if (!user) {
          setMyReports([]);
          setMyStats(null);
          return;
        }
        const [ownedList, personalSummary] = await Promise.all([
          fetchMyReports(
            page === 'mine' ? { search, category, status } : {}
          ),
          fetchMyStats(),
        ]);
        if (requestSeqRef.current !== reqId) return;
        setMyReports(
          ownedList.filter((r) => r.isOwner || r.userId === user.id)
        );
        setMyStats(personalSummary);
        return;
      }

      // Public Community Board
      if (page === 'board') {
        const [reportList, summary] = await Promise.all([
          fetchReports({
            search,
            category,
            status,
          }),
          fetchStats(),
        ]);
        if (requestSeqRef.current !== reqId) return;
        setPublicReports(reportList);
        setPublicStats(summary);
      }
    } catch (err) {
      if (requestSeqRef.current !== reqId) return;
      setReportsError(
        err instanceof Error
          ? err.message
          : 'Unable to load CivicLens reports.'
      );
    } finally {
      if (requestSeqRef.current === reqId) {
        setLoadingReports(false);
      }
    }
  }, [portalMode, page, search, category, status, user]);

  useEffect(() => {
    if (!authLoading && (portalMode === 'community' || portalMode === 'admin')) {
      void loadBoardData();
    }
  }, [authLoading, portalMode, loadBoardData]);

  const handleToggleConfirm = async (reportId: number) => {
    if (!user) {
      setPage('profile');
      return;
    }
    try {
      const result = await toggleConfirmation(reportId);
      const patch = (list: CivicReport[]) =>
        list.map((r) =>
          r.id === reportId
            ? {
                ...r,
                viewerConfirmed: result.confirmed,
                confirmationsCount: result.confirmationsCount,
              }
            : r
        );
      setPublicReports(patch);
      setMyReports(patch);
    } catch (err) {
      setReportsError(
        err instanceof Error ? err.message : 'Unable to confirm issue.'
      );
    }
  };

  const handleEnterCommunity = () => {
    clearAdminUrl();
    setAccessDeniedReason(null);
    setMyReports([]);
    setMyStats(null);
    setPage('dashboard');
    setPortalMode('community');
    setMobileNavOpen(false);
  };

  const handleEnterAdmin = () => {
    setAccessDeniedReason(null);
    setAdminVerified(true);
    setPortalMode('admin');
    if (typeof window !== 'undefined' && window.location.hash !== '#admin') {
      window.history.replaceState({}, '', '/#admin');
    }
  };

  const handleReturnToLoginSelection = () => {
    clearAdminUrl();
    clearAuthError();
    setAccessDeniedReason(null);
    setSelectionInitialPortal(null);
    setPortalMode('selection');
    setMobileNavOpen(false);
  };

  const handleSignOut = async () => {
    clearAdminUrl();
    setAdminVerified(false);
    setAccessDeniedReason(null);
    setSelectionInitialPortal(null);
    setPublicReports([]);
    setPublicStats(null);
    setMyReports([]);
    setMyStats(null);
    setAdminReports([]);
    setSelectedReport(null);
    await signOutUser();
    setPortalMode('selection');
    setMobileNavOpen(false);
  };

  const navigateTo = (target: CommunityPage) => {
    if (target === 'mine' || target === 'dashboard') {
      setMyReports([]);
      setMyStats(null);
      setLoadingReports(true);
    }
    setPage(target);
    setMobileNavOpen(false);
  };

  if (authLoading || verifyingAdminRoute) {
    return (
      <div className="min-h-screen bg-[#f4f7fb] flex flex-col items-center justify-center gap-3 text-blue-950">
        <Loader2 className="w-6 h-6 animate-spin text-blue-700" />
        <p className="text-sm font-medium text-slate-600">
          {verifyingAdminRoute
            ? 'Verifying administrator permissions...'
            : 'Loading CivicLens...'}
        </p>
      </div>
    );
  }

  if (portalMode === 'access-denied') {
    return (
      <AccessDeniedView
        user={user}
        reason={accessDeniedReason}
        onReturnToLoginSelection={handleReturnToLoginSelection}
        onGoToCommunity={handleEnterCommunity}
        onSignOut={handleSignOut}
      />
    );
  }

  if (portalMode === 'selection') {
    return (
      <LoginSelectionPage
        user={user}
        authLoading={authLoading}
        authError={authError}
        initialPortal={selectionInitialPortal}
        onClearAuthError={clearAuthError}
        onSignIn={signInWithGoogle}
        onSignOut={handleSignOut}
        onEnterCommunity={handleEnterCommunity}
        onEnterAdmin={handleEnterAdmin}
      />
    );
  }

  // Separate Admin Portal Workspace — strictly requires backend-verified admin session
  if (portalMode === 'admin') {
    if (!user || user.role !== 'admin' || !adminVerified) {
      return (
        <AccessDeniedView
          user={user}
          reason="Administrator role must be verified by the CivicLens backend before accessing the Admin Dashboard."
          onReturnToLoginSelection={handleReturnToLoginSelection}
          onGoToCommunity={handleEnterCommunity}
          onSignOut={handleSignOut}
        />
      );
    }

    return (
      <div className="min-h-screen bg-[#f4f7fb] text-slate-900 flex flex-col">
        <header className="sticky top-0 z-20 h-16 bg-blue-950 text-white border-b border-blue-900 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-teal-500 text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-display text-base sm:text-lg font-bold text-white whitespace-nowrap">
                  CivicLens Admin
                </span>
                <span className="hidden sm:inline text-xs text-teal-300 font-medium whitespace-nowrap">
                  Verified Administrator Session
                </span>
              </div>
              <p className="text-[11px] text-blue-200 truncate">
                {user.displayName} · {user.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleReturnToLoginSelection}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-800 border border-blue-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Return to Login Selection</span>
              <span className="sm:hidden">Login Selection</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-100 bg-teal-700/80 hover:bg-teal-600 rounded-lg transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1200px] w-full mx-auto">
          <AdminConsole
            currentUser={user}
            reports={adminReports}
            stats={publicStats}
            loadingReports={loadingReports}
            onRefreshData={loadBoardData}
            onBackToCommunity={handleEnterCommunity}
            onReturnToLoginSelection={handleReturnToLoginSelection}
            onAdminUnauthorized={(msg) => {
              setAdminVerified(false);
              setAccessDeniedReason(msg);
              setPortalMode('access-denied');
            }}
          />
        </main>

        <footer className="border-t border-blue-100 bg-white px-4 sm:px-6 lg:px-8 py-4">
          <div className="max-w-[1200px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <p className="font-medium text-blue-900">
              CivicLens · Administrative Portal
            </p>
            <p>Backend-enforced administrator authorization</p>
          </div>
        </footer>
      </div>
    );
  }

  // Community Workspace (5 core navigation links + Return to Login Selection)
  const pageMeta: Record<CommunityPage, { title: string; subtitle: string }> = {
    dashboard: {
      title: 'Dashboard',
      subtitle: 'Your personal overview of issues you have reported',
    },
    board: {
      title: 'Community Board',
      subtitle: 'Browse, search, and filter community issue reports',
    },
    report: {
      title: 'Report an Issue',
      subtitle: 'Log a public maintenance or safety issue with photo evidence',
    },
    mine: {
      title: 'My Reports',
      subtitle: 'Track status updates on issues you have submitted',
    },
    profile: {
      title: 'Sign In / Profile',
      subtitle: 'Manage your CivicLens account and neighborhood settings',
    },
  };

  const mainNavItems: Array<{
    id: CommunityPage;
    label: string;
    icon: typeof LayoutDashboard;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'board', label: 'Community Board', icon: Compass },
    { id: 'report', label: 'Report an Issue', icon: FilePlus2 },
    { id: 'mine', label: 'My Reports', icon: ClipboardList },
    { id: 'profile', label: 'Sign In / Profile', icon: UserCircle2 },
  ];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-blue-950 text-white border-r border-blue-900">
      <div className="h-16 px-5 border-b border-blue-900/90 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={() => navigateTo('dashboard')}
          className="flex items-center gap-2.5 text-left focus:outline-none"
        >
          <span className="w-8 h-8 rounded-lg bg-teal-500 text-white flex items-center justify-center shrink-0 shadow-xs">
            <svg
              viewBox="0 0 24 24"
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              aria-hidden="true"
            >
              <circle cx="12" cy="11" r="4" />
              <path d="M12 2C7.58 2 4 5.58 4 10c0 5.25 8 12 8 12s8-6.75 8-12c0-4.42-3.58-8-8-8Z" />
            </svg>
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            CivicLens
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-blue-200 hover:bg-blue-900 hover:text-white"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Primary">
        {mainNavItems.map((item) => {
          const Icon = item.icon;
          const active = page === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateTo(item.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-blue-800 text-white font-semibold ring-1 ring-teal-400/50'
                  : 'text-blue-100/85 hover:bg-blue-900/80 hover:text-white'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  active ? 'text-teal-400' : 'text-blue-300'
                }`}
                aria-hidden="true"
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-blue-900/90 space-y-2.5 shrink-0">
        {user && (
          <button
            type="button"
            onClick={() => navigateTo('profile')}
            className="w-full flex items-center gap-3 p-2.5 rounded-lg bg-blue-900/60 hover:bg-blue-900 border border-blue-800/80 text-left transition-colors"
          >
            <div className="w-9 h-9 rounded-lg bg-teal-500 text-white flex items-center justify-center font-semibold text-sm shrink-0">
              {user.displayName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white truncate">
                {user.displayName}
              </p>
              <p className="text-xs text-teal-300 truncate">
                {user.role === 'admin' ? 'Administrator' : 'Community User'}
              </p>
            </div>
          </button>
        )}

        <button
          type="button"
          onClick={handleReturnToLoginSelection}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-blue-100 hover:text-white bg-blue-900/50 hover:bg-blue-900 border border-blue-800/80 rounded-lg transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to Login Selection</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f4f7fb] text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-blue-950/50"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">
            {renderSidebarContent()}
          </div>
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-xs border-b border-blue-100 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-blue-800 hover:bg-blue-50"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-blue-700 font-semibold whitespace-nowrap">
                CivicLens
              </span>
              <span className="hidden sm:inline text-blue-300" aria-hidden="true">
                /
              </span>
              <h1 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
                {pageMeta[page].title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleReturnToLoginSelection}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Login Selection</span>
            </button>

            {page !== 'report' && (
              <button
                type="button"
                onClick={() => navigateTo('report')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 shadow-xs"
              >
                <Plus className="w-4 h-4" />
                <span>Report an Issue</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1200px] w-full mx-auto">
          <div className="mb-5">
            <p className="text-sm text-slate-600">{pageMeta[page].subtitle}</p>
          </div>

          {page === 'dashboard' && (
            <>
              {!user ? (
                <div className="bg-white border border-blue-200 rounded-xl p-10 text-center max-w-lg mx-auto">
                  <h2 className="text-base font-bold text-slate-900">
                    Sign in to view your dashboard
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-500">
                    Track issues you have reported or browse the public
                    Community Board.
                  </p>
                  <div className="mt-5 flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => navigateTo('profile')}
                      className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateTo('board')}
                      className="px-5 py-2.5 text-sm font-semibold text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors"
                    >
                      Community Board
                    </button>
                  </div>
                </div>
              ) : (
                <DashboardHome
                  reports={myReports}
                  stats={myStats}
                  loading={loadingReports}
                  error={reportsError}
                  onSelectReport={(id) =>
                    setSelectedReport({ id, mineOnly: true })
                  }
                  onOpenReportForm={() => navigateTo('report')}
                  onOpenBoard={() => navigateTo('board')}
                  onRetry={() => void loadBoardData()}
                />
              )}
            </>
          )}

          {page === 'board' && (
            <CommunityBoard
              reports={publicReports}
              stats={publicStats}
              loading={loadingReports}
              error={reportsError}
              search={search}
              onSearchChange={setSearch}
              category={category}
              onCategoryChange={setCategory}
              status={status}
              onStatusChange={setStatus}
              onSelectReport={(id) =>
                setSelectedReport({ id, mineOnly: false })
              }
              onToggleConfirm={handleToggleConfirm}
              onOpenReportForm={() => navigateTo('report')}
              onRetry={() => void loadBoardData()}
            />
          )}

          {page === 'report' && (
            <ReportForm
              user={user}
              onSignIn={signInWithGoogle}
              onCreated={() => {
                void loadBoardData();
              }}
              onViewReport={(id) => {
                setSelectedReport({ id, mineOnly: true });
                navigateTo('mine');
              }}
            />
          )}

          {page === 'mine' && (
            <>
              {!user ? (
                <div className="bg-white border border-blue-200 rounded-xl p-10 text-center max-w-lg mx-auto">
                  <h2 className="text-base font-bold text-slate-900">
                    Sign in to track your reports
                  </h2>
                  <p className="mt-1.5 text-sm text-slate-500">
                    View all issues you have submitted and read status notes
                    posted by community administrators.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigateTo('profile')}
                    className="mt-5 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                  >
                    Go to Sign In / Profile
                  </button>
                </div>
              ) : (
                <CommunityBoard
                  reports={myReports}
                  stats={myStats}
                  loading={loadingReports}
                  error={reportsError}
                  search={search}
                  onSearchChange={setSearch}
                  category={category}
                  onCategoryChange={setCategory}
                  status={status}
                  onStatusChange={setStatus}
                  mineOnly
                  onSelectReport={(id) =>
                    setSelectedReport({ id, mineOnly: true })
                  }
                  onToggleConfirm={handleToggleConfirm}
                  onOpenReportForm={() => navigateTo('report')}
                  onRetry={() => void loadBoardData()}
                />
              )}
            </>
          )}

          {page === 'profile' && (
            <ProfileView
              user={user}
              authError={authError}
              onSignIn={signInWithGoogle}
              onSignOut={handleSignOut}
              onProfileSaved={refreshProfile}
              onOpenAdmin={
                user?.role === 'admin'
                  ? () => void enterAdminWithBackendCheck()
                  : undefined
              }
              onReturnToLoginSelection={handleReturnToLoginSelection}
            />
          )}
        </main>

        <footer className="border-t border-blue-100 bg-white px-4 sm:px-6 lg:px-8 py-4">
          <div className="max-w-[1200px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <p className="font-medium text-blue-900">
              CivicLens · Community Issue Reporting Platform
            </p>
            <p>Real-time community issue tracking</p>
          </div>
        </footer>
      </div>

      <ReportDetailModal
        reportId={selectedReport?.id ?? null}
        mineOnly={selectedReport?.mineOnly ?? false}
        user={user}
        onClose={() => setSelectedReport(null)}
        onSignIn={signInWithGoogle}
        onUpdated={() => void loadBoardData()}
        onDeleted={() => void loadBoardData()}
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <CivicLensShell />
    </AuthProvider>
  );
}
