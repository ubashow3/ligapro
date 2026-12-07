import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Crown,
  Database,
  Globe,
  Loader2,
  Lock,
  MailCheck,
  RefreshCw,
  Server,
} from 'lucide-react';
import { useLeague } from '../context/LeagueContext';

export const ServerInstallerView: React.FC = () => {
  const {
    hasSystemAdmin,
    systemAdmin,
    installSystemAdmin,
    exitInstallerRoute,
    leagueCity,
    leagueName,
    supabaseStatus,
    bootstrappingDb,
    bootstrapSupabaseNow,
    refreshSupabaseStatus,
    showToast,
  } = useLeague();

  const [cityInput, setCityInput] = useState(leagueCity);
  const [leagueNameInput, setLeagueNameInput] = useState(leagueName);
  const [brandTouched, setBrandTouched] = useState(false);

  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showFullInstallSql, setShowFullInstallSql] = useState(false);

  useEffect(() => {
    if (!brandTouched) {
      setCityInput(leagueCity);
      setLeagueNameInput(leagueName);
    }
  }, [brandTouched, leagueCity, leagueName]);

  if (hasSystemAdmin && systemAdmin) {
    return (
      <div className="min-h-screen bg-[#080C0A] text-slate-100 flex items-center justify-center px-4 py-10">
        <div className="max-w-md w-full bg-[#101713] border border-white/15 rounded-3xl p-6 sm:p-8 space-y-5 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#22c55e]/15 border border-[#22c55e]/35 text-[#22c55e] flex items-center justify-center">
            <Lock className="w-7 h-7" />
          </div>
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#22c55e]">
              Instalação Concluída
            </p>
            <h1 className="font-display text-2xl font-extrabold text-white">
              Servidor Já Configurado
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              O banco de dados e o Administrador Geral (
              <strong className="text-white">{systemAdmin.nome}</strong>) já foram configurados
              nesta instalação. Por segurança, o instalador e a criação do banco ficam bloqueados
              permanentemente.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <button
              type="button"
              onClick={() => exitInstallerRoute(true)}
              className="flex-1 min-h-[46px] rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 text-sm font-bold cursor-pointer"
            >
              Ir para Entrar
            </button>
            <button
              type="button"
              onClick={() => exitInstallerRoute(false)}
              className="min-h-[46px] px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-semibold text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Abrir Site</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    if (cityInput.trim().length < 2) {
      setErrorMsg('Informe o nome da cidade da liga (mínimo 2 caracteres).');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('As duas senhas digitadas não conferem.');
      return;
    }
    setSubmitting(true);
    try {
      await installSystemAdmin({
        nome,
        email,
        password,
        leagueCity: cityInput,
        leagueName: leagueNameInput,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erro ao concluir instalação no servidor.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080C0A] text-slate-100 flex items-center justify-center px-4 py-8 sm:py-10">
      <section className="max-w-2xl w-full bg-[#101713] border border-[#22c55e]/40 rounded-3xl p-5 sm:p-8 space-y-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#22c55e] text-slate-950 flex items-center justify-center shrink-0">
              <Server className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-bold text-[#22c55e] uppercase tracking-wide">
                Instalação Inicial do Sistema
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                Banco de Dados, Cidade e Administrador Geral
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Esta tela aparece apenas na primeira instalação. Após concluir, a estrutura do banco
                de dados e o Administrador Geral ficam bloqueados para evitar alterações acidentais
                no sistema em funcionamento.
              </p>
            </div>
          </div>

          {supabaseStatus.schemaReady && (
            <button
              type="button"
              onClick={() => exitInstallerRoute(true)}
              className="min-h-[40px] px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Voltar para Entrar</span>
            </button>
          )}
        </div>

        {/* Passo 1: Banco de Dados Supabase */}
        <div className="bg-[#0B100D] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                <Database className="w-4 h-4 text-[#22c55e]" />
                <span>1. Banco de Dados (Supabase)</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Crie o projeto no Supabase, preencha as credenciais nos <strong>Secrets</strong> do
                AI Studio e clique abaixo para gerar todas as tabelas e o bucket automaticamente.
              </p>
            </div>
            <span
              className={`px-3 py-1 rounded-xl text-[11px] font-bold shrink-0 ${
                supabaseStatus.schemaReady && supabaseStatus.bucketReady
                  ? 'bg-[#22c55e]/15 text-[#22c55e]'
                  : 'bg-amber-400/15 text-amber-300'
              }`}
            >
              {supabaseStatus.schemaReady
                ? `Banco Pronto (${supabaseStatus.tablesFound}/${supabaseStatus.totalTables} tabelas)`
                : `Estrutura Pendente (${supabaseStatus.tablesFound}/${supabaseStatus.totalTables})`}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[#101713] border border-white/10 space-y-1.5">
              <p className="font-bold text-white">Credenciais nos Secrets</p>
              <ul className="space-y-1.5 pt-0.5 text-slate-300">
                <li className="flex items-center justify-between gap-2">
                  <code className="text-[#22c55e] font-mono-num">SUPABASE_URL</code>
                  <span
                    className={
                      supabaseStatus.usingCustomSupabase
                        ? 'text-[#22c55e] font-bold'
                        : 'text-slate-400'
                    }
                  >
                    {supabaseStatus.usingCustomSupabase ? 'Customizado' : 'Padrão ativo'}
                  </span>
                </li>
                <li className="flex items-center justify-between gap-2">
                  <code className="text-[#22c55e] font-mono-num">SUPABASE_ANON_KEY</code>
                  <span
                    className={
                      supabaseStatus.usingCustomSupabase
                        ? 'text-[#22c55e] font-bold'
                        : 'text-slate-400'
                    }
                  >
                    {supabaseStatus.usingCustomSupabase ? 'Customizado' : 'Padrão ativo'}
                  </span>
                </li>
                <li className="flex items-center justify-between gap-2">
                  <code className="text-slate-200 font-mono-num">SUPABASE_DB_URL</code>
                  <span
                    className={
                      supabaseStatus.dbUrlConfigured
                        ? 'text-[#22c55e] font-bold'
                        : 'text-amber-300'
                    }
                  >
                    {supabaseStatus.dbUrlConfigured ? 'Configurado (Auto SQL)' : 'Para criação automática'}
                  </span>
                </li>
                <li className="flex items-center justify-between gap-2">
                  <code className="text-slate-200 font-mono-num">SUPABASE_SERVICE_ROLE_KEY</code>
                  <span
                    className={
                      supabaseStatus.serviceRoleConfigured
                        ? 'text-[#22c55e] font-bold'
                        : 'text-slate-400'
                    }
                  >
                    {supabaseStatus.serviceRoleConfigured ? 'Configurado' : 'Opcional (Bucket)'}
                  </span>
                </li>
              </ul>
            </div>

            <div className="p-3 rounded-xl bg-[#101713] border border-white/10 space-y-2.5">
              <p className="font-bold text-white">Status da Estrutura</p>
              <div className="space-y-1 text-slate-300">
                <p>
                  Tabelas criadas:{' '}
                  <strong className="text-white tabular-nums">
                    {supabaseStatus.tablesFound} de {supabaseStatus.totalTables}
                  </strong>
                </p>
                <p>
                  Bucket de imagens (<code>midia-liga</code>):{' '}
                  <strong
                    className={
                      supabaseStatus.bucketReady ? 'text-[#22c55e]' : 'text-amber-300'
                    }
                  >
                    {supabaseStatus.bucketReady ? 'Ativo e Público' : 'Pendente'}
                  </strong>
                </p>
                {supabaseStatus.supabaseUrl && (
                  <p className="text-[11px] text-slate-400 truncate">
                    Projeto: {supabaseStatus.supabaseUrl}
                  </p>
                )}
              </div>

              {supabaseStatus.lastError && (
                <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200">
                  {supabaseStatus.lastError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={bootstrappingDb}
                  onClick={() => void bootstrapSupabaseNow()}
                  className="min-h-[38px] px-3 rounded-lg bg-[#22c55e] hover:bg-emerald-400 text-slate-950 font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {bootstrappingDb ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Database className="w-3.5 h-3.5" />
                  )}
                  <span>Criar Estrutura no Banco Agora</span>
                </button>
                <button
                  type="button"
                  onClick={() => void refreshSupabaseStatus()}
                  className="min-h-[38px] px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Verificar</span>
                </button>
              </div>
            </div>
          </div>

          {supabaseStatus.sqlSnippet && (
            <div>
              <button
                type="button"
                onClick={() => setShowFullInstallSql((v) => !v)}
                className="text-xs font-semibold text-slate-400 hover:text-white underline underline-offset-4 cursor-pointer"
              >
                {showFullInstallSql
                  ? 'Ocultar script SQL completo de instalação'
                  : 'Ver ou copiar script SQL completo (caso prefira colar manualmente no SQL Editor do Supabase)'}
              </button>

              {showFullInstallSql && (
                <div className="mt-3 bg-[#080C0A] border border-white/10 rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-400">
                      SQL Completo (8 tabelas + políticas RLS + bucket midia-liga)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (!supabaseStatus.sqlSnippet) return;
                        void navigator.clipboard
                          .writeText(supabaseStatus.sqlSnippet)
                          .then(() => showToast('SQL completo copiado!'))
                          .catch(() => showToast('Selecione o bloco abaixo para copiar.'));
                      }}
                      className="min-h-[34px] px-3 rounded-lg bg-[#22c55e] text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar SQL</span>
                    </button>
                  </div>
                  <pre className="max-h-56 overflow-auto text-[11px] leading-relaxed text-emerald-200 font-mono-num">
                    {supabaseStatus.sqlSnippet}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
          {/* Passo 2: Cidade e Liga */}
          <div className="bg-[#0B100D] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-3">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#22c55e]" />
                <span>2. Cidade e Nome da Liga</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Define o título <strong>LigaPro {cityInput.trim() || leagueCity}</strong> no app.
                Esse nome poderá ser ajustado depois no Painel da Liga.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="server-install-city"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Nome da Cidade
                </label>
                <input
                  id="server-install-city"
                  type="text"
                  required
                  value={cityInput}
                  onChange={(e) => {
                    setBrandTouched(true);
                    setCityInput(e.target.value);
                  }}
                  placeholder="Ex: Ubatuba, Caraguatatuba"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#101713] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22c55e]"
                />
              </div>

              <div>
                <label
                  htmlFor="server-install-league-name"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Nome Oficial da Liga
                </label>
                <input
                  id="server-install-league-name"
                  type="text"
                  value={leagueNameInput}
                  onChange={(e) => {
                    setBrandTouched(true);
                    setLeagueNameInput(e.target.value);
                  }}
                  placeholder="Ex: Liga Municipal de Futebol"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#101713] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22c55e]"
                />
              </div>
            </div>
          </div>

          {/* Passo 3: Administrador Geral */}
          <div className="bg-[#0B100D] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-3.5">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#22c55e]" />
                <span>3. Cadastrar Administrador Geral</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Conta única com acesso total aos painéis. Após concluir esta etapa, esta tela de
                instalação é bloqueada.
              </p>
            </div>

            <div>
              <label
                htmlFor="server-install-name"
                className="block text-xs font-medium text-slate-300 mb-1"
              >
                Nome Completo do Administrador Geral
              </label>
              <input
                id="server-install-name"
                type="text"
                required
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex: Presidente da Liga / Gestor Responsável"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#101713] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22c55e]"
              />
            </div>

            <div>
              <label
                htmlFor="server-install-email"
                className="block text-xs font-medium text-slate-300 mb-1 flex items-center gap-1.5"
              >
                <MailCheck className="w-3.5 h-3.5 text-[#22c55e]" />
                <span>E-mail de Acesso e Recuperação de Senha</span>
              </label>
              <input
                id="server-install-email"
                type="text"
                inputMode="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@suacentral.com.br"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#101713] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22c55e]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="server-install-pass"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Senha (mín. 6 caracteres)
                </label>
                <input
                  id="server-install-pass"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Crie a senha"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#101713] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22c55e]"
                />
              </div>

              <div>
                <label
                  htmlFor="server-install-confirm"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Confirmar Senha
                </label>
                <input
                  id="server-install-confirm"
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repita a senha"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#101713] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22c55e]"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || bootstrappingDb}
            className="w-full min-h-[48px] rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {submitting || bootstrappingDb ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Crown className="w-4 h-4" />
            )}
            <span>Concluir Instalação no Servidor e Acessar Painéis</span>
          </button>
        </form>
      </section>
    </div>
  );
};
