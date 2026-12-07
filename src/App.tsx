import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import { AdminModule } from './components/AdminModule';
import { AuthGateScreen } from './components/AuthGateScreen';
import { AuthModal } from './components/AuthModal';
import { BottomNav } from './components/BottomNav';
import { ChampionshipsModule } from './components/ChampionshipsModule';
import { ClubPixPaymentModal } from './components/ClubPixPaymentModal';
import { ClubPortalView } from './components/ClubPortalView';
import { FeedModule } from './components/FeedModule';
import { MatchDetailModal } from './components/MatchDetailModal';
import { MatchPixPaymentModal } from './components/MatchPixPaymentModal';
import { ProfileModule } from './components/ProfileModule';
import { ServerInstallerView } from './components/ServerInstallerView';
import { SumulaModule } from './components/SumulaModule';
import { TopBar } from './components/TopBar';
import { LeagueProvider, useLeague } from './context/LeagueContext';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, errorMessage: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Erro na aplicação LigaPro Ubatuba:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#080C0A] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#101713] border border-white/15 rounded-2xl p-6 space-y-3 text-center">
            <h1 className="font-display text-2xl font-bold text-white">
              Algo deu errado ao carregar o LigaPro BR
            </h1>
            <p className="text-sm text-slate-400">{this.state.errorMessage}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-5 rounded-xl bg-[#22c55e] text-slate-950 text-sm font-bold cursor-pointer"
            >
              Recarregar aplicativo
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function AppShell() {
  const {
    activeTab,
    toastMessage,
    dbError,
    refreshAllData,
    activeClubPortalToken,
    isInstallerRoute,
    hasSystemAdmin,
    serverAdminStatusLoaded,
    supabaseStatus,
    currentUser,
  } = useLeague();

  if (!activeClubPortalToken && !currentUser && !serverAdminStatusLoaded) {
    return (
      <div className="min-h-screen bg-[#080C0A] text-slate-100 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <Loader2 className="w-7 h-7 animate-spin text-[#22c55e]" />
          <p className="text-xs sm:text-sm text-slate-400">
            Verificando instalação do servidor...
          </p>
        </div>
      </div>
    );
  }

  if (isInstallerRoute || (!hasSystemAdmin && !supabaseStatus.schemaReady && !currentUser)) {
    return (
      <>
        <ServerInstallerView />
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#14231B] border border-[#22c55e]/50 text-emerald-200 text-xs sm:text-sm font-medium shadow-xl flex items-center gap-2 max-w-[92vw]"
          >
            <CheckCircle2 className="w-4 h-4 text-[#22c55e] shrink-0" />
            <span className="truncate">{toastMessage}</span>
          </div>
        )}
      </>
    );
  }

  if (activeClubPortalToken) {
    return (
      <>
        <ClubPortalView />
        <ClubPixPaymentModal />
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#14231B] border border-[#22c55e]/50 text-emerald-200 text-xs sm:text-sm font-medium shadow-xl flex items-center gap-2 max-w-[92vw]"
          >
            <CheckCircle2 className="w-4 h-4 text-[#22c55e] shrink-0" />
            <span className="truncate">{toastMessage}</span>
          </div>
        )}
      </>
    );
  }

  if (!currentUser) {
    return (
      <>
        <AuthGateScreen />
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#14231B] border border-[#22c55e]/50 text-emerald-200 text-xs sm:text-sm font-medium shadow-xl flex items-center gap-2 max-w-[92vw]"
          >
            <CheckCircle2 className="w-4 h-4 text-[#22c55e] shrink-0" />
            <span className="truncate">{toastMessage}</span>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#080C0A] text-slate-100 flex flex-col">
      <TopBar />

      {dbError && (
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 pt-3">
          <div className="bg-rose-500/10 border border-rose-500/35 rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm text-rose-200">
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span className="truncate">Erro Supabase: {dbError}</span>
            </div>
            <button
              type="button"
              onClick={() => void refreshAllData()}
              className="px-3 py-1.5 rounded-lg bg-rose-500 text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              Tentar novamente
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {activeTab === 'feed' && <FeedModule />}
        {activeTab === 'campeonatos' && <ChampionshipsModule />}
        {activeTab === 'sumula' && <SumulaModule />}
        {activeTab === 'perfil' && <ProfileModule />}
        {activeTab === 'admin' && <AdminModule />}
      </main>

      <BottomNav />
      <MatchDetailModal />
      <MatchPixPaymentModal />
      <ClubPixPaymentModal />
      <AuthModal />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#14231B] border border-[#22c55e]/50 text-emerald-200 text-xs sm:text-sm font-medium shadow-xl flex items-center gap-2 max-w-[92vw]"
        >
          <CheckCircle2 className="w-4 h-4 text-[#22c55e] shrink-0" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <LeagueProvider>
        <AppShell />
      </LeagueProvider>
    </AppErrorBoundary>
  );
}
