import React, { useState } from 'react';
import {
  BellRing,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  DollarSign,
  Edit3,
  ExternalLink,
  ImagePlus,
  KeyRound,
  Loader2,
  MessageCircle,
  Plus,
  QrCode,
  RefreshCw,
  ShieldAlert,
  Star,
  Trash2,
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
  isLeagueAdminRole,
  TECHNICAL_ROLES,
} from '../lib/ligaFullUtils';
import {
  Atleta,
  ChampionshipFinancials,
  Partida,
  Time,
} from '../types/league';
import { ResilientImage } from './ResilientImage';
import { TeamCrest } from './TeamCrest';

interface ClubCardAccordionProps {
  club: Time;
  positionIndex: number;
  champMatches: Partida[];
  registrationDeadline?: string;
  campeonatoId?: string;
  championshipName?: string;
  financials?: ChampionshipFinancials;
  registrationFeePerClub?: number;
}

export const ClubCardAccordion: React.FC<ClubCardAccordionProps> = ({
  club,
  positionIndex,
  champMatches,
  registrationDeadline,
  campeonatoId,
  championshipName,
  financials,
  registrationFeePerClub = 0,
}) => {
  const {
    role,
    atletas,
    eventos,
    ligaMeta,
    leagueName,
    getTimeById,
    getAtletaById,
    updateTeamDetails,
    toggleTeamAprovado,
    toggleTeamTaxaPaga,
    toggleClubRoundFinePaid,
    setClubPixModalTarget,
    generateClubAccessToken,
    openClubPortal,
    createAthlete,
    updateAthleteDetails,
    deleteAthlete,
    addTechnicalStaff,
    updateTechnicalStaff,
    deleteTechnicalStaff,
    isFanOfAthlete,
    toggleFavoriteAthlete,
    getAthleteFanCount,
    showToast,
  } = useLeague();

  const isAdmin = isLeagueAdminRole(role);

  const [expanded, setExpanded] = useState(false);
  const [openPerf, setOpenPerf] = useState(false);
  const [openPlayers, setOpenPlayers] = useState(true);
  const [openStaff, setOpenStaff] = useState(false);
  const [openFinancials, setOpenFinancials] = useState(false);

  // Edit Club Form
  const [editingClub, setEditingClub] = useState(false);
  const [clubNome, setClubNome] = useState(club.nome);
  const [clubSigla, setClubSigla] = useState(club.sigla);
  const [clubWhatsapp, setClubWhatsapp] = useState(
    ligaMeta.clubExtraById[club.id]?.whatsapp ?? ''
  );
  const [clubEscudoFile, setClubEscudoFile] = useState<File | null>(null);
  const [savingClub, setSavingClub] = useState(false);

  // Add Athlete Form
  const [showAddPlayer, setShowAddPlayer] = useState(false);
  const [pNome, setPNome] = useState('');
  const [pApelido, setPApelido] = useState('');
  const [pPosicao, setPPosicao] = useState<string>('Meio-campo');
  const [pCpf, setPCpf] = useState('');
  const [pNasc, setPNasc] = useState('');
  const [pFoto, setPFoto] = useState<File | null>(null);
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

  // Technical Staff Form
  const [showAddStaff, setShowAddStaff] = useState(false);
  const [staffNome, setStaffNome] = useState('');
  const [staffCargo, setStaffCargo] = useState<string>('Técnico');
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [editStaffNome, setEditStaffNome] = useState('');
  const [editStaffCargo, setEditStaffCargo] = useState('');

  const roster = atletas.filter((a) => a.time_id === club.id);
  const staffList = ligaMeta.staffByClubId[club.id] ?? [];
  const whatsapp = ligaMeta.clubExtraById[club.id]?.whatsapp ?? '';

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

  const deadlinePassed = Boolean(
    registrationDeadline &&
      new Date(`${registrationDeadline}T23:59:59`).getTime() < Date.now()
  );

  // Per-round card fines calculation matching LigaFull (Br(club, champ))
  const effectiveCampId = campeonatoId || club.campeonato_id || '';
  const fin =
    financials ??
    (effectiveCampId ? ligaMeta.financialsByChamp[effectiveCampId] : undefined) ??
    DEFAULT_FINANCIALS;

  const roundFines = React.useMemo(() => {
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
          date: string | null;
          fine: number;
        }[];
      }
    >();

    eventos.forEach((ev) => {
      if (ev.tipo !== 'cartao_amarelo' && ev.tipo !== 'cartao_vermelho') return;
      const m = matchById.get(ev.partida_id);
      if (!m) return;
      const belongsToClub =
        ev.time_id === club.id || (ev.atleta_id && rosterIds.has(ev.atleta_id));
      if (!belongsToClub) return;

      const fine =
        ev.tipo === 'cartao_amarelo' ? fin.yellowCardFine : fin.redCardFine;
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
        date: m.data_hora,
        fine,
      });
      byRound.set(m.rodada, entry);
    });

    return Array.from(byRound.values()).sort((a, b) => a.round - b.round);
  }, [champMatches, club.id, eventos, fin.redCardFine, fin.yellowCardFine, getAtletaById, ligaMeta.athleteExtraById, roster]);

  const champFinePaid = Boolean(
    effectiveCampId
      ? ligaMeta.finePaidByClubChamp?.[`${effectiveCampId}:${club.id}`]
      : false
  );
  const unpaidFinesTotal = roundFines.reduce((sum, rf) => {
    const roundKey = `${effectiveCampId}:${club.id}:${rf.round}`;
    const stored = ligaMeta.finePaidByClubRound?.[roundKey];
    const paid = stored !== undefined ? Boolean(stored) : champFinePaid;
    return paid ? sum : sum + rf.totalFine;
  }, 0);

  const totalToPay = (club.taxa_paga ? 0 : registrationFeePerClub) + unpaidFinesTotal;
  const clubPixClaim = effectiveCampId
    ? ligaMeta.clubPixClaimsByKey?.[`${effectiveCampId}:${club.id}`]
    : undefined;
  const clubAccessToken = ligaMeta.clubAdminTokens?.[club.id];
  const clubAccessUrl =
    clubAccessToken && typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?token=${clubAccessToken}`
      : '';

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
      setClubEscudoFile(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao atualizar clube.');
    } finally {
      setSavingClub(false);
    }
  };

  const handleCreatePlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pNome.trim()) return;
    setSavingPlayer(true);
    try {
      await createAthlete({
        timeId: club.id,
        nome: pNome,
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
      setShowAddPlayer(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao cadastrar atleta.');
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
    if (!editingAthlete) return;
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
      showToast(err instanceof Error ? err.message : 'Erro ao atualizar jogador.');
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

  const whatsappDigits = whatsapp.replace(/\D/g, '');
  const whatsappUrl =
    whatsappDigits.length >= 10
      ? `https://wa.me/55${whatsappDigits}?text=${encodeURIComponent(
          `Olá! Painel do clube ${club.nome} (${club.sigla}) na ${leagueName}.`
        )}`
      : null;

  return (
    <article className="bg-[#101713] border border-white/10 rounded-2xl overflow-hidden">
      {/* Accordion Header */}
      <div className="p-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
        >
          <TeamCrest team={club} size="md" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-base font-bold text-white truncate">{club.nome}</p>
              <span className="text-xs font-mono-num text-slate-400">{club.sigla}</span>
            </div>
            <p className="text-xs text-slate-400 tabular-nums mt-0.5">
              {positionIndex + 1}º lugar · {roster.length} atleta(s) · {club.pontos} pts ·{' '}
              <span className={club.aprovado ? 'text-[#22c55e]' : 'text-amber-300'}>
                {club.aprovado ? 'Aprovado' : 'Pendente'}
              </span>
            </p>
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setExpanded(true);
                setEditingClub((v) => !v);
              }}
              aria-label={`Editar ${club.nome}`}
              className="min-h-[40px] min-w-[40px] rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 flex items-center justify-center cursor-pointer"
            >
              <Edit3 className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-label={expanded ? 'Recolher clube' : 'Expandir clube'}
            className="min-h-[40px] min-w-[40px] rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 flex items-center justify-center cursor-pointer"
          >
            {expanded ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Expanded Body */}
      {expanded && (
        <div className="px-4 pb-4 pt-2 border-t border-white/10 space-y-3">
          {/* Admin Quick Bar & Club Editor */}
          {isAdmin && editingClub && (
            <form
              onSubmit={(e) => void handleSaveClub(e)}
              className="p-4 rounded-xl bg-[#0B100D] border border-white/10 space-y-3"
            >
              <p className="text-xs font-bold text-[#22c55e]">
                Editar Dados do Clube
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  required
                  value={clubNome}
                  onChange={(e) => setClubNome(e.target.value)}
                  placeholder="Nome do clube"
                  className="sm:col-span-2 min-h-[42px] px-3 rounded-xl bg-[#101713] border border-white/10 text-sm text-white"
                />
                <input
                  type="text"
                  required
                  maxLength={4}
                  value={clubSigla}
                  onChange={(e) => setClubSigla(e.target.value.toUpperCase())}
                  placeholder="Sigla"
                  className="min-h-[42px] px-3 rounded-xl bg-[#101713] border border-white/10 text-sm text-white uppercase"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="tel"
                  value={clubWhatsapp}
                  onChange={(e) => setClubWhatsapp(formatPhoneBR(e.target.value))}
                  placeholder="WhatsApp (XX) XXXXX-XXXX"
                  className="min-h-[42px] px-3 rounded-xl bg-[#101713] border border-white/10 text-sm text-white"
                />
                <label className="min-h-[42px] px-3 rounded-xl bg-[#101713] border border-dashed border-white/20 flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <ImagePlus className="w-4 h-4 text-[#22c55e] shrink-0" />
                  <span className="truncate">
                    {clubEscudoFile ? clubEscudoFile.name : 'Alterar escudo'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setClubEscudoFile(e.target.files?.[0] ?? null)}
                    className="hidden"
                  />
                </label>
              </div>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => void toggleTeamAprovado(club.id)}
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                    club.aprovado
                      ? 'bg-[#22c55e]/15 text-[#22c55e]'
                      : 'bg-amber-400/15 text-amber-300'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{club.aprovado ? 'Clube Aprovado' : 'Aprovar Clube'}</span>
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingClub(false)}
                    className="min-h-[38px] px-3 rounded-xl bg-white/5 text-xs font-semibold text-slate-300 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={savingClub}
                    className="min-h-[38px] px-4 rounded-xl bg-[#22c55e] text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    {savingClub && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Salvar Alterações</span>
                  </button>
                </div>
              </div>
            </form>
          )}

          {whatsappUrl && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#0B100D] border border-white/10 text-xs">
              <span className="text-slate-300 truncate">
                WhatsApp do Clube: <strong className="text-white">{whatsapp}</strong>
              </span>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[34px] px-3 rounded-lg bg-[#22c55e]/15 text-[#22c55e] font-bold inline-flex items-center gap-1.5 shrink-0"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Chamar no WhatsApp</span>
              </a>
            </div>
          )}

          {/* 1. Desempenho no Campeonato */}
          <div className="rounded-xl bg-[#0B100D] border border-white/10 overflow-hidden">
            <button
              type="button"
              onClick={() => setOpenPerf((v) => !v)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-slate-200 cursor-pointer"
            >
              <span>Desempenho no Campeonato</span>
              {openPerf ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>
            {openPerf && (
              <div className="px-3.5 pb-3.5 pt-1 border-t border-white/5 space-y-3 text-xs">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-slate-400">
                    Posição:{' '}
                    <strong className="text-white tabular-nums">
                      {positionIndex + 1}º lugar
                    </strong>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-400 mr-1">Últimos 5:</span>
                    {recentResults.length === 0 ? (
                      <span className="text-slate-500">Sem jogos encerrados</span>
                    ) : (
                      recentResults.map((res, i) => (
                        <span
                          key={i}
                          title={
                            res === 'V' ? 'Vitória' : res === 'E' ? 'Empate' : 'Derrota'
                          }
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="p-2.5 rounded-xl bg-[#101713] border border-white/5">
                    <p className="text-[11px] text-slate-400 mb-1">Último Resultado</p>
                    {lastMatch ? (
                      <div className="flex items-center gap-2 font-semibold text-white">
                        <TeamCrest team={getTimeById(lastMatch.time_casa_id)} size="xs" />
                        <span>{getTimeById(lastMatch.time_casa_id)?.sigla}</span>
                        <span className="tabular-nums text-[#22c55e]">
                          {lastMatch.gols_casa} x {lastMatch.gols_fora}
                        </span>
                        <span>{getTimeById(lastMatch.time_fora_id)?.sigla}</span>
                        <TeamCrest team={getTimeById(lastMatch.time_fora_id)} size="xs" />
                      </div>
                    ) : (
                      <span className="text-slate-500">Nenhum jogo encerrado</span>
                    )}
                  </div>

                  <div className="p-2.5 rounded-xl bg-[#101713] border border-white/5">
                    <p className="text-[11px] text-slate-400 mb-1">Próximo Jogo</p>
                    {nextMatch ? (
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 font-semibold text-white">
                          <TeamCrest
                            team={getTimeById(nextMatch.time_casa_id)}
                            size="xs"
                          />
                          <span>{getTimeById(nextMatch.time_casa_id)?.sigla}</span>
                          <span className="text-slate-400">vs</span>
                          <span>{getTimeById(nextMatch.time_fora_id)?.sigla}</span>
                          <TeamCrest
                            team={getTimeById(nextMatch.time_fora_id)}
                            size="xs"
                          />
                        </div>
                        <p className="text-[11px] text-slate-400">
                          Rodada {nextMatch.rodada} · {nextMatch.local_campo ?? 'A definir'}
                        </p>
                      </div>
                    ) : (
                      <span className="text-slate-500">Sem próximo confronto</span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 2. Jogadores */}
          <div className="rounded-xl bg-[#0B100D] border border-white/10 overflow-hidden">
            <button
              type="button"
              onClick={() => setOpenPlayers((v) => !v)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-slate-200 cursor-pointer"
            >
              <span>Jogadores ({roster.length})</span>
              {openPlayers ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>

            {openPlayers && (
              <div className="px-3.5 pb-3.5 pt-2 border-t border-white/5 space-y-2.5">
                {deadlinePassed && (
                  <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-2">
                    Prazo de inscrição encerrado em{' '}
                    {new Date(`${registrationDeadline}T12:00:00`).toLocaleDateString(
                      'pt-BR'
                    )}
                    .
                  </p>
                )}

                {isAdmin && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setShowAddPlayer((v) => !v)}
                      className="min-h-[36px] px-3 rounded-lg bg-[#22c55e]/15 text-[#22c55e] text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Adicionar Jogador</span>
                    </button>
                  </div>
                )}

                {isAdmin && showAddPlayer && (
                  <form
                    onSubmit={(e) => void handleCreatePlayer(e)}
                    className="p-3 rounded-xl bg-[#101713] border border-white/10 space-y-2.5"
                  >
                    <input
                      type="text"
                      required
                      value={pNome}
                      onChange={(e) => setPNome(e.target.value)}
                      placeholder="Nome completo do jogador"
                      className="w-full min-h-[40px] px-3 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-white"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={pApelido}
                        onChange={(e) => setPApelido(e.target.value)}
                        placeholder="Apelido"
                        className="min-h-[40px] px-3 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-white"
                      />
                      <select
                        value={pPosicao}
                        onChange={(e) => setPPosicao(e.target.value)}
                        className="min-h-[40px] px-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-white"
                      >
                        {BR_POSITIONS.map((pos) => (
                          <option key={pos} value={pos}>
                            {pos}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={pCpf}
                        onChange={(e) => setPCpf(formatCPF(e.target.value))}
                        placeholder="CPF"
                        className="min-h-[40px] px-3 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-white"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="date"
                        value={pNasc}
                        onChange={(e) => setPNasc(e.target.value)}
                        className="min-h-[40px] px-3 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-white"
                      />
                      <label className="min-h-[40px] px-3 rounded-lg bg-[#0B100D] border border-dashed border-white/20 flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                        <ImagePlus className="w-3.5 h-3.5 text-[#22c55e] shrink-0" />
                        <span className="truncate">
                          {pFoto ? pFoto.name : 'Foto do atleta (opcional)'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => setPFoto(e.target.files?.[0] ?? null)}
                          className="hidden"
                        />
                      </label>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAddPlayer(false)}
                        className="min-h-[36px] px-3 rounded-lg bg-white/5 text-xs text-slate-300 cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={savingPlayer}
                        className="min-h-[36px] px-4 rounded-lg bg-[#22c55e] text-slate-950 text-xs font-bold cursor-pointer"
                      >
                        Salvar Jogador
                      </button>
                    </div>
                  </form>
                )}

                {roster.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-3">
                    Nenhum jogador cadastrado neste clube.
                  </p>
                ) : (
                  <ul className="divide-y divide-white/5">
                    {roster.map((a) => {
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
                          <li key={a.id} className="py-2.5 space-y-2">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <input
                                type="text"
                                value={editingAthlete.nome}
                                onChange={(e) =>
                                  setEditingAthlete({
                                    ...editingAthlete,
                                    nome: e.target.value,
                                  })
                                }
                                placeholder="Nome"
                                className="sm:col-span-2 min-h-[38px] px-2.5 rounded-lg bg-[#101713] border border-white/10 text-xs text-white"
                              />
                              <input
                                type="text"
                                value={editApelido}
                                onChange={(e) => setEditApelido(e.target.value)}
                                placeholder="Apelido"
                                className="min-h-[38px] px-2.5 rounded-lg bg-[#101713] border border-white/10 text-xs text-white"
                              />
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <select
                                value={editingAthlete.posicao}
                                onChange={(e) =>
                                  setEditingAthlete({
                                    ...editingAthlete,
                                    posicao: e.target.value,
                                  })
                                }
                                className="min-h-[38px] px-2 rounded-lg bg-[#101713] border border-white/10 text-xs text-white"
                              >
                                {BR_POSITIONS.map((pos) => (
                                  <option key={pos} value={pos}>
                                    {pos}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                value={editCpf}
                                onChange={(e) => setEditCpf(formatCPF(e.target.value))}
                                placeholder="CPF"
                                className="min-h-[38px] px-2.5 rounded-lg bg-[#101713] border border-white/10 text-xs text-white"
                              />
                            </div>
                            <div className="flex items-center justify-end gap-2">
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
                                className="px-3 py-1.5 rounded-lg bg-[#22c55e] text-slate-950 text-xs font-bold cursor-pointer"
                              >
                                Salvar
                              </button>
                            </div>
                          </li>
                        );
                      }

                      return (
                        <li key={a.id} className="py-2.5 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              {a.foto_url ? (
                                <ResilientImage
                                  src={a.foto_url}
                                  alt={a.nome}
                                  className="w-8 h-8 rounded-full object-cover shrink-0 border border-white/10"
                                />
                              ) : (
                                <div className="w-8 h-8 rounded-full bg-white/10 border border-white/10 flex items-center justify-center text-[11px] font-bold text-slate-200 shrink-0">
                                  {(extra?.apelido || a.nome).slice(0, 2).toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                                  <span>{extra?.apelido || a.nome}</span>
                                  {suspStatus.isSuspended && (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px] font-bold">
                                      <ShieldAlert className="w-3 h-3" />
                                      {suspStatus.suspensionRound
                                        ? `SUSPENSO (${suspStatus.suspensionRound}ª R)`
                                        : 'SUSPENSO'}
                                    </span>
                                  )}
                                </p>
                                <p className="text-[11px] text-slate-400 truncate tabular-nums">
                                  {a.posicao} · {a.gols} gol(s) · {a.cartoes_amarelos} AM ·{' '}
                                  {a.cartoes_vermelhos} VM
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => toggleFavoriteAthlete(a.id)}
                                className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                  isFanOfAthlete(a.id)
                                    ? 'bg-amber-400/20 border border-amber-400/50 text-amber-200'
                                    : 'bg-white/5 border border-white/10 text-slate-300 hover:text-white'
                                }`}
                                title={
                                  isFanOfAthlete(a.id)
                                    ? 'Deixar de ser fã'
                                    : 'Virar fã deste jogador'
                                }
                              >
                                <Star
                                  className={`w-3 h-3 ${
                                    isFanOfAthlete(a.id) ? 'fill-amber-300 text-amber-300' : ''
                                  }`}
                                />
                                <span>{isFanOfAthlete(a.id) ? 'Sou Fã' : 'Virar Fã'}</span>
                                {getAthleteFanCount(a.id) > 0 && (
                                  <span className="tabular-nums opacity-80">
                                    ({getAthleteFanCount(a.id)})
                                  </span>
                                )}
                              </button>

                              {isAdmin && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => startEditPlayer(a)}
                                    className="px-2 py-1 rounded-lg bg-white/5 text-[11px] text-sky-300 font-semibold cursor-pointer"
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
                                      className="px-2 py-1 rounded-lg bg-rose-500 text-white text-[11px] font-bold cursor-pointer"
                                    >
                                      Confirmar
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeletePlayerId(a.id)}
                                      className="px-2 py-1 rounded-lg bg-rose-500/10 text-rose-400 text-[11px] font-semibold cursor-pointer"
                                    >
                                      Excluir
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </div>

                          {suspStatus.cardHistory.length > 0 && (
                            <div className="pl-10 flex flex-wrap gap-2 text-[10px] text-slate-400">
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
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* 3. Comissão Técnica */}
          <div className="rounded-xl bg-[#0B100D] border border-white/10 overflow-hidden">
            <button
              type="button"
              onClick={() => setOpenStaff((v) => !v)}
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-slate-200 cursor-pointer"
            >
              <span className="flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#22c55e]" />
                <span>Comissão Técnica ({staffList.length})</span>
              </span>
              {openStaff ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>

            {openStaff && (
              <div className="px-3.5 pb-3.5 pt-2 border-t border-white/5 space-y-2.5">
                {isAdmin && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setShowAddStaff((v) => !v)}
                      className="min-h-[34px] px-3 rounded-lg bg-[#22c55e]/15 text-[#22c55e] text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Adicionar Membro</span>
                    </button>
                  </div>
                )}

                {isAdmin && showAddStaff && (
                  <form
                    onSubmit={handleCreateStaff}
                    className="p-2.5 rounded-xl bg-[#101713] border border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-2"
                  >
                    <input
                      type="text"
                      required
                      value={staffNome}
                      onChange={(e) => setStaffNome(e.target.value)}
                      placeholder="Nome completo"
                      className="min-h-[38px] px-3 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-white"
                    />
                    <select
                      value={staffCargo}
                      onChange={(e) => setStaffCargo(e.target.value)}
                      className="min-h-[38px] px-2.5 rounded-lg bg-[#0B100D] border border-white/10 text-xs text-white"
                    >
                      {TECHNICAL_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      className="min-h-[38px] px-3 rounded-lg bg-[#22c55e] text-slate-950 text-xs font-bold cursor-pointer"
                    >
                      Salvar Comissão
                    </button>
                  </form>
                )}

                {staffList.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-2">
                    Nenhum membro da comissão técnica cadastrado.
                  </p>
                ) : (
                  <ul className="divide-y divide-white/5 text-xs">
                    {staffList.map((member) => {
                      const isEditingThis = editingStaffId === member.id;
                      if (isEditingThis) {
                        return (
                          <li key={member.id} className="py-2 flex items-center gap-2">
                            <input
                              type="text"
                              value={editStaffNome}
                              onChange={(e) => setEditStaffNome(e.target.value)}
                              className="flex-1 min-h-[34px] px-2.5 rounded-lg bg-[#101713] border border-white/10 text-white"
                            />
                            <select
                              value={editStaffCargo}
                              onChange={(e) => setEditStaffCargo(e.target.value)}
                              className="min-h-[34px] px-2 rounded-lg bg-[#101713] border border-white/10 text-white"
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
                              className="px-2.5 py-1.5 rounded-lg bg-[#22c55e] text-slate-950 font-bold cursor-pointer"
                            >
                              Salvar
                            </button>
                          </li>
                        );
                      }

                      return (
                        <li
                          key={member.id}
                          className="py-2 flex items-center justify-between gap-2"
                        >
                          <span className="text-slate-200">
                            <strong className="text-white">{member.cargo}:</strong>{' '}
                            {member.nome}
                          </span>
                          {isAdmin && (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingStaffId(member.id);
                                  setEditStaffNome(member.nome);
                                  setEditStaffCargo(member.cargo);
                                }}
                                className="text-sky-300 text-[11px] font-semibold cursor-pointer"
                              >
                                Editar
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteTechnicalStaff(club.id, member.id)}
                                aria-label="Excluir membro"
                                className="text-rose-400 p-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* 4. Financeiro do Clube (LigaFull Hg) */}
          {isAdmin && (
            <div className="rounded-xl bg-[#0B100D] border border-white/10 overflow-hidden">
              <button
                type="button"
                onClick={() => setOpenFinancials((v) => !v)}
                className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-bold text-slate-200 cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <DollarSign className="w-3.5 h-3.5 text-[#22c55e]" />
                  <span>Financeiro</span>
                </span>
                {openFinancials ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>

              {openFinancials && (
                <div className="px-3.5 pb-3.5 pt-2 border-t border-white/5 space-y-3 text-xs">
                  {clubPixClaim && totalToPay > 0 && effectiveCampId && (
                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/35 text-sky-200">
                      <span className="flex items-center gap-1.5 font-semibold">
                        <BellRing className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                        <span>
                          Clube informou PIX de {formatCurrencyBRL(clubPixClaim.amount)}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setClubPixModalTarget({
                            clubId: club.id,
                            campeonatoId: effectiveCampId,
                            initialMode: clubPixClaim.mode,
                          })
                        }
                        className="px-2.5 py-1 rounded-lg bg-[#22c55e] text-slate-950 text-[11px] font-bold shrink-0 cursor-pointer"
                      >
                        Conferir PIX
                      </button>
                    </div>
                  )}

                  {/* Taxa de Inscrição */}
                  <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#101713] border border-white/10">
                    <div>
                      <p className="font-semibold text-slate-300">Taxa de Inscrição</p>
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
                          className="min-h-[30px] px-2.5 rounded-lg bg-[#22c55e]/15 border border-[#22c55e]/35 text-[#22c55e] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-[#22c55e]/25"
                        >
                          <QrCode className="w-3 h-3" />
                          <span>PIX</span>
                        </button>
                      )}
                      <span
                        className={`text-[11px] font-bold ${
                          club.taxa_paga ? 'text-[#22c55e]' : 'text-amber-300'
                        }`}
                      >
                        {club.taxa_paga ? 'PAGO' : 'PENDENTE'}
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={club.taxa_paga}
                        aria-label="Alternar pagamento da taxa de inscrição"
                        onClick={() => void toggleTeamTaxaPaga(club.id)}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                          club.taxa_paga ? 'bg-[#22c55e]' : 'bg-slate-600'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                            club.taxa_paga ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  {/* Acesso do Clube */}
                  {club.taxa_paga && (
                    <div className="p-3 rounded-xl bg-[#101713] border border-white/10 space-y-2.5">
                      <div>
                        <p className="font-semibold text-slate-200 flex items-center gap-1.5">
                          <KeyRound className="w-3.5 h-3.5 text-[#22c55e]" />
                          <span>Acesso do Clube</span>
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          Gere um link exclusivo para o próprio clube cadastrar seus jogadores e comissão técnica.
                        </p>
                      </div>

                      {clubAccessToken ? (
                        <div className="space-y-2">
                          <div className="flex flex-wrap gap-2">
                            {whatsappUrl ? (
                              <a
                                href={`https://wa.me/55${whatsappDigits}?text=${encodeURIComponent(
                                  `Olá! Aqui está o seu link de acesso para gerenciar o ${club.nome}${
                                    championshipName ? ` no campeonato ${championshipName}` : ''
                                  }:\n\n${clubAccessUrl}\n\nEste link é único, pessoal e intransferível.`
                                )}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex-1 min-h-[38px] px-3 rounded-lg bg-[#22c55e] text-slate-950 font-bold flex items-center justify-center gap-1.5 hover:bg-emerald-400"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>Enviar Acesso via WhatsApp</span>
                              </a>
                            ) : (
                              <button
                                type="button"
                                disabled
                                className="flex-1 min-h-[38px] px-3 rounded-lg bg-slate-700 text-slate-400 font-bold flex items-center justify-center gap-1.5 cursor-not-allowed"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                <span>Enviar Acesso via WhatsApp</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard
                                  ?.writeText(clubAccessUrl)
                                  .then(() =>
                                    showToast('Link de acesso copiado para a área de transferência!')
                                  )
                                  .catch(() => showToast(`Link: ${clubAccessUrl}`));
                              }}
                              className="min-h-[38px] px-3 rounded-lg bg-white/5 border border-white/10 text-slate-200 font-semibold flex items-center gap-1.5 hover:bg-white/10 cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copiar</span>
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openClubPortal(clubAccessToken)}
                              className="flex-1 min-h-[36px] px-3 rounded-lg bg-sky-500/15 border border-sky-500/35 text-sky-300 font-bold flex items-center justify-center gap-1.5 hover:bg-sky-500/25 cursor-pointer"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>Abrir Portal do Clube</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => generateClubAccessToken(club.id)}
                              title="Invalidar o link atual e gerar um novo"
                              className="min-h-[36px] px-3 rounded-lg bg-white/5 border border-white/10 text-slate-300 font-semibold flex items-center gap-1.5 hover:bg-white/10 cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              <span>Novo Link</span>
                            </button>
                          </div>

                          {!whatsappUrl && (
                            <p className="text-[11px] text-rose-400 text-center">
                              Cadastre o WhatsApp do clube para enviar diretamente por mensagem.
                            </p>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => generateClubAccessToken(club.id)}
                          className="w-full min-h-[38px] px-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold cursor-pointer"
                        >
                          Gerar Link de Acesso
                        </button>
                      )}
                    </div>
                  )}

                  {/* Multas por Rodada */}
                  <div className="p-3 rounded-xl bg-[#101713] border border-white/10 space-y-2.5">
                    <p className="font-semibold text-slate-300">Multas por Rodada</p>
                    {roundFines.length === 0 ? (
                      <p className="text-[11px] text-slate-500 text-center py-1">
                        Nenhuma multa registrada.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {roundFines.map((rf) => {
                          const roundKey = `${effectiveCampId}:${club.id}:${rf.round}`;
                          const storedRound = ligaMeta.finePaidByClubRound?.[roundKey];
                          const isPaid =
                            storedRound !== undefined
                              ? Boolean(storedRound)
                              : champFinePaid;
                          return (
                            <div
                              key={rf.round}
                              className="p-2.5 rounded-lg bg-[#0B100D] border border-white/5 space-y-2"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div>
                                  <span className="font-bold text-white">
                                    {rf.round}ª Rodada:{' '}
                                  </span>
                                  <span className="font-semibold text-rose-400 tabular-nums">
                                    {formatCurrencyBRL(rf.totalFine)}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2">
                                  {!isPaid && effectiveCampId && (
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
                                      className="px-2 py-0.5 rounded-md bg-[#22c55e]/15 border border-[#22c55e]/35 text-[#22c55e] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-[#22c55e]/25"
                                    >
                                      <QrCode className="w-3 h-3" />
                                      <span>PIX</span>
                                    </button>
                                  )}
                                  <span
                                    className={`text-[11px] font-bold ${
                                      isPaid ? 'text-[#22c55e]' : 'text-amber-300'
                                    }`}
                                  >
                                    {isPaid ? 'PAGO' : 'PENDENTE'}
                                  </span>
                                  <button
                                    type="button"
                                    role="switch"
                                    aria-checked={isPaid}
                                    aria-label={`Alternar pagamento da multa da ${rf.round}ª rodada`}
                                    onClick={() =>
                                      toggleClubRoundFinePaid(
                                        effectiveCampId,
                                        club.id,
                                        rf.round
                                      )
                                    }
                                    className={`relative inline-flex h-5 w-10 items-center rounded-full transition-colors cursor-pointer ${
                                      isPaid ? 'bg-[#22c55e]' : 'bg-slate-600'
                                    }`}
                                  >
                                    <span
                                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                                        isPaid ? 'translate-x-5' : 'translate-x-1'
                                      }`}
                                    />
                                  </button>
                                </div>
                              </div>
                              <ul className="pl-2 space-y-1 text-[11px] text-slate-400">
                                {rf.cards.map((c, idx) => (
                                  <li key={idx} className="flex items-center gap-2">
                                    <span
                                      className={`w-2 h-3 rounded-[2px] shrink-0 ${
                                        c.tipo === 'cartao_amarelo'
                                          ? 'bg-amber-400'
                                          : 'bg-rose-500'
                                      }`}
                                    />
                                    <span className="truncate">
                                      {c.playerName}
                                      {c.date
                                        ? ` (${new Date(c.date).toLocaleDateString('pt-BR', {
                                            day: '2-digit',
                                            month: '2-digit',
                                          })})`
                                        : ''}
                                    </span>
                                    <span className="ml-auto font-mono-num tabular-nums text-slate-300">
                                      {formatCurrencyBRL(c.fine)}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Total a Pagar + Cobrança PIX */}
                  <div className="flex items-center justify-between gap-3 flex-wrap p-3 rounded-xl bg-rose-500/10 border border-rose-500/25">
                    <div>
                      <span className="font-bold text-rose-300">Total a Pagar:</span>
                      <p className="font-display text-xl font-extrabold text-rose-300 tabular-nums">
                        {formatCurrencyBRL(totalToPay)}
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
                        className="min-h-[38px] px-3.5 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <QrCode className="w-4 h-4" />
                        <span>
                          {totalToPay > 0
                            ? 'Gerar / Confirmar PIX'
                            : 'Ver Comprovante PIX'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </article>
  );
};
