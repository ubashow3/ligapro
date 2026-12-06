import React from 'react';
import {
  ClipboardList,
  Crown,
  LogIn,
  LogOut,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import { UserRole } from '../types/league';

const ROLE_LABEL: Record<UserRole, string> = {
  torcedor: 'Torcedor',
  mesario: 'Mesário',
  admin_liga: 'Admin da Liga',
  admin_sistema: 'Administrador Geral',
};

export const TopBar: React.FC = () => {
  const {
    role,
    currentUser,
    leagueCity,
    openAuthModal,
    logoutUser,
    setActiveTab,
  } = useLeague();

  const isAdmin = role === 'admin_sistema' || role === 'admin_liga';

  return (
    <header className="sticky top-0 z-30 h-14 bg-[#080C0A]/92 backdrop-blur-md border-b border-white/10">
      <div className="max-w-7xl mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
        <button
          type="button"
          onClick={() => setActiveTab('feed')}
          className="font-display text-lg sm:text-2xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          LigaPro <span className="text-[#22c55e]">{leagueCity}</span>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          {currentUser ? (
            <div className="flex items-center gap-1.5 sm:gap-2">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setActiveTab('admin')}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#22c55e]/15 border border-[#22c55e]/40 text-[#22c55e] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#22c55e]/25 whitespace-nowrap cursor-pointer"
                >
                  {role === 'admin_sistema' ? (
                    <Crown className="w-3.5 h-3.5" />
                  ) : (
                    <ShieldCheck className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden sm:inline">
                    {role === 'admin_sistema' ? 'Painel Geral' : 'Painel da Liga'}
                  </span>
                </button>
              )}

              {role === 'mesario' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('sumula')}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#22c55e]/15 border border-[#22c55e]/40 text-[#22c55e] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <ClipboardList className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Súmula</span>
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  setActiveTab(isAdmin ? 'admin' : role === 'mesario' ? 'sumula' : 'perfil')
                }
                className="min-h-[38px] px-2.5 sm:px-3 py-1 rounded-xl bg-[#101713] border border-white/10 hover:border-[#22c55e]/50 flex items-center gap-2 cursor-pointer"
              >
                <span className="w-6 h-6 rounded-full bg-[#22c55e]/20 text-[#22c55e] font-bold text-[11px] flex items-center justify-center shrink-0">
                  {currentUser.nome.slice(0, 2).toUpperCase()}
                </span>
                <span className="text-left leading-tight hidden sm:block">
                  <span className="block text-xs font-bold text-white max-w-[130px] truncate">
                    {currentUser.nome}
                  </span>
                  <span className="block text-[10px] text-[#22c55e] font-medium">
                    {ROLE_LABEL[role]}
                  </span>
                </span>
                <span className="sm:hidden text-xs font-bold text-white max-w-[90px] truncate">
                  {currentUser.nome}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void logoutUser()}
                className="min-h-[38px] min-w-[38px] px-2.5 rounded-xl bg-white/5 hover:bg-rose-500/15 border border-white/10 text-slate-300 hover:text-rose-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                aria-label="Sair"
                title="Sair da conta"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Sair</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#101713] border border-white/15 hover:border-[#22c55e]/50 text-xs font-semibold text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-[#22c55e]" />
                <span>Entrar</span>
              </button>

              <button
                type="button"
                onClick={() => openAuthModal('register')}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Cadastrar</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
