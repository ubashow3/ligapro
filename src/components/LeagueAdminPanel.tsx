import React, { useMemo, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  BellRing,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Copy,
  Database,
  Globe,
  ImagePlus,
  Info,
  KeyRound,
  Loader2,
  Plus,
  QrCode,
  ShieldCheck,
  Trash2,
  Trophy,
  Wallet,
  Wand2,
} from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import {
  DEFAULT_FINANCIALS,
  formatCPF,
  formatCurrencyBRL,
  formatPhoneBR,
  isRefereeOfficialPerfil,
  isTableOfficialPerfil,
  resolveChampionshipStandingsGroups,
} from '../lib/ligaFullUtils';
import { computeChampionshipAccounting } from '../lib/pixUtils';
import { ChampionshipFinancials, Partida, Perfil } from '../types/league';
import { ClubCardAccordion } from './ClubCardAccordion';
import { EditMatchModal } from './EditMatchModal';
import { FixtureWizardModal } from './FixtureWizardModal';
import { ResilientImage } from './ResilientImage';
import { TeamCrest } from './TeamCrest';

type LeagueAdminTab = 'championships' | 'referees' | 'tableOfficials' | 'pix' | 'setup';
type ChampAdminTab = 'matches' | 'clubs' | 'standings' | 'top_scorers' | 'financials';

function formatMatchDateLine(iso: string | null): string {
  if (!iso) return 'A definir';
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return 'A definir';
    const ddmm = dt.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
    });
    const weekday = dt
      .toLocaleDateString('pt-BR', { weekday: 'long' })
      .split('-')[0];
    const hhmm = dt.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    });
    return `${ddmm} • ${weekday} • ${hhmm}`;
  } catch {
    return 'A definir';
  }
}

interface OfficialsManagerProps {
  title: 'Árbitros' | 'Mesários';
  funcao: 'Árbitro' | 'Mesário';
  officials: Perfil[];
}

const OfficialsManager: React.FC<OfficialsManagerProps> = ({
  title,
  funcao,
  officials,
}) => {
  const {
    leagueName,
    ligaMeta,
    partidas,
    getTimeById,
    createOfficialPerfil,
    updateOfficialDetails,
    resetOfficialAccessPin,
    assignTableOfficialToMatch,
    deleteOfficialPerfil,
    showToast,
  } = useLeague();

  const isTableOfficial = funcao === 'Mesário';

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [nickname, setNickname] = useState('');
  const [cpf, setCpf] = useState('');
  const [bankAccount, setBankAccount] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [pin, setPin] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [expandedAssignId, setExpandedAssignId] = useState<string | null>(null);
  const [latestCredentials, setLatestCredentials] = useState<{
    nome: string;
    loginEmail: string;
    pin: string;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  const orderedMatches = useMemo(
    () =>
      [...partidas].sort((a, b) => {
        if (a.rodada !== b.rodada) return a.rodada - b.rodada;
        return (a.data_hora ?? '').localeCompare(b.data_hora ?? '');
      }),
    [partidas]
  );

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setNickname('');
    setCpf('');
    setBankAccount('');
    setLoginEmail('');
    setPin('');
    setIsFormOpen(false);
  };

  const openNew = () => {
    setEditingId(null);
    setName('');
    setNickname('');
    setCpf('');
    setBankAccount('');
    setLoginEmail('');
    setPin('');
    setIsFormOpen(true);
  };

  const openEdit = (perfil: Perfil) => {
    const extra = ligaMeta.officialExtraByPerfilId[perfil.id];
    setEditingId(perfil.id);
    setName(perfil.nome);
    setNickname(extra?.apelido ?? '');
    setCpf(extra?.cpf ?? '');
    setBankAccount(extra?.contaBancaria ?? '');
    setLoginEmail(
      extra?.loginEmail ?? (perfil.email.endsWith('@ligafull.local') ? '' : perfil.email)
    );
    setPin('');
    setIsFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      if (editingId) {
        await updateOfficialDetails(editingId, {
          nome: name,
          apelido: nickname,
          cpf,
          contaBancaria: bankAccount,
          funcao,
          loginEmail,
          pin: pin.trim() ? pin : undefined,
        });
        if (pin.trim() && loginEmail.trim()) {
          setLatestCredentials({
            nome: name.trim().toUpperCase(),
            loginEmail: loginEmail.trim().toLowerCase(),
            pin: pin.trim(),
          });
          setCopiedCreds(false);
        }
      } else {
        const result = await createOfficialPerfil({
          nome: name,
          tipo: 'arbitro',
          apelido: nickname,
          cpf,
          contaBancaria: bankAccount,
          funcao,
          loginEmail,
          pin: pin.trim() ? pin : undefined,
        });
        if (result.generatedPin) {
          setLatestCredentials({
            nome: result.perfil.nome,
            loginEmail: result.loginEmail,
            pin: result.generatedPin,
          });
          setCopiedCreds(false);
        }
      }
      resetForm();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao salvar oficial.');
    } finally {
      setSaving(false);
    }
  };

  const handleGeneratePin = async (perfil: Perfil) => {
    try {
      const creds = await resetOfficialAccessPin(perfil.id);
      setLatestCredentials({
        nome: perfil.nome,
        loginEmail: creds.loginEmail,
        pin: creds.pin,
      });
      setCopiedCreds(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao gerar novo PIN.');
    }
  };

  const handleCopyCredentials = async () => {
    if (!latestCredentials) return;
    const appUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const message = [
      `Acesso de Mesário - ${leagueName}`,
      `Nome: ${latestCredentials.nome}`,
      `Link: ${appUrl}`,
      `E-mail: ${latestCredentials.loginEmail}`,
      `Senha/PIN: ${latestCredentials.pin}`,
      `Você poderá visualizar todas as súmulas e editar apenas as partidas em que estiver relacionado.`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(message);
      setCopiedCreds(true);
      showToast('Login e PIN do mesário copiados!');
    } catch {
      showToast('Copie o e-mail e o PIN exibidos na tela.');
    }
  };

  const handleConfirmDelete = async (id: string) => {
    try {
      await deleteOfficialPerfil(id);
      setConfirmDeleteId(null);
      if (editingId === id) resetForm();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao excluir oficial.');
      setConfirmDeleteId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#22c55e]">
            {title}
          </h2>
          {isTableOfficial ? (
            <p className="text-xs text-slate-400 mt-0.5">
              Todo mesário cadastrado ganha login e PIN para editar apenas as súmulas das partidas em que for relacionado, além da chave PIX para pagamento pós-jogo.
            </p>
          ) : (
            <p className="text-xs text-slate-400 mt-0.5">
              Cadastre árbitros e assistentes (bandeiras) com chave PIX para pagamento automático via QR Code ao fechar a súmula.
            </p>
          )}
        </div>
        {!isFormOpen && (
          <button
            type="button"
            onClick={openNew}
            className="min-h-[40px] px-4 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 font-bold inline-flex items-center gap-1.5 text-xs sm:text-sm cursor-pointer transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Adicionar</span>
          </button>
        )}
      </div>

      {latestCredentials && (
        <div className="bg-[#111E17] border border-[#22c55e]/45 rounded-2xl p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-bold text-[#22c55e] flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" />
                <span>Login de Súmula Gerado ({latestCredentials.nome})</span>
              </p>
              <p className="text-xs text-slate-300">
                Envie estes dados para o mesário entrar no sistema. Ele poderá ver todas as súmulas e editar somente as que estiver relacionado.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLatestCredentials(null)}
              className="text-xs text-slate-400 hover:text-white cursor-pointer shrink-0"
            >
              Fechar
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="bg-[#0B100D] border border-white/10 rounded-xl px-3 py-2">
              <span className="block text-[11px] text-slate-400">E-mail de Login</span>
              <span className="font-mono-num font-bold text-white break-all">
                {latestCredentials.loginEmail}
              </span>
            </div>
            <div className="bg-[#0B100D] border border-white/10 rounded-xl px-3 py-2">
              <span className="block text-[11px] text-slate-400">Senha / PIN</span>
              <span className="font-mono-num font-bold text-[#22c55e] tracking-widest">
                {latestCredentials.pin}
              </span>
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void handleCopyCredentials()}
              className="min-h-[38px] px-3.5 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedCreds ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCreds ? 'Acesso Copiado' : 'Copiar Login e Senha'}</span>
            </button>
          </div>
        </div>
      )}

      {isFormOpen && (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="bg-[#101713] border border-white/10 p-4 sm:p-5 rounded-2xl space-y-3"
        >
          <h3 className="text-base sm:text-lg font-bold text-white">
            {editingId ? `Editar ${title}` : `Adicionar Novo(a) ${title}`}
          </h3>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value.toUpperCase())}
            placeholder="Nome Completo"
            className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white uppercase"
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Apelido (Opcional)"
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
            />
            <input
              type="text"
              value={cpf}
              onChange={(e) => setCpf(formatCPF(e.target.value))}
              placeholder="CPF (Opcional)"
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Chave PIX (ou Conta Bancária para pagamento pós-jogo)
            </label>
            <input
              type="text"
              value={bankAccount}
              onChange={(e) => setBankAccount(e.target.value)}
              placeholder="CPF, E-mail, Celular, Chave Aleatória ou Conta Bancária"
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="email"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              placeholder={
                isTableOfficial
                  ? 'E-mail de acesso (se vazio, gera automático)'
                  : 'E-mail de acesso à Súmula (Opcional)'
              }
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
            />
            <input
              type="password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder={
                editingId
                  ? 'Nova senha/PIN (deixe vazio p/ manter)'
                  : isTableOfficial
                  ? 'Senha / PIN (se vazio, gera automático)'
                  : 'Senha / PIN para Súmula (Opcional)'
              }
              className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={resetForm}
              className="min-h-[38px] px-3.5 rounded-xl bg-white/5 text-xs sm:text-sm font-semibold text-slate-300 hover:text-white cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[38px] px-4 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{editingId ? 'Salvar Alterações' : 'Adicionar'}</span>
            </button>
          </div>
        </form>
      )}

      <div className="space-y-2.5">
        {officials.length === 0 ? (
          <div className="bg-[#101713] border border-white/10 rounded-2xl p-8 text-center text-sm text-slate-400">
            Nenhum(a) {title} cadastrado(a).
          </div>
        ) : (
          officials.map((o) => {
            const extra = ligaMeta.officialExtraByPerfilId[o.id];
            const isConfirming = confirmDeleteId === o.id;
            const accessEmail =
              extra?.loginEmail ??
              (o.email.endsWith('@ligafull.local') ? undefined : o.email);
            const hasActivePin = Boolean(extra?.pinHash && extra?.pinSalt);
            const assignedMatches = isTableOfficial
              ? orderedMatches.filter(
                  (m) => ligaMeta.matchExtraById[m.id]?.tableOfficialId === o.id
                )
              : [];
            const isAssignOpen = expandedAssignId === o.id;

            return (
              <div
                key={o.id}
                className="bg-[#101713] border border-white/10 p-3.5 sm:p-4 rounded-2xl space-y-3 text-sm"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-white truncate">
                        {o.nome} {extra?.apelido ? `(${extra.apelido})` : ''}
                      </p>
                      {isTableOfficial && (
                        <span
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                            hasActivePin
                              ? 'bg-[#22c55e]/15 text-[#22c55e]'
                              : 'bg-amber-500/15 text-amber-300'
                          }`}
                        >
                          {hasActivePin ? 'Login ativo' : 'Sem PIN'}
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                          extra?.contaBancaria
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-white/5 text-slate-400'
                        }`}
                      >
                        {extra?.contaBancaria ? 'PIX cadastrado' : 'Sem PIX'}
                      </span>
                    </div>
                    <p className="text-slate-400 text-xs truncate">
                      {extra?.cpf || 'CPF não informado'}
                      {extra?.contaBancaria ? ` · PIX: ${extra.contaBancaria}` : ''}
                      {accessEmail ? ` · Login: ${accessEmail}` : ''}
                    </p>
                    {isTableOfficial && (
                      <p className="text-xs text-slate-300">
                        {assignedMatches.length === 0 ? (
                          <span className="text-amber-300/90">
                            Nenhuma súmula relacionada ainda — clique em &quot;Súmulas&quot; para escalar.
                          </span>
                        ) : (
                          <span>
                            <strong className="text-[#22c55e]">
                              {assignedMatches.length} súmula(s) relacionada(s):
                            </strong>{' '}
                            {assignedMatches
                              .map((m) => {
                                const h = getTimeById(m.time_casa_id);
                                const a = getTimeById(m.time_fora_id);
                                return `R${m.rodada} (${h?.sigla ?? 'CASA'} x ${a?.sigla ?? 'FORA'})`;
                              })
                              .join(', ')}
                          </span>
                        )}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isTableOfficial && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedAssignId((prev) => (prev === o.id ? null : o.id))
                        }
                        className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                          isAssignOpen
                            ? 'bg-[#22c55e] text-slate-950 font-bold'
                            : 'bg-[#22c55e]/15 text-[#22c55e] hover:bg-[#22c55e]/25'
                        }`}
                      >
                        <ClipboardList className="w-3.5 h-3.5" />
                        <span>Súmulas ({assignedMatches.length})</span>
                      </button>
                    )}
                    {isTableOfficial && (
                      <button
                        type="button"
                        onClick={() => void handleGeneratePin(o)}
                        className="min-h-[34px] px-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-amber-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>{hasActivePin ? 'Novo PIN' : 'Gerar Acesso'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEdit(o)}
                      className="min-h-[34px] px-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-sky-400 hover:text-sky-300 text-xs font-semibold cursor-pointer"
                    >
                      Editar
                    </button>
                    {isConfirming ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleConfirmDelete(o.id)}
                          className="min-h-[34px] px-2.5 rounded-lg bg-rose-500 text-white text-xs font-bold cursor-pointer"
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[34px] px-2.5 rounded-lg bg-white/10 text-slate-300 text-xs cursor-pointer"
                        >
                          Não
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(o.id)}
                        className="min-h-[34px] px-2.5 rounded-lg bg-rose-500/10 text-rose-400 hover:text-rose-300 text-xs font-semibold cursor-pointer"
                      >
                        Excluir
                      </button>
                    )}
                  </div>
                </div>

                {isTableOfficial && isAssignOpen && (
                  <div className="pt-3 border-t border-white/10 space-y-2">
                    <p className="text-xs font-semibold text-slate-300">
                      Selecione as súmulas que <strong className="text-white">{o.nome}</strong> poderá editar:
                    </p>
                    {orderedMatches.length === 0 ? (
                      <p className="text-xs text-slate-400">
                        Nenhuma partida cadastrada nos campeonatos ainda.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
                        {orderedMatches.map((m) => {
                          const h = getTimeById(m.time_casa_id);
                          const a = getTimeById(m.time_fora_id);
                          const currentOfficialId =
                            ligaMeta.matchExtraById[m.id]?.tableOfficialId;
                          const assignedToMe = currentOfficialId === o.id;
                          const otherOfficial =
                            currentOfficialId && !assignedToMe
                              ? officials.find((ofc) => ofc.id === currentOfficialId)
                              : undefined;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() =>
                                assignTableOfficialToMatch(
                                  m.id,
                                  assignedToMe ? undefined : o.id
                                )
                              }
                              className={`min-h-[42px] px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                assignedToMe
                                  ? 'bg-[#22c55e]/15 border-[#22c55e] text-white'
                                  : 'bg-[#0B100D] border-white/10 text-slate-300 hover:border-white/25'
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-bold truncate">
                                  R{m.rodada} · {h?.sigla ?? 'CASA'} x {a?.sigla ?? 'FORA'}
                                </p>
                                <p className="text-[11px] text-slate-400 truncate">
                                  {assignedToMe
                                    ? 'Relacionado a este mesário'
                                    : otherOfficial
                                    ? `Atual: ${otherOfficial.nome}`
                                    : 'Sem mesário escalado'}
                                </p>
                              </div>
                              {assignedToMe && (
                                <Check className="w-4 h-4 text-[#22c55e] shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export const LeagueAdminPanel: React.FC = () => {
  const {
    setActiveTab,
    setSumulaPartidaId,
    setPixPaymentPartidaId,
    setClubPixModalTarget,
    seeding,
    usingSampleFallback,
    rlsBlockedWrite,
    perfis,
    campeonatos,
    times,
    atletas,
    partidas,
    eventos,
    ligaMeta,
    leagueCity,
    leagueName,
    saveLeagueBrandConfig,
    getTimeById,
    seedUbatubaSampleData,
    createChampionship,
    deleteChampionship,
    createTeam,
    createMatch,
    saveChampionshipFinancials,
    saveLeaguePixConfig,
    confirmClubPixPayment,
    mercadoPagoStatus,
    showToast,
  } = useLeague();

  const [copiedWebhookUrl, setCopiedWebhookUrl] = useState(false);
  const [cityInput, setCityInput] = useState(leagueCity);
  const [leagueNameInput, setLeagueNameInput] = useState(leagueName);
  const [savingBrand, setSavingBrand] = useState(false);

  const [leagueTab, setLeagueTab] = useState<LeagueAdminTab>('championships');
  const [selectedChampId, setSelectedChampId] = useState<string | null>(null);
  const [champTab, setChampTab] = useState<ChampAdminTab>('clubs');

  const [showAddChamp, setShowAddChamp] = useState(false);
  const [newChampName, setNewChampName] = useState('');
  const [savingChamp, setSavingChamp] = useState(false);
  const [confirmDeleteChampId, setConfirmDeleteChampId] = useState<string | null>(null);

  const [showAddClub, setShowAddClub] = useState(false);
  const [clubName, setClubName] = useState('');
  const [clubAbbr, setClubAbbr] = useState('');
  const [clubWhatsapp, setClubWhatsapp] = useState('');
  const [clubLogoFile, setClubLogoFile] = useState<File | null>(null);
  const [clubLogoPreview, setClubLogoPreview] = useState('');
  const [savingClub, setSavingClub] = useState(false);

  const [selectedRodada, setSelectedRodada] = useState(1);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [editingMatch, setEditingMatch] = useState<Partida | null>(null);
  const [showQuickMatchForm, setShowQuickMatchForm] = useState(false);
  const [quickHomeId, setQuickHomeId] = useState('');
  const [quickAwayId, setQuickAwayId] = useState('');
  const [quickRodada, setQuickRodada] = useState(1);
  const [quickLocation, setQuickLocation] = useState('A definir');
  const [savingQuickMatch, setSavingQuickMatch] = useState(false);

  const [showRlsSql, setShowRlsSql] = useState(false);

  const selectedChamp = useMemo(
    () => (selectedChampId ? campeonatos.find((c) => c.id === selectedChampId) ?? null : null),
    [campeonatos, selectedChampId]
  );

  const [finForm, setFinForm] = useState<ChampionshipFinancials>(DEFAULT_FINANCIALS);
  const [leaguePixKeyInput, setLeaguePixKeyInput] = useState(
    ligaMeta.leaguePixKey ?? ''
  );
  const [leaguePixReceiverInput, setLeaguePixReceiverInput] = useState(
    ligaMeta.leaguePixReceiverName || leagueName.toUpperCase()
  );
  const [leaguePixCityInput, setLeaguePixCityInput] = useState(
    ligaMeta.leaguePixCity || leagueCity.toUpperCase()
  );

  React.useEffect(() => {
    setCityInput(leagueCity);
    setLeagueNameInput(leagueName);
  }, [leagueCity, leagueName]);

  React.useEffect(() => {
    if (selectedChamp) {
      setFinForm(ligaMeta.financialsByChamp[selectedChamp.id] ?? DEFAULT_FINANCIALS);
    }
  }, [ligaMeta.financialsByChamp, selectedChamp]);

  React.useEffect(() => {
    setLeaguePixKeyInput(ligaMeta.leaguePixKey ?? '');
    setLeaguePixReceiverInput(
      ligaMeta.leaguePixReceiverName || leagueName.toUpperCase()
    );
    setLeaguePixCityInput(ligaMeta.leaguePixCity || leagueCity.toUpperCase());
  }, [
    leagueCity,
    leagueName,
    ligaMeta.leaguePixCity,
    ligaMeta.leaguePixKey,
    ligaMeta.leaguePixReceiverName,
  ]);

  const refereesList = useMemo(
    () =>
      perfis.filter((p) =>
        isRefereeOfficialPerfil(p, ligaMeta.officialExtraByPerfilId)
      ),
    [ligaMeta.officialExtraByPerfilId, perfis]
  );

  const tableOfficialsList = useMemo(
    () =>
      perfis.filter((p) =>
        isTableOfficialPerfil(p, ligaMeta.officialExtraByPerfilId)
      ),
    [ligaMeta.officialExtraByPerfilId, perfis]
  );

  const champTeams = useMemo(() => {
    if (!selectedChamp) return [];
    return times
      .filter((t) => !t.campeonato_id || t.campeonato_id === selectedChamp.id)
      .sort((a, b) => {
        if (b.pontos !== a.pontos) return b.pontos - a.pontos;
        if (b.vitorias !== a.vitorias) return b.vitorias - a.vitorias;
        const sgA = a.gols_pro - a.gols_contra;
        const sgB = b.gols_pro - b.gols_contra;
        if (sgB !== sgA) return sgB - sgA;
        if (b.gols_pro !== a.gols_pro) return b.gols_pro - a.gols_pro;
        return a.nome.localeCompare(b.nome);
      });
  }, [selectedChamp, times]);

  const champMatches = useMemo(() => {
    if (!selectedChamp) return [];
    return partidas.filter((p) => !p.campeonato_id || p.campeonato_id === selectedChamp.id);
  }, [partidas, selectedChamp]);

  const adminStandings = useMemo(
    () =>
      resolveChampionshipStandingsGroups(
        selectedChamp ?? undefined,
        champTeams,
        champMatches,
        selectedChamp ? ligaMeta.groupsByChampId?.[selectedChamp.id] : undefined
      ),
    [champMatches, champTeams, ligaMeta.groupsByChampId, selectedChamp]
  );

  const maxRound = useMemo(
    () => champMatches.reduce((max, m) => (m.rodada > max ? m.rodada : max), 1),
    [champMatches]
  );

  React.useEffect(() => {
    if (selectedRodada > maxRound) {
      setSelectedRodada(1);
    }
  }, [maxRound, selectedRodada]);

  const roundMatches = useMemo(
    () => champMatches.filter((m) => m.rodada === selectedRodada),
    [champMatches, selectedRodada]
  );

  const topScorers = useMemo(() => {
    const teamIds = new Set(champTeams.map((t) => t.id));
    return atletas
      .filter((a) => (!a.time_id || teamIds.has(a.time_id)) && a.gols > 0)
      .sort((a, b) => b.gols - a.gols)
      .slice(0, 20);
  }, [atletas, champTeams]);

  const finSummary = useMemo(() => {
    if (!selectedChamp || champTeams.length === 0 || champMatches.length === 0) {
      return { totalCost: 0, registrationFeePerClub: 0 };
    }
    const perGame =
      finForm.refereeFee +
      finForm.assistantFee * 2 +
      finForm.tableOfficialFee +
      finForm.fieldFee;
    const totalCost = perGame * champMatches.length;
    const registrationFeePerClub =
      champTeams.length > 0 ? totalCost / champTeams.length : 0;
    return { totalCost, registrationFeePerClub };
  }, [champMatches.length, champTeams.length, finForm, selectedChamp]);

  const accounting = useMemo(() => {
    if (!selectedChamp) return null;
    return computeChampionshipAccounting({
      campeonatoId: selectedChamp.id,
      champTeams,
      champMatches,
      atletas,
      eventos,
      perfis,
      financials: finForm,
      officialExtraByPerfilId: ligaMeta.officialExtraByPerfilId,
      matchExtraById: ligaMeta.matchExtraById,
      matchOfficialPaymentsByMatchId:
        ligaMeta.matchOfficialPaymentsByMatchId ?? {},
      finePaidByClubChamp: ligaMeta.finePaidByClubChamp ?? {},
      finePaidByClubRound: ligaMeta.finePaidByClubRound ?? {},
    });
  }, [
    atletas,
    champMatches,
    champTeams,
    eventos,
    finForm,
    ligaMeta.finePaidByClubChamp,
    ligaMeta.finePaidByClubRound,
    ligaMeta.matchExtraById,
    ligaMeta.matchOfficialPaymentsByMatchId,
    ligaMeta.officialExtraByPerfilId,
    perfis,
    selectedChamp,
  ]);

  const rlsSqlSnippet = `-- Execute no SQL Editor do Supabase para liberar leitura/escrita anon e Storage midia-liga
DO $$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['perfis','campeonatos','times','atletas','partidas','eventos_partida','posts','comentarios']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS "liga_public_all" ON public.%I;', tbl);
    EXECUTE format('CREATE POLICY "liga_public_all" ON public.%I FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);', tbl);
  END LOOP;
END $$;

DROP POLICY IF EXISTS "midia_liga_public_all" ON storage.objects;
CREATE POLICY "midia_liga_public_all" ON storage.objects
  FOR ALL TO anon, authenticated
  USING (bucket_id = 'midia-liga')
  WITH CHECK (bucket_id = 'midia-liga');`;

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(rlsSqlSnippet);
      showToast('SQL copiado para a área de transferência!');
    } catch {
      showToast('Selecione o bloco SQL abaixo para copiar.');
    }
  };

  const handleCreateChamp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChampName.trim() || savingChamp) return;
    setSavingChamp(true);
    try {
      await createChampionship({
        nome: newChampName.trim(),
        temporada: '2026',
        formato: 'pontos_corridos',
      });
      setNewChampName('');
      setShowAddChamp(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao criar campeonato.');
    } finally {
      setSavingChamp(false);
    }
  };

  const handleDeleteChamp = async (id: string) => {
    try {
      await deleteChampionship(id);
      setConfirmDeleteChampId(null);
      if (selectedChampId === id) setSelectedChampId(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao excluir campeonato.');
      setConfirmDeleteChampId(null);
    }
  };

  const handleOpenChampAdmin = (champId: string) => {
    setSelectedChampId(champId);
    setChampTab('clubs');
    setSelectedRodada(1);
    setShowAddClub(false);
    setShowQuickMatchForm(false);
  };

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setClubLogoFile(file);
    setClubLogoPreview(file ? URL.createObjectURL(file) : '');
  };

  const handleCreateClub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedChamp || !clubName.trim() || !clubAbbr.trim() || savingClub) return;
    setSavingClub(true);
    try {
      await createTeam({
        campeonatoId: selectedChamp.id,
        nome: clubName.trim(),
        sigla: clubAbbr.trim().toUpperCase(),
        whatsapp: clubWhatsapp,
        escudoFile: clubLogoFile,
      });
      setClubName('');
      setClubAbbr('');
      setClubWhatsapp('');
      setClubLogoFile(null);
      setClubLogoPreview('');
      setShowAddClub(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao cadastrar clube.');
    } finally {
      setSavingClub(false);
    }
  };

  const handleCreateQuickMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedChamp || savingQuickMatch) return;
    const home = quickHomeId || champTeams[0]?.id || '';
    const away = quickAwayId || champTeams[1]?.id || '';
    if (!home || !away || home === away) {
      showToast('Selecione dois clubes diferentes.');
      return;
    }
    setSavingQuickMatch(true);
    try {
      await createMatch({
        campeonatoId: selectedChamp.id,
        rodada: quickRodada,
        timeCasaId: home,
        timeForaId: away,
        localCampo: quickLocation,
      });
      setShowQuickMatchForm(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao agendar jogo.');
    } finally {
      setSavingQuickMatch(false);
    }
  };

  const handleSaveFinancials = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedChamp) return;
    saveChampionshipFinancials(selectedChamp.id, finForm);
  };

  const handleSaveLeaguePix = (e: React.FormEvent) => {
    e.preventDefault();
    saveLeaguePixConfig({
      pixKey: leaguePixKeyInput,
      receiverName: leaguePixReceiverInput,
      city: leaguePixCityInput,
    });
  };

  const handleSaveBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingBrand) return;
    setSavingBrand(true);
    try {
      await saveLeagueBrandConfig({
        leagueCity: cityInput,
        leagueName: leagueNameInput,
      });
    } finally {
      setSavingBrand(false);
    }
  };

  return (
    <div className="space-y-5">
      {(usingSampleFallback || rlsBlockedWrite) && (
        <div className="bg-[#101A14] border border-amber-400/35 rounded-2xl p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Info className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm text-slate-200 space-y-0.5">
                <p className="font-semibold text-white">
                  {rlsBlockedWrite
                    ? 'Aviso de permissão ao salvar na nuvem'
                    : 'Modo de demonstração local ativo'}
                </p>
                <p className="text-xs text-slate-400">
                  Suas alterações funcionam normalmente nesta sessão. Para gravar na nuvem, abra a ajuda técnica ao lado.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowRlsSql((prev) => !prev)}
              className="min-h-[40px] px-3.5 rounded-xl bg-amber-400/15 border border-amber-400/35 text-amber-200 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {showRlsSql ? 'Ocultar Ajuda Técnica' : 'Ajuda Técnica'}
            </button>
          </div>
          {showRlsSql && (
            <div className="bg-[#080C0A] border border-white/10 rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-slate-400">Script de liberação do banco</span>
                <button
                  type="button"
                  onClick={() => void handleCopySql()}
                  className="min-h-[34px] px-3 rounded-lg bg-[#22c55e] text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar Código</span>
                </button>
              </div>
              <pre className="text-[11px] leading-relaxed text-emerald-200 overflow-x-auto font-mono-num">
                {rlsSqlSnippet}
              </pre>
            </div>
          )}
        </div>
      )}

      {!selectedChamp ? (
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-4 sm:gap-5">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#101713] border-4 border-white/10 flex items-center justify-center text-[#22c55e] shrink-0">
                <Trophy className="w-8 h-8 sm:w-9 sm:h-9" />
              </div>
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                  {leagueName}
                </h1>
                <p className="text-sm text-slate-400">
                  Painel do Administrador da Liga · {leagueCity}
                </p>
              </div>
            </div>

            {campeonatos.length === 0 && times.length === 0 && (
              <button
                type="button"
                disabled={seeding}
                onClick={() => void seedUbatubaSampleData()}
                className="min-h-[40px] px-4 rounded-xl bg-[#22c55e]/15 border border-[#22c55e]/35 text-[#22c55e] text-xs font-bold inline-flex items-center gap-2 hover:bg-[#22c55e]/25 cursor-pointer"
              >
                {seeding ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Database className="w-4 h-4" />
                )}
                <span>Popular Dados de Exemplo ({leagueCity})</span>
              </button>
            )}
          </div>

          <div className="border-b border-white/10 overflow-x-auto no-scrollbar">
            <nav className="-mb-px flex space-x-2 sm:space-x-4" aria-label="Abas do Administrador">
              {(
                [
                  { id: 'championships', label: 'Campeonatos' },
                  { id: 'referees', label: 'Árbitros' },
                  { id: 'tableOfficials', label: 'Mesários' },
                  { id: 'pix', label: 'PIX e Mercado Pago' },
                  { id: 'setup', label: 'Cidade e Liga' },
                ] as const
              ).map((tab) => {
                const active = leagueTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setLeagueTab(tab.id)}
                    className={`px-3.5 py-2.5 sm:px-4 text-sm sm:text-base font-semibold rounded-t-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#101713] text-[#22c55e] border-t border-x border-white/10'
                        : 'text-slate-400 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          </div>

          {leagueTab === 'championships' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#22c55e]">
                  Campeonatos
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAddChamp((v) => !v)}
                  className="min-h-[40px] px-4 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 font-bold inline-flex items-center gap-1.5 text-xs sm:text-sm cursor-pointer transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Campeonato</span>
                </button>
              </div>

              {showAddChamp && (
                <form
                  onSubmit={(e) => void handleCreateChamp(e)}
                  className="bg-[#101713] border border-white/10 p-4 rounded-2xl space-y-3"
                >
                  <input
                    type="text"
                    required
                    value={newChampName}
                    onChange={(e) => setNewChampName(e.target.value)}
                    placeholder="Nome do novo campeonato"
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddChamp(false)}
                      className="min-h-[38px] px-3.5 rounded-xl bg-white/5 text-xs font-semibold text-slate-300 cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={savingChamp}
                      className="min-h-[38px] px-4 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {savingChamp && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>Salvar</span>
                    </button>
                  </div>
                </form>
              )}

              {campeonatos.length === 0 ? (
                <div className="bg-[#101713] border border-white/10 rounded-2xl p-10 text-center text-sm text-slate-400">
                  Nenhum campeonato criado nesta liga. Use o botão &apos;+ Campeonato&apos; para começar.
                </div>
              ) : (
                <div className="space-y-3">
                  {campeonatos.map((champ) => {
                    const clubCount = times.filter(
                      (t) => t.campeonato_id === champ.id
                    ).length;
                    const isConfirming = confirmDeleteChampId === champ.id;
                    return (
                      <div
                        key={champ.id}
                        className="bg-[#101713] border border-white/10 hover:border-[#22c55e]/40 rounded-2xl p-4 sm:p-6 flex items-center justify-between gap-4 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => handleOpenChampAdmin(champ.id)}
                          className="flex-1 text-left cursor-pointer min-w-0"
                        >
                          <h3 className="text-lg sm:text-xl font-bold text-white truncate">
                            {champ.nome}
                          </h3>
                          <p className="text-xs sm:text-sm text-slate-400 mt-1 tabular-nums">
                            {clubCount} clubes participantes
                          </p>
                        </button>

                        <div className="flex items-center gap-2 shrink-0">
                          {isConfirming ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void handleDeleteChamp(champ.id)}
                                className="min-h-[36px] px-3 rounded-lg bg-rose-500 text-white text-xs font-bold cursor-pointer"
                              >
                                Confirmar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteChampId(null)}
                                className="min-h-[36px] px-2.5 rounded-lg bg-white/10 text-slate-300 text-xs cursor-pointer"
                              >
                                Não
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteChampId(champ.id)}
                              aria-label={`Excluir ${champ.nome}`}
                              className="min-h-[38px] min-w-[38px] rounded-xl bg-white/5 hover:bg-rose-500/15 text-slate-400 hover:text-rose-400 flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {leagueTab === 'referees' && (
            <OfficialsManager
              title="Árbitros"
              funcao="Árbitro"
              officials={refereesList}
            />
          )}

          {leagueTab === 'tableOfficials' && (
            <OfficialsManager
              title="Mesários"
              funcao="Mesário"
              officials={tableOfficialsList}
            />
          )}

          {leagueTab === 'pix' && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#22c55e]">
                  PIX da Liga e Mercado Pago
                </h2>
                <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                  Configure a chave PIX oficial da Liga para gerar QR Codes de taxas e multas dos clubes e acompanhe a confirmação automática via Mercado Pago.
                </p>
              </div>

              <form
                onSubmit={handleSaveLeaguePix}
                className="bg-[#101713] border border-[#22c55e]/25 p-4 sm:p-6 rounded-2xl space-y-4"
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-[#22c55e]" />
                      <span>Chave PIX Oficial da Liga</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Usada nos QR Codes enviados aos clubes para pagamento de inscrição e cartões amarelos/vermelhos.
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-xl text-[11px] font-bold ${
                      ligaMeta.leaguePixKey
                        ? 'bg-[#22c55e]/15 text-[#22c55e]'
                        : 'bg-amber-400/15 text-amber-300'
                    }`}
                  >
                    {ligaMeta.leaguePixKey ? 'PIX Ativo' : 'Não Configurada'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Chave PIX da Liga (CNPJ, e-mail, celular ou aleatória)
                    </label>
                    <input
                      type="text"
                      value={leaguePixKeyInput}
                      onChange={(e) => setLeaguePixKeyInput(e.target.value)}
                      placeholder="Ex: 12.345.678/0001-99 ou financeiro@liga.com.br"
                      className="w-full min-h-[42px] bg-[#0B100D] border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Nome do Recebedor no Banco
                    </label>
                    <input
                      type="text"
                      value={leaguePixReceiverInput}
                      onChange={(e) => setLeaguePixReceiverInput(e.target.value)}
                      placeholder={leagueName.toUpperCase()}
                      className="w-full min-h-[42px] bg-[#0B100D] border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Cidade
                    </label>
                    <input
                      type="text"
                      value={leaguePixCityInput}
                      onChange={(e) => setLeaguePixCityInput(e.target.value)}
                      placeholder={leagueCity.toUpperCase()}
                      className="w-full min-h-[42px] bg-[#0B100D] border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="min-h-[40px] px-4 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-bold cursor-pointer"
                  >
                    Salvar Chave PIX da Liga
                  </button>
                </div>
              </form>

              <div className="bg-[#101713] border border-white/10 p-4 sm:p-6 rounded-2xl space-y-4">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                      <QrCode className="w-4 h-4 text-[#22c55e]" />
                      <span>Mercado Pago PIX — Confirmação Automática</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Usado nas cobranças de taxas e cartões dos clubes: gera QR Code dinâmico no Mercado Pago e exibe automaticamente &ldquo;Pagamento efetuado com sucesso!&rdquo; assim que o banco aprovar. Pagamentos da Liga para árbitros e mesários continuam manuais.
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-xl text-[11px] font-bold ${
                      mercadoPagoStatus.configured
                        ? 'bg-[#22c55e]/15 text-[#22c55e]'
                        : 'bg-amber-400/15 text-amber-300'
                    }`}
                  >
                    {mercadoPagoStatus.configured
                      ? 'Mercado Pago Ativo'
                      : 'Aguardando Access Token'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-[#0B100D] border border-white/10 space-y-1.5">
                    <p className="font-bold text-white">1. Credenciais no Servidor (Secrets)</p>
                    <p className="text-slate-300">
                      Adicione nos <strong>Secrets / Variáveis de Ambiente</strong> do projeto:
                    </p>
                    <ul className="space-y-1 text-slate-300 pt-1">
                      <li className="flex items-center justify-between gap-2">
                        <code className="text-[#22c55e] font-mono-num">
                          MERCADOPAGO_ACCESS_TOKEN
                        </code>
                        <span
                          className={
                            mercadoPagoStatus.configured
                              ? 'text-[#22c55e] font-bold'
                              : 'text-amber-300 font-semibold'
                          }
                        >
                          {mercadoPagoStatus.configured ? 'Configurado' : 'Pendente'}
                        </span>
                      </li>
                      <li className="flex items-center justify-between gap-2">
                        <code className="text-slate-200 font-mono-num">
                          MERCADOPAGO_WEBHOOK_SECRET
                        </code>
                        <span
                          className={
                            mercadoPagoStatus.webhookSecretConfigured
                              ? 'text-[#22c55e] font-bold'
                              : 'text-slate-400'
                          }
                        >
                          {mercadoPagoStatus.webhookSecretConfigured
                            ? 'Configurado'
                            : 'Opcional'}
                        </span>
                      </li>
                    </ul>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#0B100D] border border-white/10 space-y-2">
                    <p className="font-bold text-white">
                      2. URL do Webhook no Painel Mercado Pago
                    </p>
                    <p className="text-slate-400">
                      Em <strong>Mercado Pago Developers → Webhooks → Pagamentos</strong>, cadastre esta URL:
                    </p>
                    {(() => {
                      const fullWebhookUrl =
                        mercadoPagoStatus.webhookUrl.startsWith('http')
                          ? mercadoPagoStatus.webhookUrl
                          : typeof window !== 'undefined'
                          ? `${window.location.origin}${mercadoPagoStatus.webhookUrl}`
                          : mercadoPagoStatus.webhookUrl;
                      return (
                        <div className="flex items-center gap-2">
                          <code className="flex-1 px-2.5 py-2 rounded-lg bg-[#101713] border border-white/10 text-[11px] font-mono-num text-emerald-300 truncate select-all">
                            {fullWebhookUrl}
                          </code>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard
                                .writeText(fullWebhookUrl)
                                .then(() => {
                                  setCopiedWebhookUrl(true);
                                  showToast('URL do Webhook copiada!');
                                  setTimeout(() => setCopiedWebhookUrl(false), 2500);
                                })
                                .catch(() => {
                                  showToast('Copie a URL exibida no campo.');
                                });
                            }}
                            className="min-h-[36px] px-3 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-bold text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                          >
                            {copiedWebhookUrl ? (
                              <Check className="w-3.5 h-3.5 text-[#22c55e]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>{copiedWebhookUrl ? 'Copiado' : 'Copiar'}</span>
                          </button>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </div>
            </div>
          )}
          {leagueTab === 'setup' && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#22c55e]">
                  Identidade da Cidade e da Liga
                </h2>
                <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                  Personalize o nome da cidade e o nome oficial da liga exibidos no aplicativo. A estrutura do banco de dados permanece protegida após a instalação.
                </p>
              </div>

              <form
                onSubmit={(e) => void handleSaveBrand(e)}
                className="bg-[#101713] border border-[#22c55e]/25 p-4 sm:p-6 rounded-2xl space-y-4"
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                      <Globe className="w-4 h-4 text-[#22c55e]" />
                      <span>Nome da Cidade e da Liga</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Atualiza o título <strong>LigaPro {cityInput.trim() || leagueCity}</strong> no topo do sistema, tela de login e mensagens da liga.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="league-city-input"
                      className="block text-xs font-medium text-slate-300 mb-1"
                    >
                      Nome da Cidade
                    </label>
                    <input
                      id="league-city-input"
                      type="text"
                      required
                      value={cityInput}
                      onChange={(e) => setCityInput(e.target.value)}
                      placeholder="Ex: Ubatuba, Caraguatatuba, São Sebastião"
                      className="w-full min-h-[42px] bg-[#0B100D] border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="league-name-input"
                      className="block text-xs font-medium text-slate-300 mb-1"
                    >
                      Nome Oficial da Liga
                    </label>
                    <input
                      id="league-name-input"
                      type="text"
                      value={leagueNameInput}
                      onChange={(e) => setLeagueNameInput(e.target.value)}
                      placeholder="Ex: Liga Municipal de Futebol"
                      className="w-full min-h-[42px] bg-[#0B100D] border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingBrand}
                    className="min-h-[40px] px-4 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {savingBrand && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Salvar Cidade e Nome da Liga</span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <button
            type="button"
            onClick={() => setSelectedChampId(null)}
            className="min-h-[40px] px-4 rounded-xl bg-[#101713] border border-white/10 hover:bg-white/5 text-white font-bold inline-flex items-center gap-1.5 text-xs sm:text-sm cursor-pointer transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Voltar</span>
          </button>

          <div className="text-center space-y-1">
            <h1 className="font-display text-3xl md:text-4xl font-extrabold text-white tracking-tight">
              {selectedChamp.nome}
            </h1>
            <p className="text-sm text-slate-400">{leagueName}</p>
          </div>

          <div className="border-b border-white/10 overflow-x-auto no-scrollbar">
            <nav className="-mb-px flex space-x-2 sm:space-x-4" aria-label="Abas do Campeonato">
              {(
                [
                  { id: 'matches', label: 'Jogos' },
                  { id: 'clubs', label: 'Clubes' },
                  { id: 'standings', label: 'Classificação' },
                  { id: 'top_scorers', label: 'Artilharia' },
                  { id: 'financials', label: 'Financeiro' },
                ] as const
              ).map((tab) => {
                const active = champTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setChampTab(tab.id)}
                    className={`px-3.5 py-2.5 sm:px-4 text-sm sm:text-base font-semibold rounded-t-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#101713] text-[#22c55e] border-t border-x border-white/10'
                        : 'text-slate-400 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          </div>

          {champTab === 'matches' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                  JOGOS
                </h2>
                {champTeams.length >= 2 && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setWizardOpen(true)}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#22c55e]/15 border border-[#22c55e]/35 text-[#22c55e] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#22c55e]/25 cursor-pointer"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>Construtor de Tabela</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowQuickMatchForm((v) => !v)}
                      className="min-h-[38px] px-3.5 rounded-xl bg-white/5 border border-white/10 text-slate-200 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-white/10 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Agendar Jogo</span>
                    </button>
                  </div>
                )}
              </div>

              {showQuickMatchForm && champTeams.length >= 2 && (
                <form
                  onSubmit={(e) => void handleCreateQuickMatch(e)}
                  className="bg-[#101713] border border-white/10 rounded-2xl p-4 space-y-3"
                >
                  <p className="text-sm font-bold text-[#22c55e]">Agendar Jogo Avulso</p>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                    <select
                      value={quickHomeId || champTeams[0]?.id || ''}
                      onChange={(e) => setQuickHomeId(e.target.value)}
                      className="min-h-[42px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-xs text-white"
                    >
                      {champTeams.map((t) => (
                        <option key={t.id} value={t.id}>
                          Casa: {t.nome}
                        </option>
                      ))}
                    </select>
                    <select
                      value={quickAwayId || champTeams[1]?.id || ''}
                      onChange={(e) => setQuickAwayId(e.target.value)}
                      className="min-h-[42px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-xs text-white"
                    >
                      {champTeams.map((t) => (
                        <option key={t.id} value={t.id}>
                          Fora: {t.nome}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      value={quickRodada}
                      onChange={(e) => setQuickRodada(Number(e.target.value) || 1)}
                      placeholder="Rodada"
                      className="min-h-[42px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-xs font-mono-num text-white"
                    />
                    <input
                      type="text"
                      value={quickLocation}
                      onChange={(e) => setQuickLocation(e.target.value)}
                      placeholder="Local / Campo"
                      className="min-h-[42px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-xs text-white"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowQuickMatchForm(false)}
                      className="min-h-[38px] px-3 rounded-xl bg-white/5 text-xs text-slate-300 cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={savingQuickMatch}
                      className="min-h-[38px] px-4 rounded-xl bg-[#22c55e] text-slate-950 text-xs font-bold cursor-pointer"
                    >
                      {savingQuickMatch ? 'Salvando...' : 'Salvar Jogo'}
                    </button>
                  </div>
                </form>
              )}

              {champMatches.length === 0 && champTeams.length >= 2 && (
                <div className="bg-[#101713] border border-white/10 p-6 rounded-2xl text-center space-y-3">
                  <h3 className="font-bold text-lg text-white">
                    Construir Tabela de Jogos
                  </h3>
                  <p className="text-slate-400 text-sm">
                    Use o assistente para gerar o calendário de partidas para os{' '}
                    {champTeams.length} clubes inscritos.
                  </p>
                  <button
                    type="button"
                    onClick={() => setWizardOpen(true)}
                    className="min-h-[42px] px-5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Wand2 className="w-4 h-4" />
                    <span>Construir Tabela</span>
                  </button>
                </div>
              )}

              {champMatches.length > 0 && (
                <div className="flex items-center justify-between bg-[#101713] border border-white/10 rounded-2xl px-4 py-3">
                  <button
                    type="button"
                    disabled={selectedRodada <= 1}
                    onClick={() => setSelectedRodada((r) => Math.max(1, r - 1))}
                    aria-label="Rodada anterior"
                    className="min-h-[40px] min-w-[40px] rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-30 flex items-center justify-center text-white cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <h3 className="text-xl font-bold text-white tracking-wider tabular-nums">
                    {selectedRodada}ª RODADA
                  </h3>
                  <button
                    type="button"
                    disabled={selectedRodada >= maxRound}
                    onClick={() => setSelectedRodada((r) => Math.min(maxRound, r + 1))}
                    aria-label="Próxima rodada"
                    className="min-h-[40px] min-w-[40px] rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-30 flex items-center justify-center text-white cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              )}

              {champMatches.length === 0 ? (
                <div className="text-center py-10 text-sm text-slate-400">
                  Nenhuma partida agendada.
                  {champTeams.length < 2 &&
                    ' Adicione pelo menos 2 clubes para gerar os jogos.'}
                </div>
              ) : (
                <div className="space-y-4">
                  {roundMatches.map((m) => {
                    const home = getTimeById(m.time_casa_id);
                    const away = getTimeById(m.time_fora_id);
                    const tableOfficialId =
                      ligaMeta.matchExtraById[m.id]?.tableOfficialId;
                    const assignedMesario = tableOfficialId
                      ? perfis.find((p) => p.id === tableOfficialId)
                      : undefined;
                    const badgeStyle =
                      m.status === 'ao_vivo'
                        ? 'bg-amber-500/20 text-amber-300'
                        : m.status === 'encerrado'
                        ? 'bg-emerald-500/20 text-[#22c55e]'
                        : 'bg-sky-500/20 text-sky-300';
                    const badgeText =
                      m.status === 'ao_vivo'
                        ? 'Em Andamento'
                        : m.status === 'encerrado'
                        ? 'Finalizado'
                        : 'Agendado';

                    return (
                      <div
                        key={m.id}
                        className="bg-[#101713] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4"
                      >
                        <div className="text-center text-xs text-slate-400 space-y-1">
                          <p className="text-slate-300 font-medium">
                            {m.local_campo || 'A definir'}
                          </p>
                          <p>{formatMatchDateLine(m.data_hora)}</p>
                          <p className="text-[11px] text-slate-400">
                            Mesário:{' '}
                            <span
                              className={
                                assignedMesario
                                  ? 'text-[#22c55e] font-semibold'
                                  : 'text-slate-500'
                              }
                            >
                              {assignedMesario?.nome ?? 'Não relacionado'}
                            </span>
                          </p>
                          <div className="pt-1">
                            <span
                              className={`inline-block px-2.5 py-0.5 text-xs font-semibold rounded-full ${badgeStyle}`}
                            >
                              {badgeText}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <div className="flex flex-col items-center text-center w-2/5 min-w-0">
                            <TeamCrest team={home} size="lg" />
                            <span className="font-bold text-sm sm:text-base text-white mt-2 truncate w-full">
                              {home?.nome ?? 'Mandante'}
                            </span>
                          </div>

                          <div className="text-xl sm:text-2xl font-bold text-white text-center tabular-nums">
                            {m.status === 'encerrado' || m.status === 'ao_vivo'
                              ? `${m.gols_casa} x ${m.gols_fora}`
                              : 'x'}
                          </div>

                          <div className="flex flex-col items-center text-center w-2/5 min-w-0">
                            <TeamCrest team={away} size="lg" />
                            <span className="font-bold text-sm sm:text-base text-white mt-2 truncate w-full">
                              {away?.nome ?? 'Visitante'}
                            </span>
                          </div>
                        </div>

                        <div className="flex justify-center items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setSumulaPartidaId(m.id);
                              setActiveTab('sumula');
                            }}
                            className="min-h-[36px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-[#22c55e] text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
                          >
                            Editar Súmula
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingMatch(m)}
                            className="min-h-[36px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-sky-400 text-xs sm:text-sm font-semibold cursor-pointer transition-colors"
                          >
                            Detalhes
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {champTab === 'clubs' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#22c55e]">
                  Clubes
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAddClub((v) => !v)}
                  className="min-h-[40px] px-4 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 font-bold inline-flex items-center gap-1.5 text-xs sm:text-sm cursor-pointer transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Adicionar Clube</span>
                </button>
              </div>

              {showAddClub && (
                <form
                  onSubmit={(e) => void handleCreateClub(e)}
                  className="bg-[#101713] border border-white/10 p-4 rounded-2xl space-y-3"
                >
                  <input
                    type="text"
                    required
                    value={clubName}
                    onChange={(e) => setClubName(e.target.value)}
                    placeholder="Nome do Clube"
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
                  />
                  <input
                    type="text"
                    required
                    maxLength={4}
                    value={clubAbbr}
                    onChange={(e) => setClubAbbr(e.target.value.toUpperCase())}
                    placeholder="Abreviação (3 letras)"
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white uppercase"
                  />
                  <div className="flex items-center gap-4">
                    {clubLogoPreview ? (
                      <img
                        src={clubLogoPreview}
                        alt="Prévia do escudo"
                        className="w-12 h-12 rounded-full object-cover border border-white/15 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center text-slate-400 shrink-0">
                        <ImagePlus className="w-5 h-5" />
                      </div>
                    )}
                    <label className="min-h-[42px] px-3.5 rounded-xl bg-[#0B100D] border border-dashed border-white/20 flex-1 flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <span className="truncate">
                        {clubLogoFile ? clubLogoFile.name : 'Logo do Clube (opcional)'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoFileChange}
                        className="hidden"
                      />
                    </label>
                  </div>
                  <input
                    type="tel"
                    required
                    value={clubWhatsapp}
                    onChange={(e) => setClubWhatsapp(formatPhoneBR(e.target.value))}
                    placeholder="WhatsApp (XX) XXXXX-XXXX"
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddClub(false)}
                      className="min-h-[38px] px-3.5 rounded-xl bg-white/5 text-xs font-semibold text-slate-300 cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={savingClub}
                      className="min-h-[38px] px-4 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {savingClub && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>Salvar</span>
                    </button>
                  </div>
                </form>
              )}

              {champTeams.length === 0 ? (
                <div className="bg-[#101713] border border-white/10 rounded-2xl p-10 text-center text-sm text-slate-400">
                  Nenhum clube inscrito.
                </div>
              ) : (
                <div className="space-y-3">
                  {champTeams.map((club, idx) => (
                    <ClubCardAccordion
                      key={club.id}
                      club={club}
                      positionIndex={idx}
                      champMatches={champMatches}
                      registrationDeadline={finForm.playerRegistrationDeadline}
                      campeonatoId={selectedChamp.id}
                      championshipName={selectedChamp.nome}
                      financials={finForm}
                      registrationFeePerClub={finSummary.registrationFeePerClub}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {champTab === 'standings' && (
            <div className="space-y-4">
              {champTeams.length === 0 ? (
                <div className="bg-[#101713] border border-white/10 rounded-2xl p-10 text-center text-sm text-slate-400">
                  A tabela de classificação ainda não está disponível.
                </div>
              ) : (
                <>
                  {adminStandings.isGrouped && adminStandings.groupPlayLabel && (
                    <div className="bg-[#101713] border border-[#22c55e]/25 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#22c55e]">
                        {adminStandings.groups.length} Grupos ·{' '}
                        {adminStandings.groupPlayLabel}
                      </span>
                      {adminStandings.qualifiersPerGroup > 0 && (
                        <span className="text-slate-300">
                          Classificam {adminStandings.qualifiersPerGroup} por grupo
                        </span>
                      )}
                    </div>
                  )}

                  {adminStandings.groups.map((group) => (
                    <div
                      key={group.name}
                      className="bg-[#101713] border border-white/10 rounded-2xl overflow-hidden"
                    >
                      {adminStandings.isGrouped && (
                        <div className="px-4 py-3 border-b border-white/10 bg-white/[0.03] flex items-center justify-between gap-2">
                          <h3 className="font-display text-lg font-extrabold text-[#22c55e] uppercase tracking-wide">
                            {group.name}
                          </h3>
                          <span className="text-xs text-slate-400 tabular-nums">
                            {group.teams.length} clube(s)
                          </span>
                        </div>
                      )}

                      <div className="overflow-x-auto">
                        <table className="min-w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-white/10 bg-white/5 text-xs font-semibold text-slate-300">
                              <th className="px-3 py-3 text-center">Pos</th>
                              <th className="px-3 py-3">Clube</th>
                              <th className="px-3 py-3 text-center">P</th>
                              <th className="px-3 py-3 text-center">J</th>
                              <th className="px-3 py-3 text-center">V</th>
                              <th className="px-3 py-3 text-center">E</th>
                              <th className="px-3 py-3 text-center">D</th>
                              <th className="px-3 py-3 text-center">GP</th>
                              <th className="px-3 py-3 text-center">GC</th>
                              <th className="px-3 py-3 text-center">SG</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/5 text-sm">
                            {group.teams.map((u, idx) => {
                              const sg = u.gols_pro - u.gols_contra;
                              const isTopZone =
                                adminStandings.qualifiersPerGroup > 0 &&
                                idx < adminStandings.qualifiersPerGroup;
                              return (
                                <tr key={u.id} className="hover:bg-white/[0.03]">
                                  <td
                                    className={`px-3 py-3 text-center font-mono-num font-semibold tabular-nums ${
                                      isTopZone ? 'text-[#22c55e]' : 'text-slate-300'
                                    }`}
                                  >
                                    {idx + 1}
                                  </td>
                                  <td className="px-3 py-3 font-medium text-white">
                                    <div className="flex items-center gap-2">
                                      <TeamCrest team={u} size="xs" />
                                      <span>{u.nome}</span>
                                      <span className="text-xs text-slate-500 font-mono-num">
                                        ({u.sigla})
                                      </span>
                                    </div>
                                  </td>
                                  <td className="px-3 py-3 text-center font-bold text-white font-mono-num tabular-nums">
                                    {u.pontos}
                                  </td>
                                  <td className="px-3 py-3 text-center text-slate-300 font-mono-num tabular-nums">
                                    {u.jogos}
                                  </td>
                                  <td className="px-3 py-3 text-center text-slate-300 font-mono-num tabular-nums">
                                    {u.vitorias}
                                  </td>
                                  <td className="px-3 py-3 text-center text-slate-300 font-mono-num tabular-nums">
                                    {u.empates}
                                  </td>
                                  <td className="px-3 py-3 text-center text-slate-300 font-mono-num tabular-nums">
                                    {u.derrotas}
                                  </td>
                                  <td className="px-3 py-3 text-center text-slate-300 font-mono-num tabular-nums">
                                    {u.gols_pro}
                                  </td>
                                  <td className="px-3 py-3 text-center text-slate-300 font-mono-num tabular-nums">
                                    {u.gols_contra}
                                  </td>
                                  <td className="px-3 py-3 text-center text-slate-300 font-mono-num tabular-nums">
                                    {sg}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>
          )}

          {champTab === 'top_scorers' && (
            <div className="bg-[#101713] border border-white/10 rounded-2xl overflow-hidden">
              {topScorers.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-400">
                  Nenhum artilheiro para exibir ainda.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/10 bg-white/5 text-xs font-semibold text-slate-300">
                        <th className="px-3 py-3 text-center">Pos</th>
                        <th className="px-2 py-3">Foto</th>
                        <th className="px-3 py-3">Jogador</th>
                        <th className="px-3 py-3 text-center">Clube</th>
                        <th className="px-3 py-3 text-center">Gols</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 text-sm">
                      {topScorers.map((a, idx) => {
                        const club = getTimeById(a.time_id);
                        const extra = ligaMeta.athleteExtraById[a.id];
                        return (
                          <tr key={a.id} className="hover:bg-white/[0.03]">
                            <td className="px-3 py-3 text-center font-mono-num font-medium text-slate-300 tabular-nums">
                              {idx + 1}
                            </td>
                            <td className="px-2 py-3">
                              {a.foto_url ? (
                                <ResilientImage
                                  src={a.foto_url}
                                  alt={a.nome}
                                  className="w-8 h-8 rounded-full object-cover border border-white/10"
                                />
                              ) : (
                                <div className="w-8 h-8 rounded-full bg-white/10 border border-white/10 flex items-center justify-center text-[11px] font-bold text-slate-200">
                                  {(extra?.apelido || a.nome).slice(0, 2).toUpperCase()}
                                </div>
                              )}
                            </td>
                            <td className="px-3 py-3 font-medium text-white">
                              {extra?.apelido || a.nome}
                            </td>
                            <td className="px-3 py-3">
                              <div className="flex items-center justify-center">
                                <TeamCrest team={club} size="xs" />
                              </div>
                            </td>
                            <td className="px-3 py-3 text-center font-bold text-white text-base font-mono-num tabular-nums">
                              {a.gols}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {champTab === 'financials' && (
            <div className="space-y-5">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#22c55e]">
                Financeiro e Contabilidade PIX
              </h2>

              {/* Chave PIX Oficial da Liga (Recebimento de Clubes) */}
              <form
                onSubmit={handleSaveLeaguePix}
                className="bg-[#101713] border border-[#22c55e]/25 p-4 sm:p-6 rounded-2xl space-y-4"
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-[#22c55e]" />
                      <span>Chave PIX Oficial da Liga</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Todos os QR Codes de taxas de inscrição e multas por cartões dos
                      clubes caem diretamente nesta conta da Liga para pagar arbitragem e
                      mesários.
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-xl text-[11px] font-bold ${
                      ligaMeta.leaguePixKey
                        ? 'bg-[#22c55e]/15 text-[#22c55e]'
                        : 'bg-amber-400/15 text-amber-300'
                    }`}
                  >
                    {ligaMeta.leaguePixKey ? 'PIX Ativo' : 'Não Configurada'}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Chave PIX da Liga (CNPJ, e-mail, celular ou aleatória)
                    </label>
                    <input
                      type="text"
                      value={leaguePixKeyInput}
                      onChange={(e) => setLeaguePixKeyInput(e.target.value)}
                      placeholder="Ex: 12.345.678/0001-99 ou financeiro@liga.com.br"
                      className="w-full min-h-[42px] bg-[#0B100D] border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Nome do Recebedor no Banco
                    </label>
                    <input
                      type="text"
                      value={leaguePixReceiverInput}
                      onChange={(e) => setLeaguePixReceiverInput(e.target.value)}
                      placeholder={leagueName.toUpperCase()}
                      className="w-full min-h-[42px] bg-[#0B100D] border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Cidade
                    </label>
                    <input
                      type="text"
                      value={leaguePixCityInput}
                      onChange={(e) => setLeaguePixCityInput(e.target.value)}
                      placeholder={leagueCity.toUpperCase()}
                      className="w-full min-h-[42px] bg-[#0B100D] border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="min-h-[40px] px-4 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-bold cursor-pointer"
                  >
                    Salvar Chave PIX da Liga
                  </button>
                </div>
              </form>

              {/* Fechamento de Contabilidade (Entradas x Saídas PIX) */}
              {accounting && (
                <div className="bg-[#101713] border border-white/10 p-4 sm:p-6 rounded-2xl space-y-5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                        <Wallet className="w-4 h-4 text-[#22c55e]" />
                        <span>Fechamento de Contabilidade (Entradas × Saídas PIX)</span>
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Recebimentos dos clubes via PIX comparados aos repasses PIX para
                        árbitros, bandeiras e mesários.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="p-3.5 rounded-2xl bg-[#0B100D] border border-[#22c55e]/25">
                      <p className="text-[11px] font-semibold text-slate-400 flex items-center gap-1.5">
                        <ArrowDownCircle className="w-3.5 h-3.5 text-[#22c55e]" />
                        <span>Entradas Recebidas (PIX)</span>
                      </p>
                      <p className="font-display text-2xl font-extrabold text-[#22c55e] tabular-nums mt-1">
                        {formatCurrencyBRL(accounting.totalEntradasRecebidas)}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        Taxas: {formatCurrencyBRL(accounting.entradasTaxasRecebidas)} ·
                        Multas: {formatCurrencyBRL(accounting.entradasMultasRecebidas)}
                      </p>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-[#0B100D] border border-amber-400/25">
                      <p className="text-[11px] font-semibold text-slate-400">
                        A Receber dos Clubes
                      </p>
                      <p className="font-display text-2xl font-extrabold text-amber-300 tabular-nums mt-1">
                        {formatCurrencyBRL(accounting.totalEntradasPendentes)}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        {accounting.clubesTaxaPagaCount}/{accounting.totalClubesCount}{' '}
                        inscrições pagas · {accounting.totalAmarelos} CA /{' '}
                        {accounting.totalVermelhos} CV
                      </p>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-[#0B100D] border border-rose-500/25">
                      <p className="text-[11px] font-semibold text-slate-400 flex items-center gap-1.5">
                        <ArrowUpCircle className="w-3.5 h-3.5 text-rose-400" />
                        <span>Saídas Pagas (Arbitragem)</span>
                      </p>
                      <p className="font-display text-2xl font-extrabold text-rose-300 tabular-nums mt-1">
                        {formatCurrencyBRL(accounting.saidasArbitragemPagas)}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        A pagar em jogos encerrados:{' '}
                        {formatCurrencyBRL(accounting.saidasArbitragemLiberadasPendentes)}
                      </p>
                    </div>

                    <div
                      className={`p-3.5 rounded-2xl bg-[#0B100D] border ${
                        accounting.saldoCaixaAtual >= 0
                          ? 'border-[#22c55e]/35'
                          : 'border-rose-500/40'
                      }`}
                    >
                      <p className="text-[11px] font-semibold text-slate-400">
                        Saldo em Caixa Atual
                      </p>
                      <p
                        className={`font-display text-2xl font-extrabold tabular-nums mt-1 ${
                          accounting.saldoCaixaAtual >= 0
                            ? 'text-[#22c55e]'
                            : 'text-rose-400'
                        }`}
                      >
                        {formatCurrencyBRL(accounting.saldoCaixaAtual)}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        Projeção c/ campo:{' '}
                        {formatCurrencyBRL(accounting.saldoProjetadoFinal)}
                      </p>
                    </div>
                  </div>

                  {/* Entradas PIX dos Clubes */}
                  <div className="space-y-2.5">
                    <h4 className="text-sm font-bold text-white">
                      Recebimentos dos Clubes (Inscrição e Multas por Cartões)
                    </h4>
                    {accounting.clubRows.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        Nenhum clube inscrito neste campeonato.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {accounting.clubRows.map((row) => {
                          const claim =
                            ligaMeta.clubPixClaimsByKey?.[
                              `${selectedChamp.id}:${row.clubId}`
                            ];
                          return (
                            <div
                              key={row.clubId}
                              className="p-3 rounded-xl bg-[#0B100D] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                            >
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-bold text-white">
                                    {row.clubName} ({row.clubSigla})
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                      row.status === 'paid'
                                        ? 'bg-[#22c55e]/15 text-[#22c55e]'
                                        : 'bg-amber-400/15 text-amber-300'
                                    }`}
                                  >
                                    {row.status === 'paid'
                                      ? 'Quitado'
                                      : `Em aberto: ${formatCurrencyBRL(
                                          row.totalPending
                                        )}`}
                                  </span>
                                  {claim && row.totalPending > 0.01 && (
                                    <span className="px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-300 text-[10px] font-bold inline-flex items-center gap-1">
                                      <BellRing className="w-3 h-3" />
                                      <span>Avisou PIX</span>
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-400 tabular-nums">
                                  Inscrição: {formatCurrencyBRL(row.registrationFee)} (
                                  {row.registrationPaid ? 'Paga' : 'Pendente'}) · Cartões
                                  ({row.yellows} CA / {row.reds} CV):{' '}
                                  {formatCurrencyBRL(row.totalFines)} (Pago:{' '}
                                  {formatCurrencyBRL(row.paidFines)})
                                </p>
                              </div>

                              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setClubPixModalTarget({
                                      clubId: row.clubId,
                                      campeonatoId: selectedChamp.id,
                                      initialMode: 'all',
                                    })
                                  }
                                  className="min-h-[34px] px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                                >
                                  <QrCode className="w-3.5 h-3.5 text-[#22c55e]" />
                                  <span>QR Code PIX</span>
                                </button>
                                {row.totalPending > 0.01 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void confirmClubPixPayment({
                                        campeonatoId: selectedChamp.id,
                                        clubId: row.clubId,
                                        mode: 'all',
                                      })
                                    }
                                    className="min-h-[34px] px-3 rounded-lg bg-[#22c55e] hover:bg-emerald-400 text-slate-950 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <ShieldCheck className="w-3.5 h-3.5" />
                                    <span>Confirmar PIX</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Saídas PIX: Arbitragem e Mesários */}
                  <div className="space-y-2.5 pt-2 border-t border-white/10">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h4 className="text-sm font-bold text-white">
                        Saídas PIX para Arbitragem & Mesários (Jogos Encerrados)
                      </h4>
                      <span className="text-[11px] text-slate-400 tabular-nums">
                        {accounting.paidOfficialMatchesCount}/
                        {accounting.finishedMatchesCount} jogos quitados
                      </span>
                    </div>

                    {accounting.pendingOfficialMatches.length === 0 ? (
                      <div className="p-3 rounded-xl bg-[#22c55e]/10 border border-[#22c55e]/30 text-xs text-[#22c55e] font-semibold flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>
                          {accounting.finishedMatchesCount === 0
                            ? 'Nenhum jogo encerrado com repasse pendente no momento.'
                            : 'Todos os árbitros, bandeiras e mesários dos jogos encerrados já foram pagos!'}
                        </span>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {accounting.pendingOfficialMatches.map(
                          ({ partida, summary }) => {
                            const home = getTimeById(partida.time_casa_id);
                            const away = getTimeById(partida.time_fora_id);
                            return (
                              <div
                                key={partida.id}
                                className="p-3 rounded-xl bg-[#0B100D] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                              >
                                <div className="min-w-0">
                                  <p className="font-bold text-white truncate">
                                    Rodada {partida.rodada}:{' '}
                                    {home?.sigla ?? 'CASA'} {partida.gols_casa} ×{' '}
                                    {partida.gols_fora} {away?.sigla ?? 'FORA'}
                                  </p>
                                  <p className="text-[11px] text-slate-400 tabular-nums">
                                    {summary.paidOfficials}/{summary.totalOfficials}{' '}
                                    oficiais pagos · Pendente:{' '}
                                    <strong className="text-rose-300">
                                      {formatCurrencyBRL(summary.pendingAmount)}
                                    </strong>
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setPixPaymentPartidaId(partida.id)}
                                  className="min-h-[34px] px-3.5 rounded-lg bg-[#22c55e] hover:bg-emerald-400 text-slate-950 font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                                >
                                  <QrCode className="w-3.5 h-3.5" />
                                  <span>Pagar Arbitragem PIX</span>
                                </button>
                              </div>
                            );
                          }
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <form
                onSubmit={handleSaveFinancials}
                className="bg-[#101713] border border-white/10 p-4 sm:p-6 rounded-2xl space-y-6"
              >
                {!(champTeams.length > 0 && champMatches.length > 0) && (
                  <div className="text-center p-4 rounded-xl border border-dashed border-amber-500/40 bg-amber-500/10 text-amber-200 text-xs sm:text-sm">
                    Cadastre os clubes e gere a tabela de jogos para calcular a taxa de inscrição
                    por clube automaticamente.
                  </div>
                )}

                <div>
                  <h3 className="text-base sm:text-lg font-semibold text-white mb-3">
                    Custos por Jogo
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {(
                      [
                        { key: 'refereeFee', label: 'Árbitro' },
                        { key: 'assistantFee', label: 'Auxiliar (Bandeira)' },
                        { key: 'tableOfficialFee', label: 'Mesário' },
                        { key: 'fieldFee', label: 'Taxa do Campo' },
                      ] as const
                    ).map((field) => (
                      <div key={field.key}>
                        <label className="block text-xs sm:text-sm font-medium text-slate-300 mb-1">
                          {field.label}
                        </label>
                        <div className="relative">
                          <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 text-xs sm:text-sm">
                            R$
                          </span>
                          <input
                            type="number"
                            min={0}
                            step="1"
                            value={finForm[field.key]}
                            onChange={(e) =>
                              setFinForm((prev) => ({
                                ...prev,
                                [field.key]: parseFloat(e.target.value) || 0,
                              }))
                            }
                            className="w-full min-h-[42px] bg-[#0B100D] border border-white/10 rounded-xl py-2 pr-3 pl-10 text-sm font-mono-num text-white"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-base sm:text-lg font-semibold text-white mb-3">
                    Multas (por cartão)
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs sm:text-sm font-medium text-slate-300 mb-1">
                        Cartão Amarelo
                      </label>
                      <div className="relative">
                        <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 text-xs sm:text-sm">
                          R$
                        </span>
                        <input
                          type="number"
                          min={0}
                          step="1"
                          value={finForm.yellowCardFine}
                          onChange={(e) =>
                            setFinForm((prev) => ({
                              ...prev,
                              yellowCardFine: parseFloat(e.target.value) || 0,
                            }))
                          }
                          className="w-full min-h-[42px] bg-[#0B100D] border border-white/10 rounded-xl py-2 pr-3 pl-10 text-sm font-mono-num text-white"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs sm:text-sm font-medium text-slate-300 mb-1">
                        Cartão Vermelho
                      </label>
                      <div className="relative">
                        <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 text-xs sm:text-sm">
                          R$
                        </span>
                        <input
                          type="number"
                          min={0}
                          step="1"
                          value={finForm.redCardFine}
                          onChange={(e) =>
                            setFinForm((prev) => ({
                              ...prev,
                              redCardFine: parseFloat(e.target.value) || 0,
                            }))
                          }
                          className="w-full min-h-[42px] bg-[#0B100D] border border-white/10 rounded-xl py-2 pr-3 pl-10 text-sm font-mono-num text-white"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-base sm:text-lg font-semibold text-white mb-3">
                    Prazos e Regras
                  </h3>
                  <div>
                    <label className="block text-xs sm:text-sm font-medium text-slate-300 mb-1">
                      Data Limite para Inscrição de Jogadores
                    </label>
                    <input
                      type="date"
                      value={finForm.playerRegistrationDeadline || ''}
                      onChange={(e) =>
                        setFinForm((prev) => ({
                          ...prev,
                          playerRegistrationDeadline: e.target.value,
                        }))
                      }
                      className="w-full min-h-[42px] bg-[#0B100D] border border-white/10 rounded-xl px-3 py-2 text-sm text-white"
                    />
                  </div>
                </div>

                <div className="border-t border-white/10 pt-4 space-y-2 text-sm">
                  <h3 className="text-base sm:text-lg font-semibold text-white mb-2">
                    Resumo do Campeonato
                  </h3>
                  <div className="flex justify-between p-2.5 bg-[#0B100D] rounded-xl">
                    <span className="text-slate-400">
                      Número de Jogos (inclui mata-mata):
                    </span>
                    <span className="font-bold text-white tabular-nums">
                      {champMatches.length}
                    </span>
                  </div>
                  <div className="flex justify-between p-2.5 bg-[#0B100D] rounded-xl">
                    <span className="text-slate-400">Número de Clubes:</span>
                    <span className="font-bold text-white tabular-nums">
                      {champTeams.length}
                    </span>
                  </div>
                  <div className="flex justify-between p-2.5 bg-[#0B100D] rounded-xl">
                    <span className="text-slate-400">Custo Total Estimado:</span>
                    <span className="font-bold text-[#22c55e] tabular-nums">
                      {formatCurrencyBRL(finSummary.totalCost)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center p-3.5 bg-[#22c55e]/10 border border-[#22c55e]/25 rounded-xl mt-3">
                    <span className="font-bold text-[#22c55e]">
                      Taxa de Inscrição por Clube:
                    </span>
                    <span className="font-display text-xl font-extrabold text-[#22c55e] tabular-nums">
                      {formatCurrencyBRL(finSummary.registrationFeePerClub)}
                    </span>
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    className="min-h-[42px] px-5 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 text-sm font-bold cursor-pointer transition-colors"
                  >
                    Salvar Configurações
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {selectedChamp && (
        <FixtureWizardModal
          isOpen={wizardOpen}
          onClose={() => setWizardOpen(false)}
          campeonatoId={selectedChamp.id}
          campeonatoNome={selectedChamp.nome}
          clubCount={champTeams.length}
          hasExistingMatches={champMatches.length > 0}
        />
      )}

      <EditMatchModal
        key={editingMatch?.id ?? 'closed'}
        match={editingMatch}
        onClose={() => setEditingMatch(null)}
      />
    </div>
  );
};
