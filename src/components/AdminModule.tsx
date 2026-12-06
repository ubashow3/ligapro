import React, { useState } from 'react';
import {
  Crown,
  KeyRound,
  Loader2,
  LogIn,
  LogOut,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import { LeagueAdminPanel } from './LeagueAdminPanel';
import { SystemAdminModule } from './SystemAdminModule';

export const AdminModule: React.FC = () => {
  const {
    role,
    systemAdmin,
    activeLeagueAdmin,
    loginWithCredentials,
    logoutUser,
    openAuthModal,
  } = useLeague();

  // Admin Login Form (when user isn't logged as admin)
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  // 1. Nível Máximo: Administrador Geral (vai direto pros dois administradores: Rede Social + Liga)
  if (role === 'admin_sistema') {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-24">
        <SystemAdminModule />
      </div>
    );
  }

  // 2. Nível Intermediário: Administrador da Liga (acesso somente ao Painel da Liga)
  if (role === 'admin_liga' && activeLeagueAdmin) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-24 space-y-5">
        <div className="bg-[#101713] border border-[#22c55e]/35 rounded-2xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#22c55e]/15 border border-[#22c55e]/30 text-[#22c55e] flex items-center justify-center shrink-0">
              <UserCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#22c55e] truncate">
                Administrador da Liga: {activeLeagueAdmin.nome}
              </p>
              <p className="text-xs text-slate-400">
                Nível exclusivo para campeonatos, clubes, árbitros, mesários e financeiro.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void logoutUser()}
            className="min-h-[40px] px-3.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-xs font-semibold text-rose-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sair do Painel</span>
          </button>
        </div>

        <LeagueAdminPanel />
      </div>
    );
  }

  // 3. Tela de Login Administrativo (para Administrador Geral ou Administrador da Liga)
  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loggingIn) return;
    setLoginError(null);
    setLoggingIn(true);
    try {
      await loginWithCredentials({ email: loginEmail, password: loginPassword });
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Erro ao entrar.');
    } finally {
      setLoggingIn(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 pb-24 space-y-6">
      <section className="bg-[#101713] border border-white/15 rounded-3xl p-6 sm:p-8 space-y-5">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#22c55e]/15 border border-[#22c55e]/35 text-[#22c55e] flex items-center justify-center shrink-0">
            <KeyRound className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
              Entrar na Administração
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Digite o e-mail e a senha do{' '}
              <strong className="text-[#22c55e]">Administrador Geral</strong> (para acessar
              Rede Social e Liga juntos) ou de um{' '}
              <strong className="text-white">Administrador da Liga</strong>.
            </p>
          </div>
        </div>

        {loginError && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-200">
            {loginError}
          </div>
        )}

        <form onSubmit={(e) => void handleAdminLogin(e)} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="admin-gate-email"
                className="block text-xs font-medium text-slate-300 mb-1"
              >
                E-mail Administrativo
              </label>
              <input
                id="admin-gate-email"
                type="text"
                inputMode="email"
                autoComplete="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder={systemAdmin?.email ?? 'admin@ligaubatuba.br'}
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22c55e]"
              />
            </div>

            <div>
              <label
                htmlFor="admin-gate-password"
                className="block text-xs font-medium text-slate-300 mb-1"
              >
                Senha ou PIN
              </label>
              <input
                id="admin-gate-password"
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Sua senha ou PIN"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22c55e]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="submit"
              disabled={loggingIn}
              className="w-full sm:w-auto min-h-[46px] px-6 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 text-sm font-bold inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {loggingIn ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <LogIn className="w-4 h-4" />
              )}
              <span>Entrar no Painel</span>
            </button>

            <button
              type="button"
              onClick={() =>
                openAuthModal(
                  'login',
                  'Use "Esqueci minha senha" para resgatar o acesso pelo e-mail cadastrado.'
                )
              }
              className="text-xs font-semibold text-[#22c55e] hover:underline cursor-pointer"
            >
              Esqueci minha senha / Resgatar por e-mail
            </button>
          </div>
        </form>

        <div className="pt-4 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-[#0B100D] border border-white/10 space-y-1">
            <p className="font-bold text-[#22c55e] flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5" />
              <span>Administrador Geral</span>
            </p>
            <p className="text-slate-400 leading-relaxed">
              {systemAdmin
                ? `Cadastrado na instalação (${systemAdmin.nome}). Ao entrar, vai direto para a Rede Social e o Painel da Liga.`
                : 'Configurado exclusivamente no ato da instalação no servidor.'}
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#0B100D] border border-white/10 space-y-1">
            <p className="font-bold text-white flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#22c55e]" />
              <span>Administrador da Liga</span>
            </p>
            <p className="text-slate-400 leading-relaxed">
              Criado pelo Administrador Geral para gerenciar exclusivamente campeonatos, clubes, súmulas e financeiro.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
