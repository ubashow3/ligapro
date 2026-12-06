import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  DollarSign,
  Edit3,
  ImagePlus,
  KeyRound,
  Loader2,
  Plus,
  QrCode,
  ShieldAlert,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import {
  BR_POSITIONS,
  DEFAULT_FINANCIALS,
  formatCPF,
  formatCurrencyBRL,
  formatPhoneBR,
  getPlayerSuspensionStatus,
  getTeamRecentResults,
  TECHNICAL_ROLES,
} from '../lib/ligaFullUtils';
import { Atleta } from '../types/league';
import { ResilientImage } from './ResilientImage';
import { TeamCrest } from './TeamCrest';

type ClubPortalTab = 'players' | 'staff';

export const ClubPortalView: React.FC = () => {
  const {
    loading,
    campeonatos,
    times,
    atletas,
    partidas,
    eventos,
    ligaMeta,
    leagueName,
    activeClubPortalToken,
    resolveClubByToken,
    exitClubPortal,
    getTimeById,
    getAtletaById,
    updateTeamDetails,
    createAthlete,
    updateAthleteDetails,
    deleteAthlete,
    addTechnicalStaff,
    updateTechnicalStaff,
    deleteTechnicalStaff,
    setClubPixModalTarget,
    showToast,
  } = useLeague();

  const club = resolveClubByToken(activeClubPortalToken);

  const [tab, setTab] = useState<ClubPortalTab>('players');
  const [openPerf, setOpenPerf] = useState(false);
  const [openFin, setOpenFin] = useState(false);

  // Edit club details
  const [editingClub, setEditingClub] = useState(false);
  const [clubNome, setClubNome] = useState('');
  const [clubSigla, setClubSigla] = useState('');
  const [clubWhatsapp, setClubWhatsapp] = useState('');
  const [clubEscudoFile, setClubEscudoFile] = useState<File | null>(null);
  const [savingClub, setSavingClub] = useState(false);

  // Add Athlete Form
  const [showAddPlayer, setShowAddPlayer] = useState(false);
  const [pNome, setPNome] = useState('');
  const [pApelido, setPApelido] = useState('');
  const [pCpf, setPCpf] = useState('');
  const [pNasc, setPNasc] = useState('');
  const [pPosicao, setPPosicao] = useState<string>('Meio-campo');
  const [pFoto, setPFoto] = useState<File | null>(null);
  const [pFotoPreview, setPFotoPreview] = useState<string | null>(null);
  const [savingPlayer, setSavingPlayer] = useState(false);

  // Edit / Delete Athlete
  const [editingAthlete, setEditingAthlete] = useState<Atleta | null>(null);
  const [editApelido, setEditApelido] = useState('');
  const [editCpf, setEditCpf] = useState('');
  const [editNasc, setEditNasc] = useState('');
  const [editFoto, setEditFoto] = useState<File | null>(null);
  const [confirmDeletePlayerId, setConfirmDeletePlayerId] = useState<string | null>(
    null
  );

  // Technical Staff
  const [showAddStaff, setShowAddStaff] = useState(false);
  const [staffNome, setStaffNome] = useState('');
  const [staffCargo, setStaffCargo] = useState<string>('Técnico');
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [editStaffNome, setEditStaffNome] = useState('');
  const [editStaffCargo, setEditStaffCargo] = useState('');

  const champ = useMemo(
    () =>
      club?.campeonato_id
        ? campeonatos.find((c) => c.id === club.campeonato_id) ?? campeonatos[0]
        : campeonatos[0],
    [campeonatos, club?.campeonato_id]
  );

  const champTeams = useMemo(() => {
    const filtered = champ
      ? times.filter((t) => !t.campeonato_id || t.campeonato_id === champ.id)
      : times;
    return [...filtered].sort((a, b) => {
      if (b.pontos !== a.pontos) return b.pontos - a.pontos;
      if (b.vitorias !== a.vitorias) return b.vitorias - a.vitorias;
      const sgA = a.gols_pro - a.gols_contra;
      const sgB = b.gols_pro - b.gols_contra;
      if (sgB !== sgA) return sgB - sgA;
      return b.gols_pro - a.gols_pro;
    });
  }, [champ, times]);

  const champMatches = useMemo(
    () =>
      champ
        ? partidas.filter((p) => !p.campeonato_id || p.campeonato_id === champ.id)
        : partidas,
    [champ, partidas]
  );

  const roster = useMemo(
    () => (club ? atletas.filter((a) => a.time_id === club.id) : []),
    [atletas, club]
  );

  const effectiveCampId = club?.campeonato_id || champ?.id || '';
  const financials =
    (effectiveCampId ? ligaMeta.financialsByChamp[effectiveCampId] : undefined) ??
    DEFAULT_FINANCIALS;

  const roundFines = useMemo(() => {
    if (!club) return [];
    const matchById = new Map(champMatches.map((m) => [m.id, m]));
    const rosterIds = new Set(roster.map((a) => a.id));
    const byRound = new Map<
      number,
      {
        round: number;
        totalFine: number;
        cards: {
          tipo: 'cartao_amarelo' | 'cartao_vermelho';
          playerName: string;
          fine: number;
        }[];
      }
    >();

    eventos.forEach((ev) => {
      if (ev.tipo !== 'cartao_amarelo' && ev.tipo !== 'cartao_vermelho') return;
      const m = matchById.get(ev.partida_id);
      if (!m) return;
      const belongs =
        ev.time_id === club.id || (ev.atleta_id && rosterIds.has(ev.atleta_id));
      if (!belongs) return;
      const fine =
        ev.tipo === 'cartao_amarelo'
          ? financials.yellowCardFine
          : financials.redCardFine;
      const player = getAtletaById(ev.atleta_id);
      const extra = ev.atleta_id ? ligaMeta.athleteExtraById[ev.atleta_id] : undefined;
      const entry = byRound.get(m.rodada) ?? {
        round: m.rodada,
        totalFine: 0,
        cards: [],
      };
      entry.totalFine += fine;
      entry.cards.push({
        tipo: ev.tipo,
        playerName: extra?.apelido || player?.nome || 'Atleta',
        fine,
      });
      byRound.set(m.rodada, entry);
    });
    return Array.from(byRound.values()).sort((a, b) => a.round - b.round);
  }, [
    champMatches,
    club,
    eventos,
    financials.redCardFine,
    financials.yellowCardFine,
    getAtletaById,
    ligaMeta.athleteExtraById,
    roster,
  ]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#080C0A] flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-slate-300 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-[#22c55e]" />
          <span>Validando link exclusivo do clube...</span>
        </div>
      </div>
    );
  }

  if (!club) {
    return (
      <div className="min-h-screen bg-[#080C0A] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#101713] border border-rose-500/35 rounded-3xl p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl font-bold text-white">
            Link de Acesso Inválido ou Expirado
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Este link exclusivo não corresponde a nenhum clube ativo neste dispositivo.
            Solicite ao <strong>Administrador da Liga</strong> um novo link pelo WhatsApp.
          </p>
          <button
            type="button"
            onClick={exitClubPortal}
            className="min-h-[44px] px-5 rounded-xl bg-[#22c55e] text-slate-950 text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Voltar para a Liga</span>
          </button>
        </div>
      </div>
    );
  }

  const standingIdx = champTeams.findIndex((t) => t.id === club.id);
  const standingPosition = standingIdx >= 0 ? standingIdx + 1 : null;
  const recentResults = getTeamRecentResults(club.id, champMatches, 5);
  const lastMatch = champMatches
    .filter(
      (m) =>
        m.status === 'encerrado' &&
        (m.time_casa_id === club.id || m.time_fora_id === club.id)
    )
    .sort((a, b) => b.rodada - a.rodada)[0];
  const nextMatch = champMatches
    .filter(
      (m) =>
        m.status !== 'encerrado' &&
        (m.time_casa_id === club.id || m.time_fora_id === club.id)
    )
    .sort((a, b) => a.rodada - b.rodada)[0];

  const gameCost =
    financials.refereeFee +
    financials.assistantFee * 2 +
    financials.tableOfficialFee +
    financials.fieldFee;
  const totalCampCost = gameCost * champMatches.length;
  const registrationFeePerClub =
    champTeams.length > 0 ? totalCampCost / champTeams.length : 0;
  const champFinePaid = Boolean(
    effectiveCampId
      ? ligaMeta.finePaidByClubChamp?.[`${effectiveCampId}:${club.id}`]
      : false
  );
  const unpaidFinesTotal = roundFines.reduce((sum, rf) => {
    const key = `${effectiveCampId}:${club.id}:${rf.round}`;
    const stored = ligaMeta.finePaidByClubRound?.[key];
    const paid = stored !== undefined ? Boolean(stored) : champFinePaid;
    return paid ? sum : sum + rf.totalFine;
  }, 0);
  const totalDue = (club.taxa_paga ? 0 : registrationFeePerClub) + unpaidFinesTotal;
  const leaguePixKey = (ligaMeta.leaguePixKey ?? '').trim();
  const clubPixClaim = effectiveCampId
    ? ligaMeta.clubPixClaimsByKey?.[`${effectiveCampId}:${club.id}`]
    : undefined;

  const deadline = financials.playerRegistrationDeadline;
  const deadlinePassed = Boolean(
    deadline && new Date(`${deadline}T23:59:59`).getTime() < Date.now()
  );
  const whatsapp = ligaMeta.clubExtraById[club.id]?.whatsapp ?? '';
  const staffList = ligaMeta.staffByClubId[club.id] ?? [];

  const openEditClub = () => {
    setClubNome(club.nome);
    setClubSigla(club.sigla);
    setClubWhatsapp(whatsapp);
    setClubEscudoFile(null);
    setEditingClub(true);
  };

  const handleSaveClub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clubNome.trim() || !clubSigla.trim()) return;
    setSavingClub(true);
    try {
      await updateTeamDetails({
        timeId: club.id,
        nome: clubNome,
        sigla: clubSigla,
        whatsapp: clubWhatsapp,
        escudoFile: clubEscudoFile,
      });
      setEditingClub(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao atualizar clube.');
    } finally {
      setSavingClub(false);
    }
  };

  const handleCreatePlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deadlinePassed || !pNome.trim()) return;
    setSavingPlayer(true);
    try {
      await createAthlete({
        timeId: club.id,
        nome: pNome.toUpperCase(),
        numeroCamisa: 0,
        posicao: pPosicao,
        apelido: pApelido,
        cpf: pCpf,
        dataNascimento: pNasc,
        fotoFile: pFoto,
      });
      setPNome('');
      setPApelido('');
      setPCpf('');
      setPNasc('');
      setPFoto(null);
      setPFotoPreview(null);
      setShowAddPlayer(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao inscrever jogador.');
    } finally {
      setSavingPlayer(false);
    }
  };

  const startEditPlayer = (a: Atleta) => {
    const extra = ligaMeta.athleteExtraById[a.id];
    setEditingAthlete(a);
    setEditApelido(extra?.apelido ?? '');
    setEditCpf(extra?.cpf ?? '');
    setEditNasc(extra?.dataNascimento ?? '');
    setEditFoto(null);
  };

  const handleSavePlayerEdit = async () => {
    if (!editingAthlete || deadlinePassed) return;
    setSavingPlayer(true);
    try {
      await updateAthleteDetails({
        atletaId: editingAthlete.id,
        nome: editingAthlete.nome,
        numeroCamisa: editingAthlete.numero_camisa,
        posicao: editingAthlete.posicao,
        apelido: editApelido,
        cpf: editCpf,
        dataNascimento: editNasc,
        fotoFile: editFoto,
      });
      setEditingAthlete(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao atualizar atleta.');
    } finally {
      setSavingPlayer(false);
    }
  };

  const handleCreateStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffNome.trim()) return;
    addTechnicalStaff(club.id, staffNome, staffCargo);
    setStaffNome('');
    setShowAddStaff(false);
  };

  return (
    <div className="min-h-screen bg-[#080C0A] text-slate-100 pb-16">
      {/* Top Exclusive Access Bar */}
      <header className="sticky top-0 z-30 bg-[#0B120E]/95 backdrop-blur-md border-b border-[#22c55e]/30">
        <div className="max-w-4xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#22c55e]">
            <KeyRound className="w-4 h-4 shrink-0" />
            <span>Acesso Exclusivo do Clube · Link Único</span>
          </div>

          <button
            type="button"
            onClick={exitClubPortal}
            className="min-h-[38px] px-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Voltar ao Sistema</span>
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 pt-6 space-y-5">
        {/* Club Identity Header (matches LigaFull Painel do Clube) */}
        <section className="bg-[#101713] border border-white/15 rounded-3xl p-5 sm:p-6 space-y-4">
          {editingClub ? (
            <form onSubmit={(e) => void handleSaveClub(e)} className="space-y-3">
              <p className="text-xs font-bold text-[#22c55e]">
                Atualizar Dados do Clube
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  required
                  value={clubNome}
                  onChange={(e) => setClubNome(e.target.value)}
                  placeholder="Nome do clube"
                  className="sm:col-span-2 min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
                />
                <input
                  type="text"
                  required
                  maxLength={4}
                  value={clubSigla}
                  onChange={(e) => setClubSigla(e.target.value.toUpperCase())}
                  placeholder="Sigla"
                  className="min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white uppercase"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="tel"
                  value={clubWhatsapp}
                  onChange={(e) => setClubWhatsapp(formatPhoneBR(e.target.value))}
                  placeholder="WhatsApp (XX) XXXXX-XXXX"
                  className="min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
                />
                <label className="min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-dashed border-white/20 flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <ImagePlus className="w-4 h-4 text-[#22c55e] shrink-0" />
                  <span className="truncate">
                    {clubEscudoFile ? clubEscudoFile.name : 'Alterar escudo do clube'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setClubEscudoFile(e.target.files?.[0] ?? null)}
                    className="hidden"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingClub(false)}
                  className="min-h-[40px] px-4 rounded-xl bg-white/5 text-xs font-semibold text-slate-300 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingClub}
                  className="min-h-[40px] px-4 rounded-xl bg-[#22c55e] text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  {savingClub && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Salvar</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <TeamCrest team={club} size="lg" />
                <div className="min-w-0 space-y-0.5">
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white truncate">
                    {club.nome}{' '}
                    <span className="text-base font-mono-num text-slate-400">
                      ({club.sigla})
                    </span>
                  </h1>
                  <p className="text-xs font-mono-num text-slate-400">
                    {whatsapp ? formatPhoneBR(whatsapp) : 'WhatsApp não cadastrado'}
                  </p>
                  <p className="text-xs sm:text-sm text-[#22c55e] font-semibold">
                    Painel do Clube - {champ?.nome ?? leagueName}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={openEditClub}
                className="min-h-[40px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Editar</span>
              </button>
            </div>
          )}
        </section>

        {/* Read-only Accordions: Desempenho no Campeonato + Financeiro */}
        <div className="space-y-3">
          {/* 1. Desempenho */}
          <div className="bg-[#101713] border border-white/10 rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setOpenPerf((v) => !v)}
              className="w-full px-4 py-3.5 flex items-center justify-between text-sm font-bold text-white cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#22c55e]" />
                <span>Desempenho no Campeonato</span>
              </span>
              {openPerf ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>
            {openPerf && (
              <div className="px-4 pb-4 pt-2 border-t border-white/10 space-y-3 text-xs">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-slate-400">
                    Posição:{' '}
                    <strong className="text-white tabular-nums">
                      {standingPosition ? `${standingPosition}º lugar` : 'N/A'}
                    </strong>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-400">Últimos 5 Jogos:</span>
                    {recentResults.length === 0 ? (
                      <span className="text-slate-500">Nenhum jogo finalizado.</span>
                    ) : (
                      recentResults.map((res, i) => (
                        <span
                          key={i}
                          className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center ${
                            res === 'V'
                              ? 'bg-[#22c55e] text-slate-950'
                              : res === 'E'
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-rose-500 text-white'
                          }`}
                        >
                          {res}
                        </span>
                      ))
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-[#0B100D] border border-white/5">
                    <p className="text-[11px] text-slate-400 mb-1">Último Resultado</p>
                    {lastMatch ? (
                      <div className="flex items-center gap-2 font-semibold text-white">
                        <span>{getTimeById(lastMatch.time_casa_id)?.sigla}</span>
                        <span className="text-[#22c55e] tabular-nums">
                          {lastMatch.gols_casa} x {lastMatch.gols_fora}
                        </span>
                        <span>{getTimeById(lastMatch.time_fora_id)?.sigla}</span>
                      </div>
                    ) : (
                      <span className="text-slate-500">N/A</span>
                    )}
                  </div>
                  <div className="p-3 rounded-xl bg-[#0B100D] border border-white/5">
                    <p className="text-[11px] text-slate-400 mb-1">Próximo Jogo</p>
                    {nextMatch ? (
                      <p className="font-semibold text-white">
                        {getTimeById(nextMatch.time_casa_id)?.sigla} vs{' '}
                        {getTimeById(nextMatch.time_fora_id)?.sigla} · Rodada{' '}
                        {nextMatch.rodada}
                      </p>
                    ) : (
                      <span className="text-slate-500">N/A</span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 2. Financeiro (Pagamentos PIX para a Conta da Liga) */}
          <div className="bg-[#101713] border border-white/10 rounded-2xl overflow-hidden">
            <button
              type="button"
              onClick={() => setOpenFin((v) => !v)}
              className="w-full px-4 py-3.5 flex items-center justify-between text-sm font-bold text-white cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-[#22c55e]" />
                <span>Financeiro · Pagamento PIX</span>
              </span>
              {openFin ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>
            {openFin && (
              <div className="px-4 pb-4 pt-2 border-t border-white/10 space-y-3 text-xs">
                {/* Chave PIX Oficial da Liga */}
                <div className="p-3 rounded-xl bg-[#0B100D] border border-white/10 flex items-center justify-between gap-2 flex-wrap">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-slate-400">
                      Chave PIX Oficial da Liga
                    </p>
                    <p className="font-mono-num text-xs font-bold text-emerald-300 truncate mt-0.5">
                      {leaguePixKey || 'Aguardando cadastro da Liga'}
                    </p>
                  </div>
                  {leaguePixKey && (
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard
                          ?.writeText(leaguePixKey)
                          .then(() => showToast('Chave PIX da Liga copiada!'))
                          .catch(() => showToast(`Chave PIX: ${leaguePixKey}`));
                      }}
                      className="min-h-[34px] px-3 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5 text-[#22c55e]" />
                      <span>Copiar Chave</span>
                    </button>
                  )}
                </div>

                {clubPixClaim && totalDue > 0 && (
                  <div className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/35 text-sky-200 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-sky-300 shrink-0" />
                    <span>
                      Aviso enviado: pagamento PIX de{' '}
                      <strong>{formatCurrencyBRL(clubPixClaim.amount)}</strong> em
                      análise pela Liga.
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#0B100D] border border-white/10">
                  <div>
                    <p className="text-slate-300 font-semibold">Taxa de Inscrição</p>
                    <p className="font-display text-xl font-extrabold text-white tabular-nums mt-0.5">
                      {formatCurrencyBRL(registrationFeePerClub)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {!club.taxa_paga && effectiveCampId && (
                      <button
                        type="button"
                        onClick={() =>
                          setClubPixModalTarget({
                            clubId: club.id,
                            campeonatoId: effectiveCampId,
                            initialMode: 'taxa',
                          })
                        }
                        className="min-h-[34px] px-3 rounded-lg bg-[#22c55e] hover:bg-emerald-400 text-slate-950 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>Pagar PIX</span>
                      </button>
                    )}
                    <span
                      className={`font-bold ${
                        club.taxa_paga ? 'text-[#22c55e]' : 'text-amber-300'
                      }`}
                    >
                      {club.taxa_paga ? 'PAGO' : 'PENDENTE'}
                    </span>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-[#0B100D] border border-white/10 space-y-2">
                  <p className="font-semibold text-slate-300">
                    Multas por Cartões (por Rodada)
                  </p>
                  {roundFines.length === 0 ? (
                    <p className="text-slate-500 text-center py-1">
                      Nenhuma multa registrada.
                    </p>
                  ) : (
                    roundFines.map((rf) => {
                      const roundKey = `${effectiveCampId}:${club.id}:${rf.round}`;
                      const storedRound = ligaMeta.finePaidByClubRound?.[roundKey];
                      const paid =
                        storedRound !== undefined
                          ? Boolean(storedRound)
                          : champFinePaid;
                      return (
                        <div
                          key={rf.round}
                          className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#101713]"
                        >
                          <div>
                            <span className="font-bold text-white">
                              {rf.round}ª Rodada:{' '}
                            </span>
                            <span className="text-rose-400 font-semibold tabular-nums">
                              {formatCurrencyBRL(rf.totalFine)}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            {!paid && effectiveCampId && (
                              <button
                                type="button"
                                onClick={() =>
                                  setClubPixModalTarget({
                                    clubId: club.id,
                                    campeonatoId: effectiveCampId,
                                    initialMode: 'multas',
                                    initialRound: rf.round,
                                  })
                                }
                                className="px-2.5 py-1 rounded-lg bg-[#22c55e]/15 border border-[#22c55e]/35 text-[#22c55e] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-[#22c55e]/25"
                              >
                                <QrCode className="w-3 h-3" />
                                <span>PIX</span>
                              </button>
                            )}
                            <span
                              className={`font-bold ${
                                paid ? 'text-[#22c55e]' : 'text-amber-300'
                              }`}
                            >
                              {paid ? 'PAGO' : 'PENDENTE'}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 flex-wrap p-3 rounded-xl bg-rose-500/10 border border-rose-500/25">
                  <div>
                    <span className="font-bold text-rose-300">Total a Pagar:</span>
                    <p className="font-display text-xl font-extrabold text-rose-300 tabular-nums">
                      {formatCurrencyBRL(totalDue)}
                    </p>
                  </div>
                  {effectiveCampId && (
                    <button
                      type="button"
                      onClick={() =>
                        setClubPixModalTarget({
                          clubId: club.id,
                          campeonatoId: effectiveCampId,
                          initialMode: 'all',
                        })
                      }
                      className="min-h-[40px] px-4 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <QrCode className="w-4 h-4" />
                      <span>
                        {totalDue > 0
                          ? 'Pagar Tudo via PIX (QR Code)'
                          : 'Ver Recibo PIX'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Underline Tabs: Jogadores | Comissão Técnica */}
        <div className="border-b border-white/10 flex gap-2">
          <button
            type="button"
            onClick={() => setTab('players')}
            className={`min-h-[44px] px-4 text-sm font-bold border-b-2 cursor-pointer transition-colors ${
              tab === 'players'
                ? 'border-[#22c55e] text-[#22c55e]'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            Jogadores ({roster.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('staff')}
            className={`min-h-[44px] px-4 text-sm font-bold border-b-2 cursor-pointer transition-colors ${
              tab === 'staff'
                ? 'border-[#22c55e] text-[#22c55e]'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            Comissão Técnica ({staffList.length})
          </button>
        </div>

        {/* TAB 1: JOGADORES */}
        {tab === 'players' && (
          <section className="space-y-4">
            {deadlinePassed && (
              <div
                role="alert"
                className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/40 text-xs sm:text-sm text-rose-200"
              >
                <strong>Atenção!</strong> O período de inscrição de jogadores encerrou em{' '}
                {new Date(`${deadline}T12:00:00`).toLocaleDateString('pt-BR')}. Não é mais
                possível adicionar ou editar atletas.
              </div>
            )}

            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-slate-400">
                Cadastre os atletas do <strong>{club.nome}</strong> para ficarem disponíveis na súmula dos jogos.
              </p>
              <button
                type="button"
                disabled={deadlinePassed}
                onClick={() => setShowAddPlayer((v) => !v)}
                className="min-h-[42px] px-4 rounded-xl bg-[#22c55e] hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:cursor-not-allowed"
              >
                <Plus className="w-4 h-4" />
                <span>Adicionar Jogador</span>
              </button>
            </div>

            {showAddPlayer && !deadlinePassed && (
              <form
                onSubmit={(e) => void handleCreatePlayer(e)}
                className="bg-[#101713] border border-white/15 rounded-2xl p-4 sm:p-5 space-y-3"
              >
                <h2 className="font-display text-lg font-bold text-white">
                  Inscrever Novo Jogador
                </h2>

                <input
                  type="text"
                  required
                  value={pNome}
                  onChange={(e) => setPNome(e.target.value)}
                  placeholder="Nome Completo"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white uppercase"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={pApelido}
                    onChange={(e) => setPApelido(e.target.value)}
                    placeholder="Apelido"
                    className="min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
                  />
                  <input
                    type="text"
                    value={pCpf}
                    onChange={(e) => setPCpf(formatCPF(e.target.value))}
                    placeholder="CPF"
                    className="min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="date"
                    value={pNasc}
                    onChange={(e) => setPNasc(e.target.value)}
                    className="min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
                  />
                  <select
                    value={pPosicao}
                    onChange={(e) => setPPosicao(e.target.value)}
                    className="min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
                  >
                    {BR_POSITIONS.map((pos) => (
                      <option key={pos} value={pos}>
                        {pos}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-3">
                  {pFotoPreview ? (
                    <img
                      src={pFotoPreview}
                      alt="Prévia"
                      className="w-11 h-11 rounded-full object-cover border border-white/15 shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-white/10 shrink-0" />
                  )}
                  <label className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-dashed border-white/20 flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <ImagePlus className="w-4 h-4 text-[#22c55e] shrink-0" />
                    <span className="truncate">
                      {pFoto ? pFoto.name : 'Foto do jogador (opcional)'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const f = e.target.files?.[0] ?? null;
                        setPFoto(f);
                        setPFotoPreview(f ? URL.createObjectURL(f) : null);
                      }}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAddPlayer(false)}
                    className="min-h-[40px] px-4 rounded-xl bg-white/5 text-xs font-semibold text-slate-300 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={savingPlayer}
                    className="min-h-[40px] px-5 rounded-xl bg-[#22c55e] text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    {savingPlayer && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Salvar Jogador</span>
                  </button>
                </div>
              </form>
            )}

            <div className="bg-[#101713] border border-white/10 rounded-2xl divide-y divide-white/5">
              {roster.length === 0 ? (
                <p className="p-8 text-center text-sm text-slate-400">
                  Nenhum jogador cadastrado neste clube ainda. Clique em &quot;Adicionar Jogador&quot; acima.
                </p>
              ) : (
                roster.map((a) => {
                  const extra = ligaMeta.athleteExtraById[a.id];
                  const suspStatus = getPlayerSuspensionStatus(
                    a.id,
                    champMatches,
                    eventos,
                    a.suspenso
                  );
                  const isEditing = editingAthlete?.id === a.id;
                  const isConfirmDel = confirmDeletePlayerId === a.id;

                  if (isEditing && editingAthlete) {
                    return (
                      <div key={a.id} className="p-4 space-y-2.5">
                        <input
                          type="text"
                          value={editingAthlete.nome}
                          onChange={(e) =>
                            setEditingAthlete({
                              ...editingAthlete,
                              nome: e.target.value,
                            })
                          }
                          placeholder="Nome Completo"
                          className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-xs text-white uppercase"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={editApelido}
                            onChange={(e) => setEditApelido(e.target.value)}
                            placeholder="Apelido"
                            className="min-h-[40px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-xs text-white"
                          />
                          <input
                            type="text"
                            value={editCpf}
                            onChange={(e) => setEditCpf(formatCPF(e.target.value))}
                            placeholder="CPF"
                            className="min-h-[40px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-xs text-white"
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="date"
                            value={editNasc}
                            onChange={(e) => setEditNasc(e.target.value)}
                            className="min-h-[40px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-xs text-white"
                          />
                          <select
                            value={editingAthlete.posicao}
                            onChange={(e) =>
                              setEditingAthlete({
                                ...editingAthlete,
                                posicao: e.target.value,
                              })
                            }
                            className="min-h-[40px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-xs text-white"
                          >
                            {BR_POSITIONS.map((pos) => (
                              <option key={pos} value={pos}>
                                {pos}
                              </option>
                            ))}
                          </select>
                        </div>
                        <label className="min-h-[40px] px-3 rounded-xl bg-[#0B100D] border border-dashed border-white/20 flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                          <ImagePlus className="w-3.5 h-3.5 text-[#22c55e]" />
                          <span className="truncate">
                            {editFoto ? editFoto.name : 'Trocar foto (opcional)'}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => setEditFoto(e.target.files?.[0] ?? null)}
                            className="hidden"
                          />
                        </label>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingAthlete(null)}
                            className="px-3 py-1.5 rounded-lg bg-white/5 text-xs text-slate-300 cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            disabled={savingPlayer}
                            onClick={() => void handleSavePlayerEdit()}
                            className="px-4 py-1.5 rounded-lg bg-[#22c55e] text-slate-950 text-xs font-bold cursor-pointer"
                          >
                            Salvar
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div key={a.id} className="p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          {a.foto_url ? (
                            <ResilientImage
                              src={a.foto_url}
                              alt={a.nome}
                              className="w-10 h-10 rounded-full object-cover shrink-0 border border-white/10"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-xs font-bold text-slate-200 shrink-0">
                              {(extra?.apelido || a.nome).slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-white truncate flex items-center gap-1.5">
                              <span>{extra?.apelido || a.nome}</span>
                              {suspStatus.isSuspended && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-500/20 text-[10px] font-bold text-rose-300">
                                  <ShieldAlert className="w-3 h-3" />
                                  SUSPENSO
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-slate-400 truncate">
                              {a.posicao}
                              {extra?.apelido ? ` · ${a.nome}` : ''}
                            </p>
                          </div>
                        </div>

                        {!deadlinePassed && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => startEditPlayer(a)}
                              className="px-2.5 py-1.5 rounded-lg bg-white/5 text-xs font-semibold text-sky-300 cursor-pointer"
                            >
                              Editar
                            </button>
                            {isConfirmDel ? (
                              <button
                                type="button"
                                onClick={() => {
                                  void deleteAthlete(a.id);
                                  setConfirmDeletePlayerId(null);
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-rose-500 text-white text-xs font-bold cursor-pointer"
                              >
                                Confirmar
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeletePlayerId(a.id)}
                                className="px-2.5 py-1.5 rounded-lg bg-rose-500/10 text-rose-400 text-xs font-semibold cursor-pointer"
                              >
                                Excluir
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {suspStatus.cardHistory.length > 0 && (
                        <div className="pl-13 flex flex-wrap gap-2 text-[10px] text-slate-400">
                          {suspStatus.cardHistory.map((ch, idx) => (
                            <span key={idx} className="inline-flex items-center gap-1">
                              <span
                                className={`w-2 h-3 rounded-[2px] inline-block ${
                                  ch.tipo === 'cartao_amarelo'
                                    ? 'bg-amber-400'
                                    : 'bg-rose-500'
                                }`}
                              />
                              <span>{ch.rodada}ª Rodada</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </section>
        )}

        {/* TAB 2: COMISSÃO TÉCNICA */}
        {tab === 'staff' && (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-slate-400">
                Cadastre técnico, auxiliares, preparador físico e dirigentes do{' '}
                <strong>{club.nome}</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowAddStaff((v) => !v)}
                className="min-h-[42px] px-4 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Adicionar Membro</span>
              </button>
            </div>

            {showAddStaff && (
              <form
                onSubmit={handleCreateStaff}
                className="bg-[#101713] border border-white/15 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5"
              >
                <input
                  type="text"
                  required
                  value={staffNome}
                  onChange={(e) => setStaffNome(e.target.value)}
                  placeholder="Nome Completo"
                  className="min-h-[42px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
                />
                <select
                  value={staffCargo}
                  onChange={(e) => setStaffCargo(e.target.value)}
                  className="min-h-[42px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
                >
                  {TECHNICAL_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="min-h-[42px] px-4 rounded-xl bg-[#22c55e] text-slate-950 text-xs font-bold cursor-pointer"
                >
                  Salvar Membro
                </button>
              </form>
            )}

            <div className="bg-[#101713] border border-white/10 rounded-2xl divide-y divide-white/5">
              {staffList.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <Users className="w-7 h-7 text-slate-500 mx-auto" />
                  <p className="text-sm text-slate-400">
                    Nenhum membro da comissão técnica cadastrado ainda.
                  </p>
                </div>
              ) : (
                staffList.map((member) => {
                  if (editingStaffId === member.id) {
                    return (
                      <div key={member.id} className="p-4 flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={editStaffNome}
                          onChange={(e) => setEditStaffNome(e.target.value)}
                          className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-xs text-white"
                        />
                        <select
                          value={editStaffCargo}
                          onChange={(e) => setEditStaffCargo(e.target.value)}
                          className="min-h-[38px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-xs text-white"
                        >
                          {TECHNICAL_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            updateTechnicalStaff(
                              club.id,
                              member.id,
                              editStaffNome,
                              editStaffCargo
                            );
                            setEditingStaffId(null);
                          }}
                          className="min-h-[38px] px-3.5 rounded-xl bg-[#22c55e] text-slate-950 text-xs font-bold cursor-pointer"
                        >
                          Salvar
                        </button>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={member.id}
                      className="p-4 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-bold text-white">{member.nome}</p>
                        <p className="text-xs text-[#22c55e]">{member.cargo}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingStaffId(member.id);
                            setEditStaffNome(member.nome);
                            setEditStaffCargo(member.cargo);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-white/5 text-xs font-semibold text-sky-300 cursor-pointer"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteTechnicalStaff(club.id, member.id)}
                          aria-label="Remover membro"
                          className="p-2 rounded-lg text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
};
