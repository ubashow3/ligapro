import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ImagePlus,
  KeyRound,
  Loader2,
  LogIn,
  Mail,
  Star,
  Store,
  UserPlus,
  X,
} from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import { BUSINESS_SEGMENTS } from '../lib/feedAlgorithm';
import { compressImageClientSide } from '../lib/imageCompression';
import { formatPhoneBR } from '../lib/ligaFullUtils';
import { TeamCrest } from './TeamCrest';

interface AuthCardProps {
  isGatePage?: boolean;
}

export const AuthCard: React.FC<AuthCardProps> = ({ isGatePage = false }) => {
  const {
    authModalOpen,
    authModalMode,
    authModalRegisterCategory,
    authPromptReason,
    closeAuthModal,
    times,
    atletas,
    perfis,
    ligaMeta,
    leagueCity,
    getTimeById,
    registerUser,
    loginWithCredentials,
    loginWithDemoFan,
    requestPasswordRecovery,
    confirmPasswordRecovery,
    hasSystemAdmin,
    openInstallerRoute,
  } = useLeague();

  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>(
    isGatePage ? 'login' : authModalMode
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Forgot Password / Recovery state
  const [forgotEmail, setForgotEmail] = useState('');
  const [recoveryInfo, setRecoveryInfo] = useState<{
    maskedEmail: string;
    recoveryCodePreview: string;
    accountLabel: string;
  } | null>(null);
  const [recoveryCode, setRecoveryCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  // Register state
  const [accountCategory, setAccountCategory] = useState<'torcedor' | 'empresa'>('torcedor');
  const [regNome, setRegNome] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [bizSegmento, setBizSegmento] = useState<string>(BUSINESS_SEGMENTS[0]);
  const [bizCidade, setBizCidade] = useState(leagueCity);
  const [bizWhatsapp, setBizWhatsapp] = useState('');
  const [bizInstagram, setBizInstagram] = useState('');
  const [bizPromo, setBizPromo] = useState('');
  const [selectedTeamIds, setSelectedTeamIds] = useState<string[]>([]);
  const [selectedAthleteIds, setSelectedAthleteIds] = useState<string[]>([]);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [compressionNote, setCompressionNote] = useState<string | null>(null);

  useEffect(() => {
    if (isGatePage || authModalOpen) {
      if (!isGatePage) {
        setMode(authModalMode);
        setAccountCategory(authModalRegisterCategory);
      }
      setErrorMsg(null);
      setRecoveryInfo(null);
      setRecoveryCode('');
      setNewPassword('');
      setConfirmNewPassword('');
      if (selectedTeamIds.length === 0 && times[0]) {
        setSelectedTeamIds([times[0].id]);
      }
    }
  }, [
    authModalMode,
    authModalOpen,
    authModalRegisterCategory,
    isGatePage,
    selectedTeamIds.length,
    times,
  ]);

  const sampleFans = perfis.filter((p) => p.tipo === 'torcedor').slice(0, 3);

  const selectSingleTeam = (teamId: string) => {
    setSelectedTeamIds((prev) => (prev.includes(teamId) ? [] : [teamId]));
  };

  const toggleAthlete = (atletaId: string) => {
    setSelectedAthleteIds((prev) =>
      prev.includes(atletaId)
        ? prev.filter((id) => id !== atletaId)
        : [...prev, atletaId]
    );
  };

  const prioritizedAthletes = [...atletas].sort((a, b) => {
    const aIn = a.time_id && selectedTeamIds.includes(a.time_id) ? 1 : 0;
    const bIn = b.time_id && selectedTeamIds.includes(b.time_id) ? 1 : 0;
    if (aIn !== bIn) return bIn - aIn;
    return b.gols - a.gols;
  });

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarFile(file);
    try {
      const result = await compressImageClientSide(file, 1080, 0.7);
      setAvatarPreview(URL.createObjectURL(result.file));
      setCompressionNote(
        `Avatar otimizado: ${Math.round(result.originalBytes / 1024)} KB → ${Math.round(
          result.compressedBytes / 1024
        )} KB`
      );
    } catch {
      setCompressionNote(null);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await loginWithCredentials({ email: loginEmail, password: loginPassword });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao entrar.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await registerUser({
        nome: regNome,
        email: regEmail,
        password: regPassword,
        favoriteTeamIds:
          accountCategory === 'empresa' ? selectedTeamIds.slice(0, 1) : selectedTeamIds.slice(0, 1),
        favoriteAthleteIds: accountCategory === 'empresa' ? [] : selectedAthleteIds,
        avatarFile,
        accountCategory,
        businessInfo:
          accountCategory === 'empresa'
            ? {
                nomeFantasia: regNome,
                segmento: bizSegmento,
                cidade: bizCidade,
                whatsapp: bizWhatsapp,
                instagram: bizInstagram,
                promocaoDestaque: bizPromo,
              }
            : undefined,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao criar conta.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecoveryRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const result = await requestPasswordRecovery(forgotEmail);
      setRecoveryInfo(result);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erro ao solicitar recuperação de senha.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecoveryConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    if (newPassword !== confirmNewPassword) {
      setErrorMsg('As duas novas senhas não conferem.');
      return;
    }
    setSubmitting(true);
    try {
      await confirmPasswordRecovery({
        email: forgotEmail,
        code: recoveryCode,
        newPassword,
      });
      setLoginEmail(forgotEmail.trim().toLowerCase());
      setLoginPassword('');
      setRecoveryInfo(null);
      setRecoveryCode('');
      setNewPassword('');
      setConfirmNewPassword('');
      setMode('login');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Não foi possível redefinir a senha.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={
        isGatePage
          ? 'w-full bg-[#101713] border border-white/15 rounded-3xl p-5 sm:p-6 space-y-4 shadow-2xl'
          : 'w-full sm:max-w-lg bg-[#101713] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[92vh] overflow-y-auto'
      }
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">
            {mode === 'forgot'
              ? 'Resgatar Senha'
              : mode === 'login'
              ? 'Entrar na Rede Social'
              : 'Cadastrar na Rede Social'}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {mode === 'forgot'
              ? 'Informe o e-mail cadastrado (Administrador Geral, Liga ou Torcedor) para redefinir sua senha.'
              : authPromptReason ??
                (mode === 'login'
                  ? 'Use seu e-mail e senha (Torcedor, Administrador Geral, Admin da Liga ou Mesário).'
                  : 'Escolha 1 time do coração e vire fã de quantos jogadores quiser. Jogadores cadastrados nos clubes também devem se cadastrar aqui para participar da rede social.')}
          </p>
        </div>
        {!isGatePage && (
          <button
            type="button"
            onClick={closeAuthModal}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white cursor-pointer shrink-0"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

        {/* Mode Switcher */}
        {mode !== 'forgot' && (
          <div
            className="grid grid-cols-2 gap-1.5 p-1 bg-[#0B100D] border border-white/10 rounded-2xl"
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setErrorMsg(null);
              }}
              className={`min-h-[42px] px-3 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                mode === 'login'
                  ? 'bg-[#22c55e] text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <LogIn className="w-4 h-4" />
              <span>Já tenho conta</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              onClick={() => {
                setMode('register');
                setErrorMsg(null);
              }}
              className={`min-h-[42px] px-3 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                mode === 'register'
                  ? 'bg-[#22c55e] text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              <span>Quero me cadastrar</span>
            </button>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}

        {mode === 'forgot' ? (
          <div className="space-y-4">
            {!recoveryInfo ? (
              <form onSubmit={(e) => void handleRecoveryRequest(e)} className="space-y-3">
                <div>
                  <label
                    htmlFor="auth-forgot-email"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    E-mail cadastrado
                  </label>
                  <input
                    id="auth-forgot-email"
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="seuemail@exemplo.com"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22c55e]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[46px] rounded-xl bg-[#22c55e] text-slate-950 text-sm font-bold flex items-center justify-center gap-2 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Mail className="w-4 h-4" />
                  )}
                  <span>Enviar Código de Resgate</span>
                </button>
              </form>
            ) : (
              <form onSubmit={(e) => void handleRecoveryConfirm(e)} className="space-y-3">
                <div className="p-3.5 rounded-xl bg-[#0B100D] border border-[#22c55e]/35 space-y-1.5 text-xs">
                  <p className="font-bold text-[#22c55e]">
                    Conta localizada: {recoveryInfo.accountLabel}
                  </p>
                  <p className="text-slate-300">
                    Enviamos a recuperação para{' '}
                    <strong className="text-white">{recoveryInfo.maskedEmail}</strong>. Caso o
                    servidor esteja sem SMTP externo configurado, utilize o código de verificação
                    temporário:{' '}
                    <strong className="text-[#22c55e] tracking-widest font-mono">
                      {recoveryInfo.recoveryCodePreview}
                    </strong>
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="auth-recovery-code"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    Código de Verificação (6 dígitos)
                  </label>
                  <input
                    id="auth-recovery-code"
                    type="text"
                    required
                    value={recoveryCode}
                    onChange={(e) => setRecoveryCode(e.target.value)}
                    placeholder="Digite o código de 6 dígitos"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white font-mono tracking-widest placeholder:text-slate-500 focus:outline-none focus:border-[#22c55e]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="auth-new-password"
                      className="block text-xs font-medium text-slate-300 mb-1"
                    >
                      Nova Senha
                    </label>
                    <input
                      id="auth-new-password"
                      type="password"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Mín. 6 caracteres"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22c55e]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="auth-confirm-new-password"
                      className="block text-xs font-medium text-slate-300 mb-1"
                    >
                      Confirmar Nova Senha
                    </label>
                    <input
                      id="auth-confirm-new-password"
                      type="password"
                      required
                      minLength={6}
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Repita a nova senha"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22c55e]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[46px] rounded-xl bg-[#22c55e] text-slate-950 text-sm font-bold flex items-center justify-center gap-2 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <KeyRound className="w-4 h-4" />
                  )}
                  <span>Salvar Nova Senha e Voltar ao Login</span>
                </button>
              </form>
            )}

            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg(null);
                setRecoveryInfo(null);
              }}
              className="w-full min-h-[40px] rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-300 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Voltar para Entrar</span>
            </button>
          </div>
        ) : mode === 'login' ? (
          <div className="space-y-4">
            <form onSubmit={(e) => void handleLoginSubmit(e)} className="space-y-3">
              <div>
                <label
                  htmlFor="auth-login-email"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  E-mail
                </label>
                <input
                  id="auth-login-email"
                  type="text"
                  inputMode="email"
                  autoComplete="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="seuemail@exemplo.com"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22c55e]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="auth-login-password"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Senha ou PIN
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotEmail(loginEmail);
                      setRecoveryInfo(null);
                      setErrorMsg(null);
                      setMode('forgot');
                    }}
                    className="text-[11px] font-semibold text-[#22c55e] hover:underline cursor-pointer"
                  >
                    Esqueci minha senha
                  </button>
                </div>
                <input
                  id="auth-login-password"
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Sua senha"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22c55e]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[46px] rounded-xl bg-[#22c55e] text-slate-950 text-sm font-bold flex items-center justify-center gap-2 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Entrar</span>
              </button>
            </form>

            {!hasSystemAdmin && (
              <div className="pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={openInstallerRoute}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B100D] hover:bg-white/5 border border-white/10 text-xs font-semibold text-slate-300 hover:text-[#22c55e] transition-colors cursor-pointer"
                >
                  Primeiro acesso no servidor? Configurar Administrador Geral
                </button>
              </div>
            )}

            {!isGatePage && sampleFans.length > 0 && (
              <div className="pt-3 border-t border-white/10 space-y-2.5">
                <p className="text-xs font-medium text-slate-400">
                  Ou entre rapidamente com um torcedor de exemplo para testar:
                </p>
                <div className="space-y-2">
                  {sampleFans.map((fan) => {
                    const fav = getTimeById(fan.time_favorito_id);
                    return (
                      <button
                        key={fan.id}
                        type="button"
                        onClick={() => loginWithDemoFan(fan.id)}
                        className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0B100D] border border-white/10 hover:border-[#22c55e]/60 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white truncate">{fan.nome}</p>
                          <p className="text-[11px] text-slate-400 truncate">{fan.email}</p>
                        </div>
                        {fav && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <TeamCrest team={fav} size="xs" />
                            <span className="text-xs font-semibold text-[#22c55e]">
                              {fav.sigla}
                            </span>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={(e) => void handleRegisterSubmit(e)} className="space-y-3.5">
            {/* Account Category Switch: Torcedor/Atleta vs Empresa / Loja Esportiva */}
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-slate-300">
                Tipo de Perfil na Rede Social
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAccountCategory('torcedor');
                    setErrorMsg(null);
                  }}
                  className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    accountCategory === 'torcedor'
                      ? 'bg-[#22c55e]/15 border-[#22c55e] text-white'
                      : 'bg-[#0B100D] border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <UserPlus className="w-4 h-4 text-[#22c55e]" />
                  <span>Torcedor / Atleta</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAccountCategory('empresa');
                    setErrorMsg(null);
                  }}
                  className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    accountCategory === 'empresa'
                      ? 'bg-amber-400/15 border-amber-400 text-amber-100'
                      : 'bg-[#0B100D] border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <Store className="w-4 h-4 text-amber-300" />
                  <span>Loja / Materiais Esportivos</span>
                </button>
              </div>
            </div>

            {accountCategory === 'empresa' && (
              <div className="p-3 rounded-xl bg-amber-400/10 border border-amber-400/30 text-xs text-amber-100 leading-relaxed">
                Cadastre sua loja de materiais esportivos, uniformes, chuteiras ou comércio parceiro para divulgar ofertas e aparecer nas chamadas do Feed.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="auth-reg-name"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  {accountCategory === 'empresa' ? 'Nome da Loja / Empresa' : 'Nome ou Apelido'}
                </label>
                <input
                  id="auth-reg-name"
                  type="text"
                  required
                  value={regNome}
                  onChange={(e) => setRegNome(e.target.value)}
                  placeholder={
                    accountCategory === 'empresa'
                      ? `Ex: ${leagueCity} Sport Center`
                      : `Ex: Lucas (${leagueCity})`
                  }
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22c55e]"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-reg-email"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  E-mail
                </label>
                <input
                  id="auth-reg-email"
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="contato@sualoja.com.br"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22c55e]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div>
                <label
                  htmlFor="auth-reg-password"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Senha (mín. 6 caracteres)
                </label>
                <input
                  id="auth-reg-password"
                  type="password"
                  required
                  minLength={6}
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Crie uma senha"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22c55e]"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-reg-avatar"
                  className="min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-dashed border-white/20 hover:border-[#22c55e]/60 flex items-center gap-2 text-xs text-slate-300 cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4 text-[#22c55e] shrink-0" />
                  <span className="truncate">
                    {avatarFile
                      ? avatarFile.name
                      : accountCategory === 'empresa'
                      ? 'Logo da loja (opcional)'
                      : 'Foto de perfil (opcional)'}
                  </span>
                  <input
                    id="auth-reg-avatar"
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleAvatarChange(e)}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {avatarPreview && (
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#0B100D] border border-white/10">
                <img
                  src={avatarPreview}
                  alt="Prévia do avatar"
                  className="w-10 h-10 rounded-lg object-cover shrink-0"
                />
                <span className="text-xs text-[#22c55e] truncate">
                  {compressionNote ?? 'Foto pronta'}
                </span>
              </div>
            )}

            {accountCategory === 'empresa' ? (
              <div className="space-y-3 pt-1 border-t border-white/10">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="auth-biz-segmento"
                      className="block text-xs font-medium text-slate-300 mb-1"
                    >
                      Segmento Esportivo
                    </label>
                    <select
                      id="auth-biz-segmento"
                      value={bizSegmento}
                      onChange={(e) => setBizSegmento(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-xs sm:text-sm text-white"
                    >
                      {BUSINESS_SEGMENTS.map((seg) => (
                        <option key={seg} value={seg}>
                          {seg}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="auth-biz-whatsapp"
                      className="block text-xs font-medium text-slate-300 mb-1"
                    >
                      WhatsApp Comercial
                    </label>
                    <input
                      id="auth-biz-whatsapp"
                      type="tel"
                      value={bizWhatsapp}
                      onChange={(e) => setBizWhatsapp(formatPhoneBR(e.target.value))}
                      placeholder="(12) 99999-9999"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white placeholder:text-slate-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="auth-biz-instagram"
                      className="block text-xs font-medium text-slate-300 mb-1"
                    >
                      Instagram da Loja (opcional)
                    </label>
                    <input
                      id="auth-biz-instagram"
                      type="text"
                      value={bizInstagram}
                      onChange={(e) => setBizInstagram(e.target.value)}
                      placeholder="@sualojaubatuba"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white placeholder:text-slate-500"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="auth-biz-cidade"
                      className="block text-xs font-medium text-slate-300 mb-1"
                    >
                      Cidade / Bairro
                    </label>
                    <input
                      id="auth-biz-cidade"
                      type="text"
                      value={bizCidade}
                      onChange={(e) => setBizCidade(e.target.value)}
                      placeholder={`${leagueCity} - Centro`}
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white placeholder:text-slate-500"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="auth-biz-promo"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    Oferta ou Mensagem de Destaque para Clubes e Torcedores
                  </label>
                  <input
                    id="auth-biz-promo"
                    type="text"
                    value={bizPromo}
                    onChange={(e) => setBizPromo(e.target.value)}
                    placeholder="Ex: Uniformes completos para times e 10% OFF em chuteiras para atletas da liga!"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white placeholder:text-slate-500"
                  />
                </div>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-300">
                      Escolha o seu Time (apenas 1 clube)
                    </span>
                    <span className="text-xs text-[#22c55e] tabular-nums">
                      {selectedTeamIds[0]
                        ? getTimeById(selectedTeamIds[0])?.sigla ?? '1 selecionado'
                        : 'Nenhum selecionado'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1">
                    {times.map((t) => {
                      const selected = selectedTeamIds[0] === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => selectSingleTeam(t.id)}
                          className={`min-h-[44px] px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
                            selected
                              ? 'bg-[#22c55e]/15 border-[#22c55e] text-white'
                              : 'bg-[#0B100D] border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <TeamCrest team={t} size="xs" />
                            <span className="text-xs font-semibold truncate">{t.nome}</span>
                          </div>
                          {selected && <Check className="w-4 h-4 text-[#22c55e] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {atletas.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-300">
                        Jogadores que você é fã (quantos quiser)
                      </span>
                      <span className="text-xs text-amber-300 tabular-nums">
                        {selectedAthleteIds.length} ídolo(s)
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto pr-1">
                      {prioritizedAthletes.slice(0, 24).map((a) => {
                        const selected = selectedAthleteIds.includes(a.id);
                        const club = getTimeById(a.time_id);
                        return (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => toggleAthlete(a.id)}
                            className={`min-h-[42px] px-3 py-1.5 rounded-xl border flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
                              selected
                                ? 'bg-amber-400/15 border-amber-400/60 text-white'
                                : 'bg-[#0B100D] border-white/10 text-slate-300 hover:border-white/25'
                            }`}
                          >
                            <div className="min-w-0">
                              <span className="text-xs font-semibold truncate block">
                                {ligaMeta.athleteExtraById[a.id]?.apelido || a.nome}
                              </span>
                              <span className="text-[10px] text-slate-400 truncate block">
                                {club?.sigla ?? 'LIGA'} · {a.posicao}
                              </span>
                            </div>
                            <Star
                              className={`w-3.5 h-3.5 shrink-0 ${
                                selected ? 'fill-amber-300 text-amber-300' : 'text-slate-500'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] rounded-xl bg-[#22c55e] text-slate-950 text-sm font-bold flex items-center justify-center gap-2 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {accountCategory === 'empresa'
                  ? 'Cadastrar Loja Esportiva e Entrar'
                  : 'Criar Conta e Entrar na Rede'}
              </span>
            </button>
          </form>
        )}
    </div>
  );
};

export const AuthModal: React.FC = () => {
  const { authModalOpen } = useLeague();
  if (!authModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Entrar ou criar conta"
    >
      <AuthCard />
    </div>
  );
};
