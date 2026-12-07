import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Edit3,
  Flag,
  Loader2,
  Lock,
  MapPin,
  Pause,
  Play,
  Plus,
  QrCode,
  RectangleVertical,
  RotateCcw,
  Save,
  ShieldAlert,
  Timer,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import {
  canUserEditMatchSumula,
  DEFAULT_FINANCIALS,
  formatCurrencyBRL,
  getAssignedMatchesForOfficial,
  getPlayerSuspensionStatus,
  isLeagueAdminRole,
  isMatchOfficialRole,
  isUserAssignedTableOfficial,
} from '../lib/ligaFullUtils';
import { buildMatchPaymentBreakdown } from '../lib/pixUtils';
import { MatchEventType } from '../types/league';
import { AthleteDetailModal } from './ClubAthleteDetailModal';
import { EditMatchModal } from './EditMatchModal';
import { TeamCrest } from './TeamCrest';

type SumulaMode = 'sheet' | 'live';

interface PlayerSheetStat {
  shirtNumber: string;
  goals: number;
  yellows: number;
  reds: number;
}

function formatDateTimeFull(iso: string | null): string {
  if (!iso) return 'Data e horário a definir';
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return 'Data a definir';
    const dayMonth = dt.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
    });
    const weekday = dt
      .toLocaleDateString('pt-BR', { weekday: 'long' })
      .split('-')[0];
    const time = dt.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    });
    return `${dayMonth} • ${weekday} • ${time}`;
  } catch {
    return 'Data a definir';
  }
}

export const SumulaModule: React.FC = () => {
  const {
    role,
    currentUser,
    partidas,
    atletas,
    eventos,
    perfis,
    ligaMeta,
    sumulaPartidaId,
    setSumulaPartidaId,
    setPixPaymentPartidaId,
    getTimeById,
    getAtletaById,
    startMatch,
    recordMatchEvent,
    finishMatch,
    saveSumulaSheet,
    setActiveTab,
    openAuthModal,
    showToast,
  } = useLeague();

  const [mode, setMode] = useState<SumulaMode>('sheet');
  const [sheetTeamSide, setSheetTeamSide] = useState<'home' | 'away'>('home');
  const [sheetStats, setSheetStats] = useState<Record<string, PlayerSheetStat>>({});
  const [savingSheet, setSavingSheet] = useState(false);
  const [editDetailsOpen, setEditDetailsOpen] = useState(false);
  const [inspectedAthleteId, setInspectedAthleteId] = useState<string | null>(null);

  const [period, setPeriod] = useState<'1º Tempo' | 'Intervalo' | '2º Tempo'>('1º Tempo');
  const [minute, setMinute] = useState(1);
  const [seconds, setSeconds] = useState(0);
  const [isRunning, setIsRunning] = useState(false);

  const [modalType, setModalType] = useState<MatchEventType | null>(null);
  const [finishStep, setFinishStep] = useState<0 | 1 | 2>(0);

  const [eventTeamId, setEventTeamId] = useState('');
  const [eventAtletaId, setEventAtletaId] = useState('');
  const [eventAssistId, setEventAssistId] = useState('');
  const [eventMinuto, setEventMinuto] = useState(1);
  const [eventShirtNumber, setEventShirtNumber] = useState('');

  const partida = partidas.find((p) => p.id === sumulaPartidaId) ?? partidas[0];

  const homeTeam = getTimeById(partida?.time_casa_id);
  const awayTeam = getTimeById(partida?.time_fora_id);

  const homePlayers = useMemo(
    () =>
      partida
        ? atletas
            .filter((a) => a.time_id === partida.time_casa_id)
            .sort((a, b) => a.nome.localeCompare(b.nome))
        : [],
    [atletas, partida]
  );

  const awayPlayers = useMemo(
    () =>
      partida
        ? atletas
            .filter((a) => a.time_id === partida.time_fora_id)
            .sort((a, b) => a.nome.localeCompare(b.nome))
        : [],
    [atletas, partida]
  );

  const champMatches = useMemo(
    () =>
      partida?.campeonato_id
        ? partidas.filter((p) => p.campeonato_id === partida.campeonato_id)
        : partidas,
    [partida?.campeonato_id, partidas]
  );

  const matchEvents = useMemo(
    () =>
      partida
        ? eventos
            .filter((ev) => ev.partida_id === partida.id)
            .sort((a, b) => b.minuto - a.minuto)
        : [],
    [eventos, partida]
  );

  // Sync Tabela Rápida state strictly from per-match lineupNumbers (blank "" when unassigned) & events
  useEffect(() => {
    if (!partida) return;
    const savedNumbers = ligaMeta.matchExtraById[partida.id]?.lineupNumbers ?? {};
    const nextStats: Record<string, PlayerSheetStat> = {};
    const players = [...homePlayers, ...awayPlayers];
    players.forEach((p) => {
      const pEvents = eventos.filter(
        (ev) => ev.partida_id === partida.id && ev.atleta_id === p.id
      );
      const matchShirt = savedNumbers[p.id];
      nextStats[p.id] = {
        shirtNumber:
          matchShirt !== undefined && matchShirt !== null ? String(matchShirt) : '',
        goals: pEvents.filter((ev) => ev.tipo === 'gol').length,
        yellows: pEvents.filter((ev) => ev.tipo === 'cartao_amarelo').length,
        reds: pEvents.filter((ev) => ev.tipo === 'cartao_vermelho').length,
      };
    });
    setSheetStats(nextStats);
  }, [awayPlayers, eventos, homePlayers, ligaMeta.matchExtraById, partida]);

  useEffect(() => {
    if (!isRunning || !partida || partida.status === 'encerrado') return;
    const timer = window.setInterval(() => {
      setSeconds((prev) => {
        if (prev >= 59) {
          setMinute((m) => m + 1);
          return 0;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRunning, partida]);

  if (!partida) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 pb-24">
        <div className="bg-[#101713] border border-white/10 rounded-2xl p-8 text-center space-y-3">
          <h1 className="font-display text-2xl font-bold text-white">
            Nenhuma partida disponível para Súmula
          </h1>
          <p className="text-sm text-slate-400">
            Cadastre partidas ou utilize o Construtor de Tabela em Campeonatos.
          </p>
        </div>
      </div>
    );
  }

  const isClosed = partida.status === 'encerrado';
  const isAdmin = isLeagueAdminRole(role);
  const hasOfficialAccess = isMatchOfficialRole(role);
  const canEditThisMatch = canUserEditMatchSumula(
    role,
    currentUser?.perfilId,
    partida.id,
    ligaMeta.matchExtraById
  );
  const assignedMatches =
    role === 'mesario'
      ? getAssignedMatchesForOfficial(
          currentUser?.perfilId,
          partidas,
          ligaMeta.matchExtraById
        )
      : [];

  const sheetHomeGoals = homePlayers.reduce(
    (sum, p) => sum + (sheetStats[p.id]?.goals ?? 0),
    0
  );
  const sheetAwayGoals = awayPlayers.reduce(
    (sum, p) => sum + (sheetStats[p.id]?.goals ?? 0),
    0
  );

  const displayedHomeGoals =
    isClosed || mode === 'live' ? partida.gols_casa : sheetHomeGoals;
  const displayedAwayGoals =
    isClosed || mode === 'live' ? partida.gols_fora : sheetAwayGoals;

  const matchMeta = ligaMeta.matchExtraById[partida.id];
  const lineupNumbers = matchMeta?.lineupNumbers ?? {};
  const resolveOfficial = (id?: string) =>
    id ? perfis.find((p) => p.id === id) : undefined;

  const referee = resolveOfficial(matchMeta?.refereeId);
  const assistant1 = resolveOfficial(matchMeta?.assistant1Id);
  const assistant2 = resolveOfficial(matchMeta?.assistant2Id);
  const tableOfficial = resolveOfficial(matchMeta?.tableOfficialId);

  const matchFinancials =
    (partida.campeonato_id
      ? ligaMeta.financialsByChamp[partida.campeonato_id]
      : undefined) ?? DEFAULT_FINANCIALS;

  const pixPaymentSummary = buildMatchPaymentBreakdown({
    partida,
    matchExtra: matchMeta,
    financials: matchFinancials,
    perfis,
    officialExtraByPerfilId: ligaMeta.officialExtraByPerfilId,
    paymentsMap: ligaMeta.matchOfficialPaymentsByMatchId?.[partida.id],
  });

  const missingNumberPlayers = [...homePlayers, ...awayPlayers].filter((p) => {
    const row = sheetStats[p.id];
    if (!row) return false;
    const hasMatchStats = row.goals > 0 || row.yellows > 0 || row.reds > 0;
    return hasMatchStats && row.shirtNumber.trim() === '';
  });

  const updateShirtField = (atletaId: string, raw: string) => {
    const digitsOnly = raw.replace(/\D/g, '').slice(0, 2);
    setSheetStats((prev) => {
      const current = prev[atletaId] ?? {
        shirtNumber: '',
        goals: 0,
        yellows: 0,
        reds: 0,
      };
      return {
        ...prev,
        [atletaId]: {
          ...current,
          shirtNumber: digitsOnly,
        },
      };
    });
  };

  const updateCountField = (
    atletaId: string,
    field: 'goals' | 'yellows' | 'reds',
    raw: string
  ) => {
    const parsed = Math.max(0, Math.min(20, parseInt(raw, 10) || 0));
    setSheetStats((prev) => {
      const current = prev[atletaId] ?? {
        shirtNumber: '',
        goals: 0,
        yellows: 0,
        reds: 0,
      };
      return {
        ...prev,
        [atletaId]: {
          ...current,
          [field]: parsed,
        },
      };
    });
  };

  const buildSheetPayload = () => {
    const payload: Record<
      string,
      { shirtNumber: number | null; goals: number; yellows: number; reds: number }
    > = {};
    Object.entries(sheetStats).forEach(([id, row]) => {
      const trimmed = row.shirtNumber.trim();
      const parsedNum = trimmed === '' ? null : parseInt(trimmed, 10);
      payload[id] = {
        shirtNumber:
          parsedNum !== null && !Number.isNaN(parsedNum) && parsedNum >= 0
            ? parsedNum
            : null,
        goals: row.goals,
        yellows: row.yellows,
        reds: row.reds,
      };
    });
    return payload;
  };

  const handleSaveSheet = async (finalize: boolean) => {
    setSavingSheet(true);
    try {
      await saveSumulaSheet({
        partidaId: partida.id,
        stats: buildSheetPayload(),
        finalize,
      });
      setFinishStep(0);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao salvar súmula.');
    } finally {
      setSavingSheet(false);
    }
  };

  const openModal = (type: MatchEventType) => {
    if (!canEditThisMatch) return;
    const defaultTeam = partida.time_casa_id;
    const roster = atletas.filter((a) => a.time_id === defaultTeam);
    const firstId = roster[0]?.id ?? '';
    const existingShirt = firstId ? lineupNumbers[firstId] : undefined;
    setEventTeamId(defaultTeam);
    setEventAtletaId(firstId);
    setEventAssistId('');
    setEventMinuto(Math.max(1, minute));
    setEventShirtNumber(
      existingShirt !== undefined && existingShirt !== null
        ? String(existingShirt)
        : ''
    );
    setModalType(type);
  };

  const switchTeamInModal = (teamId: string) => {
    setEventTeamId(teamId);
    const roster = atletas.filter((a) => a.time_id === teamId);
    const firstId = roster[0]?.id ?? '';
    const existingShirt = firstId ? lineupNumbers[firstId] : undefined;
    setEventAtletaId(firstId);
    setEventAssistId('');
    setEventShirtNumber(
      existingShirt !== undefined && existingShirt !== null
        ? String(existingShirt)
        : ''
    );
  };

  const handleSelectAthleteInModal = (atletaId: string) => {
    setEventAtletaId(atletaId);
    const existingShirt = lineupNumbers[atletaId];
    setEventShirtNumber(
      existingShirt !== undefined && existingShirt !== null
        ? String(existingShirt)
        : ''
    );
  };

  const handleSubmitEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalType || !eventTeamId || !eventAtletaId) return;
    const trimmedShirt = eventShirtNumber.trim();
    const parsedShirt = trimmedShirt === '' ? null : parseInt(trimmedShirt, 10);
    await recordMatchEvent({
      partidaId: partida.id,
      atletaId: eventAtletaId,
      assistAtletaId:
        modalType === 'gol' && eventAssistId && eventAssistId !== eventAtletaId
          ? eventAssistId
          : undefined,
      timeId: eventTeamId,
      tipo: modalType,
      minuto: eventMinuto,
      shirtNumber:
        parsedShirt !== null && !Number.isNaN(parsedShirt) && parsedShirt >= 0
          ? parsedShirt
          : null,
    });
    setModalType(null);
  };

  const handleFinishMatchLive = async () => {
    setIsRunning(false);
    await finishMatch(partida.id);
    setFinishStep(0);
  };

  const selectedRoster = atletas.filter((a) => a.time_id === eventTeamId);
  const clockDisplay = `${String(minute).padStart(2, '0')}:${String(seconds).padStart(
    2,
    '0'
  )}`;
  const activeSheetRoster = sheetTeamSide === 'home' ? homePlayers : awayPlayers;
  const activeSheetTeam = sheetTeamSide === 'home' ? homeTeam : awayTeam;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-4 pb-24 space-y-5">
      {!hasOfficialAccess && (
        <div className="bg-[#131E18] border border-[#22c55e]/35 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-slate-200">
            Visualização pública da súmula. Entre com uma conta de{' '}
            <strong className="text-[#22c55e]">Mesário</strong>,{' '}
            <strong className="text-[#22c55e]">Admin da Liga</strong> ou{' '}
            <strong className="text-[#22c55e]">Administrador Geral</strong> para preencher e finalizar o jogo.
          </p>
          <button
            type="button"
            onClick={() =>
              openAuthModal(
                'login',
                'Entre com seu e-mail e senha de Mesário ou Administrador da Liga para editar a súmula.'
              )
            }
            className="min-h-[44px] px-4 rounded-xl bg-[#22c55e] text-slate-950 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Entrar como Mesário / Admin
          </button>
        </div>
      )}

      {role === 'mesario' && !canEditThisMatch && (
        <div className="bg-amber-500/10 border border-amber-500/35 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs sm:text-sm text-amber-100">
            <Lock className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
            <p>
              <strong className="text-amber-200">Modo somente leitura:</strong> você pode
              visualizar esta súmula, mas apenas o mesário relacionado pelo administrador da
              liga pode editar ou finalizar este jogo.
            </p>
          </div>
          {assignedMatches[0] && (
            <button
              type="button"
              onClick={() => {
                setIsRunning(false);
                setSumulaPartidaId(assignedMatches[0].id);
              }}
              className="min-h-[40px] px-4 rounded-xl bg-[#22c55e] text-slate-950 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ir para minha súmula
            </button>
          )}
        </div>
      )}

      {role === 'mesario' && canEditThisMatch && (
        <div className="bg-[#131E18] border border-[#22c55e]/35 rounded-2xl px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm text-emerald-100">
          <CheckCircle2 className="w-4 h-4 text-[#22c55e] shrink-0" />
          <span>
            Você está relacionado como <strong className="text-[#22c55e]">Mesário</strong>{' '}
            desta partida — edição da súmula liberada.
          </span>
        </div>
      )}

      {role === 'mesario' && assignedMatches.length > 0 && (
        <div className="bg-[#101713] border border-white/10 rounded-2xl px-4 py-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-400 mr-1">
            Minhas súmulas ({assignedMatches.length}):
          </span>
          {assignedMatches.map((m) => {
            const h = getTimeById(m.time_casa_id);
            const a = getTimeById(m.time_fora_id);
            const active = m.id === partida.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setIsRunning(false);
                  setSumulaPartidaId(m.id);
                }}
                className={`min-h-[34px] px-3 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#22c55e] text-slate-950'
                    : 'bg-[#0B100D] border border-white/15 text-slate-200 hover:border-[#22c55e]/50'
                }`}
              >
                R{m.rodada} · {h?.sigla ?? 'CASA'} x {a?.sigla ?? 'FORA'}
              </button>
            );
          })}
        </div>
      )}

      {/* Top Action Bar (LigaFull Vh: Voltar + Salvar Rascunho + Finalizar Jogo) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setActiveTab('campeonatos')}
          className="min-h-[42px] px-4 rounded-xl bg-white/5 border border-white/10 text-xs sm:text-sm font-bold text-slate-200 hover:bg-white/10 hover:text-white inline-flex items-center gap-2 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {!isClosed && canEditThisMatch && mode === 'sheet' && (
            <>
              <button
                type="button"
                disabled={savingSheet}
                onClick={() => void handleSaveSheet(false)}
                className="min-h-[42px] px-4 rounded-xl bg-white/10 border border-white/15 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 hover:bg-white/15 disabled:opacity-40 cursor-pointer"
              >
                {savingSheet ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>Salvar Rascunho</span>
              </button>
              <button
                type="button"
                disabled={savingSheet}
                onClick={() => setFinishStep(1)}
                className="min-h-[42px] px-4 rounded-xl bg-[#22c55e] text-slate-950 text-xs sm:text-sm font-bold inline-flex items-center gap-2 hover:bg-emerald-400 disabled:opacity-40 cursor-pointer"
              >
                <Flag className="w-4 h-4" />
                <span>Finalizar Jogo</span>
              </button>
            </>
          )}

          {isAdmin && (
            <button
              type="button"
              onClick={() => setEditDetailsOpen(true)}
              className="min-h-[42px] px-3.5 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-slate-200 hover:bg-white/10 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5 text-[#22c55e]" />
              <span>Editar Detalhes</span>
            </button>
          )}
        </div>
      </div>

      {/* Match Picker & Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-[#101713] border border-white/10 self-start">
          <button
            type="button"
            onClick={() => setMode('sheet')}
            className={`min-h-[40px] px-3.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              mode === 'sheet'
                ? 'bg-[#22c55e] text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            <span>Tabela Rápida (Súmula)</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('live')}
            className={`min-h-[40px] px-3.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              mode === 'live'
                ? 'bg-[#22c55e] text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Timer className="w-4 h-4" />
            <span>Ao Vivo (Cronômetro)</span>
          </button>
        </div>

        <div className="w-full sm:w-80">
          <label
            htmlFor="sumula-match-picker"
            className="block text-xs font-medium text-slate-400 mb-1"
          >
            Partida Selecionada (Rodada {partida.rodada})
          </label>
          <select
            id="sumula-match-picker"
            value={partida.id}
            onChange={(e) => {
              setIsRunning(false);
              setSumulaPartidaId(e.target.value);
            }}
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#101713] border border-white/15 text-sm font-semibold text-white focus:outline-none focus:border-[#22c55e]"
          >
            {partidas.map((m) => {
              const h = getTimeById(m.time_casa_id);
              const a = getTimeById(m.time_fora_id);
              const tag =
                m.status === 'ao_vivo'
                  ? 'AO VIVO'
                  : m.status === 'encerrado'
                  ? 'Fechada'
                  : 'Agendado';
              const isAssigned =
                role === 'mesario' &&
                isUserAssignedTableOfficial(
                  currentUser?.perfilId,
                  m.id,
                  ligaMeta.matchExtraById
                );
              const prefix =
                role === 'mesario'
                  ? isAssigned
                    ? `MINHA SÚMULA · ${tag}`
                    : `Somente Leitura · ${tag}`
                  : tag;
              return (
                <option key={m.id} value={m.id}>
                  [{prefix}] {h?.sigla} {m.gols_casa}x{m.gols_fora} {a?.sigla} · R{m.rodada}
                </option>
              );
            })}
          </select>
        </div>
      </div>

      {/* Main Súmula Card (LigaFull Vh Layout) */}
      <section className="bg-[#101713] border border-white/15 rounded-3xl p-5 sm:p-6 space-y-5">
        {/* Title + Súmula Fechada badge */}
        <div className="text-center space-y-2">
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Súmula do Jogo
          </h1>
          {isClosed && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-rose-500/20 border border-rose-500/40 text-xs font-bold text-rose-300">
              <Lock className="w-3.5 h-3.5" />
              <span>Súmula Fechada</span>
            </span>
          )}
        </div>

        {/* Big Scoreboard */}
        <div className="flex items-center justify-between gap-4 py-1">
          <div className="flex flex-col items-center gap-2 flex-1 min-w-0">
            <TeamCrest team={homeTeam} size="lg" />
            <span className="text-sm sm:text-lg font-bold text-white text-center truncate w-full">
              {homeTeam?.nome}
            </span>
          </div>

          <div className="font-display text-5xl sm:text-7xl font-extrabold text-white tabular-nums px-3 shrink-0">
            {displayedHomeGoals} <span className="text-slate-600">x</span>{' '}
            {displayedAwayGoals}
          </div>

          <div className="flex flex-col items-center gap-2 flex-1 min-w-0">
            <TeamCrest team={awayTeam} size="lg" />
            <span className="text-sm sm:text-lg font-bold text-white text-center truncate w-full">
              {awayTeam?.nome}
            </span>
          </div>
        </div>

        {/* LigaFull 2-Column Match Metadata Block */}
        <div className="border-t border-b border-white/10 py-4 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 text-xs sm:text-sm">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400 font-semibold flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#22c55e] shrink-0" />
                Local:
              </span>
              <span className="text-white text-right truncate">
                {partida.local_campo ?? 'A definir'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400 font-semibold flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#22c55e] shrink-0" />
                Data/Hora:
              </span>
              <span className="text-white text-right">
                {formatDateTimeFull(partida.data_hora)}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400 font-semibold">Árbitro:</span>
              <span className="text-white text-right truncate">
                {referee?.nome ?? 'N/A'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400 font-semibold">Assistentes:</span>
              <span className="text-white text-right truncate">
                {[assistant1?.nome, assistant2?.nome].filter(Boolean).join(', ') || 'N/A'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400 font-semibold">Mesário:</span>
              <span className="text-white text-right truncate">
                {tableOfficial?.nome ?? 'N/A'}
              </span>
            </div>
          </div>
        </div>

        {/* MODE 1: TABELA RÁPIDA (EXACT LIGAFULL FLOW) */}
        {mode === 'sheet' && (
          <div className="space-y-4">
            {/* Important Match-Day Shirt Number Notice (apenas para quem preenche a súmula) */}
            {!isClosed && canEditThisMatch && (
              <div className="px-3.5 py-2.5 rounded-xl bg-[#0B100D] border border-white/10 text-xs text-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span>
                  <strong className="text-[#22c55e]">Numeração por jogo:</strong> O campo{' '}
                  <strong className="text-white">Nº</strong> começa em branco em cada súmula e
                  deve ser preenchido com a camisa usada na partida para conferência de cartões
                  com o árbitro.
                </span>
              </div>
            )}

            {missingNumberPlayers.length > 0 && !isClosed && canEditThisMatch && (
              <div className="px-3.5 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/40 text-xs text-amber-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  Atenção: {missingNumberPlayers.length} jogador(es) com gol ou cartão ainda
                  sem o <strong>Nº da camisa</strong> preenchido nesta partida (
                  {missingNumberPlayers
                    .map((p) => ligaMeta.athleteExtraById[p.id]?.apelido || p.nome)
                    .join(', ')}
                  ).
                </span>
              </div>
            )}

            {/* Home vs Away Underline Tabs (matching LigaFull) */}
            <div className="border-b border-white/10 flex">
              <button
                type="button"
                onClick={() => setSheetTeamSide('home')}
                className={`w-1/2 py-3 px-2 text-sm sm:text-base font-semibold border-b-2 flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                  sheetTeamSide === 'home'
                    ? 'border-[#22c55e] text-white'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                <TeamCrest team={homeTeam} size="xs" />
                <span className="truncate">{homeTeam?.nome}</span>
                <span className="font-mono-num text-xs font-bold text-[#22c55e] tabular-nums">
                  ({sheetHomeGoals})
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSheetTeamSide('away')}
                className={`w-1/2 py-3 px-2 text-sm sm:text-base font-semibold border-b-2 flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                  sheetTeamSide === 'away'
                    ? 'border-[#22c55e] text-white'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                <TeamCrest team={awayTeam} size="xs" />
                <span className="truncate">{awayTeam?.nome}</span>
                <span className="font-mono-num text-xs font-bold text-[#22c55e] tabular-nums">
                  ({sheetAwayGoals})
                </span>
              </button>
            </div>

            {/* 6-Column LigaFull Roster Sheet */}
            <div className="bg-[#0B100D] border border-white/10 rounded-2xl overflow-hidden">
              <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between">
                <span className="text-xs font-bold text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#22c55e]" />
                  <span>
                    {activeSheetTeam?.nome} ({activeSheetRoster.length} atletas)
                  </span>
                </span>
              </div>

              {activeSheetRoster.length === 0 ? (
                <p className="p-6 text-center text-sm text-slate-400">
                  Nenhum jogador cadastrado neste time.
                </p>
              ) : (
                <ul className="divide-y divide-white/5">
                  <li className="p-3 grid grid-cols-6 gap-2 text-xs font-bold text-slate-400 bg-white/5">
                    <span className="text-center">Nº</span>
                    <span className="col-span-2">Jogador</span>
                    <span className="text-center">Gols</span>
                    <span className="text-center text-amber-300">CA</span>
                    <span className="text-center text-rose-300">CV</span>
                  </li>

                  {activeSheetRoster.map((player) => {
                    const row = sheetStats[player.id] ?? {
                      shirtNumber: '',
                      goals: 0,
                      yellows: 0,
                      reds: 0,
                    };
                    const apelido = ligaMeta.athleteExtraById[player.id]?.apelido;
                    const suspension = getPlayerSuspensionStatus(
                      player.id,
                      champMatches,
                      eventos,
                      player.suspenso
                    );
                    const disabled = isClosed || !canEditThisMatch;
                    const needsNumber =
                      (row.goals > 0 || row.yellows > 0 || row.reds > 0) &&
                      row.shirtNumber.trim() === '';

                    return (
                      <li
                        key={player.id}
                        className="p-3 grid grid-cols-6 gap-2 items-center hover:bg-white/[0.02] transition-colors"
                      >
                        {/* Nº da camisa no dia do jogo (começa em branco com placeholder "-") */}
                        <div className="flex justify-center">
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={2}
                            disabled={disabled}
                            placeholder="-"
                            value={row.shirtNumber}
                            onChange={(e) => updateShirtField(player.id, e.target.value)}
                            aria-label={`Número da camisa de ${player.nome} neste jogo`}
                            className={`w-12 sm:w-16 min-h-[40px] rounded-lg bg-[#101713] text-center font-mono-num text-sm font-bold text-white placeholder:text-slate-500 disabled:opacity-60 focus:outline-none ${
                              needsNumber
                                ? 'border-2 border-amber-400 text-amber-200'
                                : 'border border-white/15 focus:border-[#22c55e]'
                            }`}
                          />
                        </div>

                        {/* Jogador */}
                        <div className="col-span-2 min-w-0">
                          <button
                            type="button"
                            onClick={() => setInspectedAthleteId(player.id)}
                            title={
                              hasOfficialAccess
                                ? 'Clique para conferir dados de inscrição e detalhes do jogador'
                                : 'Ver detalhes do jogador'
                            }
                            className="w-full text-left group cursor-pointer focus:outline-none"
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="text-sm font-semibold text-white group-hover:text-[#22c55e] underline decoration-white/20 group-hover:decoration-[#22c55e] underline-offset-4 truncate transition-colors">
                                {apelido || player.nome}
                              </p>
                              {suspension.isSuspended && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-[10px] font-bold text-rose-300">
                                  <ShieldAlert className="w-3 h-3" />
                                  SUSPENSO
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-400 truncate">
                              {apelido ? `${player.nome} · ` : ''}
                              {player.posicao}
                              {hasOfficialAccess ? ' · Conferir ficha' : ''}
                            </p>
                          </button>
                        </div>

                        {/* Gols */}
                        <div className="flex justify-center">
                          <input
                            type="number"
                            min={0}
                            max={20}
                            disabled={disabled}
                            value={row.goals}
                            onChange={(e) =>
                              updateCountField(player.id, 'goals', e.target.value)
                            }
                            aria-label={`Gols de ${player.nome}`}
                            className="w-12 sm:w-16 min-h-[40px] rounded-lg bg-[#101713] border border-white/15 text-center font-mono-num text-sm font-bold text-white tabular-nums disabled:opacity-60 focus:outline-none focus:border-[#22c55e]"
                          />
                        </div>

                        {/* CA */}
                        <div className="flex justify-center">
                          <input
                            type="number"
                            min={0}
                            max={5}
                            disabled={disabled}
                            value={row.yellows}
                            onChange={(e) =>
                              updateCountField(player.id, 'yellows', e.target.value)
                            }
                            aria-label={`Cartões amarelos de ${player.nome}`}
                            className="w-12 sm:w-16 min-h-[40px] rounded-lg bg-[#101713] border border-white/15 text-center font-mono-num text-sm font-bold text-amber-300 tabular-nums disabled:opacity-60 focus:outline-none focus:border-amber-400"
                          />
                        </div>

                        {/* CV */}
                        <div className="flex justify-center">
                          <input
                            type="number"
                            min={0}
                            max={2}
                            disabled={disabled}
                            value={row.reds}
                            onChange={(e) =>
                              updateCountField(player.id, 'reds', e.target.value)
                            }
                            aria-label={`Cartões vermelhos de ${player.nome}`}
                            className="w-12 sm:w-16 min-h-[40px] rounded-lg bg-[#101713] border border-white/15 text-center font-mono-num text-sm font-bold text-rose-300 tabular-nums disabled:opacity-60 focus:outline-none focus:border-rose-400"
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Bottom Actions */}
            {!isClosed ? (
              canEditThisMatch ? (
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    disabled={savingSheet}
                    onClick={() => void handleSaveSheet(false)}
                    className="min-h-[46px] px-5 rounded-xl bg-white/10 border border-white/15 text-white text-sm font-bold flex items-center justify-center gap-2 hover:bg-white/15 disabled:opacity-40 cursor-pointer"
                  >
                    {savingSheet ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    <span>Salvar Rascunho</span>
                  </button>

                  <button
                    type="button"
                    disabled={savingSheet}
                    onClick={() => setFinishStep(1)}
                    className="min-h-[46px] px-5 rounded-xl bg-[#22c55e] text-slate-950 text-sm font-bold flex items-center justify-center gap-2 hover:bg-emerald-400 disabled:opacity-40 cursor-pointer"
                  >
                    <Flag className="w-4 h-4" />
                    <span>Finalizar Jogo</span>
                  </button>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-[#0B100D] border border-white/10 flex items-center gap-2.5 text-xs sm:text-sm text-slate-300">
                  <Lock className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>
                    {role === 'mesario'
                      ? 'Súmula em modo somente leitura. Apenas o mesário relacionado pelo administrador da liga pode editar este jogo.'
                      : 'Entre como o mesário relacionado ou administrador da liga para editar esta súmula.'}
                  </span>
                </div>
              )
            ) : (
              <div className="p-4 rounded-2xl bg-[#22c55e]/10 border border-[#22c55e]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-sm text-emerald-200">
                  <Trophy className="w-5 h-5 text-[#22c55e] shrink-0" />
                  <span>
                    Súmula Fechada! Classificação, artilharia e suspensões atualizadas no Supabase.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('campeonatos')}
                  className="min-h-[44px] px-4 rounded-xl bg-[#22c55e] text-slate-950 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Ver Classificação
                </button>
              </div>
            )}
          </div>
        )}

        {/* MODE 2: AO VIVO (CRONÔMETRO) */}
        {mode === 'live' && (
          <div className="space-y-5 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="px-3.5 py-2 rounded-xl bg-[#080C0A] border border-[#22c55e]/40 font-mono-num text-2xl sm:text-3xl font-bold text-[#22c55e] tabular-nums">
                  {clockDisplay}
                </div>

                <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0B100D] border border-white/10">
                  {(['1º Tempo', 'Intervalo', '2º Tempo'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      disabled={isClosed || !canEditThisMatch}
                      onClick={() => {
                        setPeriod(p);
                        if (p === '2º Tempo' && minute < 45) setMinute(46);
                      }}
                      className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors disabled:opacity-50 ${
                        period === p
                          ? 'bg-[#22c55e] text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {partida.status === 'agendado' ? (
                  <button
                    type="button"
                    disabled={!canEditThisMatch}
                    onClick={() => {
                      void startMatch(partida.id);
                      setMinute(1);
                      setSeconds(0);
                      setPeriod('1º Tempo');
                      setIsRunning(true);
                    }}
                    className="min-h-[44px] px-4 rounded-xl bg-[#22c55e] text-slate-950 text-sm font-bold flex items-center gap-2 hover:bg-emerald-400 disabled:opacity-40 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Iniciar Partida</span>
                  </button>
                ) : partida.status === 'ao_vivo' ? (
                  <>
                    <button
                      type="button"
                      disabled={!canEditThisMatch}
                      onClick={() => setIsRunning((r) => !r)}
                      className={`min-h-[44px] px-4 rounded-xl text-sm font-bold flex items-center gap-2 disabled:opacity-40 cursor-pointer ${
                        isRunning
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-[#22c55e] text-slate-950'
                      }`}
                    >
                      {isRunning ? (
                        <>
                          <Pause className="w-4 h-4 fill-current" />
                          <span>Pausar</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4 fill-current" />
                          <span>Iniciar Cronômetro</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={!canEditThisMatch}
                      onClick={() => setMinute((m) => m + 1)}
                      className="min-h-[44px] px-3 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-slate-200 hover:bg-white/10 disabled:opacity-40 cursor-pointer"
                    >
                      +1 min
                    </button>

                    <button
                      type="button"
                      disabled={!canEditThisMatch}
                      onClick={() => {
                        setIsRunning(false);
                        setMinute(0);
                        setSeconds(0);
                      }}
                      className="min-h-[44px] min-w-[44px] rounded-xl bg-white/5 border border-white/10 text-slate-300 flex items-center justify-center hover:bg-white/10 disabled:opacity-40 cursor-pointer"
                      aria-label="Zerar cronômetro"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <span className="text-xs font-bold text-[#22c55e] flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Partida Encerrada</span>
                  </span>
                )}
              </div>
            </div>

            {!isClosed ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  disabled={!canEditThisMatch}
                  onClick={() => openModal('gol')}
                  className="min-h-[56px] px-4 py-3 rounded-2xl bg-[#22c55e] text-slate-950 font-bold text-sm flex items-center justify-center gap-2 hover:bg-emerald-400 disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="w-5 h-5 stroke-[2.5]" />
                  <span>Registrar Gol</span>
                </button>

                <button
                  type="button"
                  disabled={!canEditThisMatch}
                  onClick={() => openModal('cartao_amarelo')}
                  className="min-h-[56px] px-4 py-3 rounded-2xl bg-amber-400/15 border border-amber-400/40 text-amber-300 font-bold text-sm flex items-center justify-center gap-2 hover:bg-amber-400/25 disabled:opacity-40 cursor-pointer"
                >
                  <RectangleVertical className="w-5 h-5 fill-amber-400 text-amber-400" />
                  <span>Cartão Amarelo</span>
                </button>

                <button
                  type="button"
                  disabled={!canEditThisMatch}
                  onClick={() => openModal('cartao_vermelho')}
                  className="min-h-[56px] px-4 py-3 rounded-2xl bg-rose-500/15 border border-rose-500/40 text-rose-300 font-bold text-sm flex items-center justify-center gap-2 hover:bg-rose-500/25 disabled:opacity-40 cursor-pointer"
                >
                  <RectangleVertical className="w-5 h-5 fill-rose-500 text-rose-500" />
                  <span>Cartão Vermelho</span>
                </button>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-[#22c55e]/10 border border-[#22c55e]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-sm text-emerald-200">
                  <Trophy className="w-5 h-5 text-[#22c55e] shrink-0" />
                  <span>
                    Partida encerrada! Pontos, jogos e saldo de gols atualizados no Supabase.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('campeonatos')}
                  className="min-h-[44px] px-4 rounded-xl bg-[#22c55e] text-slate-950 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Ver Classificação
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Events Log (with Match-Day Jersey Number for Referee/Mesário Post-Match Check) */}
      <section className="bg-[#101713] border border-white/10 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold text-white">
            Eventos da Partida ({matchEvents.length})
          </h2>

          {!isClosed && mode === 'live' && canEditThisMatch && (
            <button
              type="button"
              onClick={() => setFinishStep(1)}
              className="min-h-[44px] px-4 rounded-xl bg-white text-slate-950 text-xs sm:text-sm font-bold flex items-center gap-2 hover:bg-slate-200 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Flag className="w-4 h-4" />
              <span>Finalizar Jogo</span>
            </button>
          )}
        </div>

        {isClosed && hasOfficialAccess && (
          <button
            type="button"
            onClick={() => setPixPaymentPartidaId(partida.id)}
            className={`w-full p-4 rounded-2xl border text-left flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors cursor-pointer ${
              pixPaymentSummary.status === 'paid'
                ? 'bg-[#112218] border-[#22c55e]/45 hover:border-[#22c55e]'
                : 'bg-[#0B100D] border-sky-400/35 hover:border-sky-400/70'
            }`}
          >
            <div className="flex items-start sm:items-center gap-3 min-w-0">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  pixPaymentSummary.status === 'paid'
                    ? 'bg-[#22c55e]/20 text-[#22c55e]'
                    : 'bg-sky-500/15 text-sky-300'
                }`}
              >
                {pixPaymentSummary.status === 'paid' ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : (
                  <QrCode className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0 space-y-0.5">
                <p className="text-sm font-bold text-white underline decoration-[#22c55e]/60 underline-offset-4">
                  Link de Pagamento PIX — Mesário, Árbitro e Bandeiras
                </p>
                <p className="text-xs text-slate-300">
                  {pixPaymentSummary.totalOfficials > 0
                    ? `${pixPaymentSummary.totalOfficials} profissional(is) no jogo · Valor no Financeiro: ${formatCurrencyBRL(
                        pixPaymentSummary.totalAmount
                      )}`
                    : 'Nenhum árbitro, bandeira ou mesário escalado — toque para conferir'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
              <span
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 ${
                  pixPaymentSummary.status === 'paid'
                    ? 'bg-[#22c55e] border-[#22c55e] text-slate-950'
                    : pixPaymentSummary.status === 'partial'
                    ? 'bg-amber-400/20 border-amber-400/45 text-amber-200'
                    : 'bg-sky-500/20 border-sky-400/45 text-sky-200'
                }`}
              >
                {pixPaymentSummary.status === 'paid' && (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>
                  {pixPaymentSummary.status === 'paid'
                    ? 'Pago · Pagamento efetuado com sucesso'
                    : pixPaymentSummary.status === 'partial'
                    ? pixPaymentSummary.statusLabel
                    : 'Gerar QR Code PIX'}
                </span>
              </span>
            </div>
          </button>
        )}

        {matchEvents.length === 0 ? (
          <p className="text-sm text-slate-400 py-6 text-center">
            Nenhum evento gravado nesta partida ainda.
          </p>
        ) : (
          <div className="divide-y divide-white/5">
            {matchEvents.map((ev) => {
              const team = getTimeById(ev.time_id);
              const atleta = getAtletaById(ev.atleta_id);
              const apelido = atleta
                ? ligaMeta.athleteExtraById[atleta.id]?.apelido
                : undefined;
              const matchShirt =
                ev.atleta_id !== null && ev.atleta_id !== undefined
                  ? lineupNumbers[ev.atleta_id]
                  : undefined;
              const label =
                ev.tipo === 'gol'
                  ? 'Gol'
                  : ev.tipo === 'assistencia'
                  ? 'Assistência'
                  : ev.tipo === 'cartao_amarelo'
                  ? 'Cartão Amarelo'
                  : 'Cartão Vermelho';

              return (
                <div key={ev.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono-num text-sm font-bold text-[#22c55e] w-9 shrink-0">
                      {ev.minuto}&apos;
                    </span>
                    <TeamCrest team={team} size="xs" />
                    <p className="text-sm font-semibold text-white truncate">
                      {matchShirt !== undefined && (
                        <span className="font-mono-num text-xs text-[#22c55e] mr-1.5">
                          Nº {matchShirt}
                        </span>
                      )}
                      {atleta ? (
                        <button
                          type="button"
                          onClick={() => setInspectedAthleteId(atleta.id)}
                          className="hover:text-[#22c55e] underline decoration-white/20 hover:decoration-[#22c55e] underline-offset-4 cursor-pointer text-left"
                        >
                          {apelido || atleta.nome}
                        </button>
                      ) : (
                        'Atleta'
                      )}{' '}
                      <span className="font-normal text-slate-400">· {label}</span>
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-slate-400 shrink-0">
                    {team?.sigla}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Live Event Modal (Includes Per-Match Camisa Nº) */}
      {modalType && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Registrar evento na súmula"
        >
          <form
            onSubmit={(e) => void handleSubmitEvent(e)}
            className="w-full sm:max-w-md bg-[#101713] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-white">
                {modalType === 'gol'
                  ? 'Registrar Gol'
                  : modalType === 'cartao_amarelo'
                  ? 'Cartão Amarelo'
                  : 'Cartão Vermelho'}
              </h2>
              <button
                type="button"
                onClick={() => setModalType(null)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-300 mb-1.5">
                Equipe
              </span>
              <div className="grid grid-cols-2 gap-2">
                {[homeTeam, awayTeam].map((t) => {
                  if (!t) return null;
                  const active = eventTeamId === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => switchTeamInModal(t.id)}
                      className={`min-h-[48px] px-3 rounded-xl border flex items-center gap-2 text-left cursor-pointer ${
                        active
                          ? 'bg-[#22c55e]/15 border-[#22c55e] text-white'
                          : 'bg-[#0B100D] border-white/10 text-slate-300'
                      }`}
                    >
                      <TeamCrest team={t} size="xs" />
                      <span className="text-xs font-bold truncate">{t.nome}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2.5">
              <div className="col-span-2">
                <label
                  htmlFor="sumula-player"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Atleta
                </label>
                <select
                  id="sumula-player"
                  required
                  value={eventAtletaId}
                  onChange={(e) => handleSelectAthleteInModal(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
                >
                  {selectedRoster.map((a) => {
                    const apelido = ligaMeta.athleteExtraById[a.id]?.apelido;
                    return (
                      <option key={a.id} value={a.id}>
                        {apelido || a.nome} ({a.posicao})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label
                  htmlFor="sumula-shirt"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Nº Camisa
                </label>
                <input
                  id="sumula-shirt"
                  type="text"
                  inputMode="numeric"
                  maxLength={2}
                  placeholder="-"
                  value={eventShirtNumber}
                  onChange={(e) =>
                    setEventShirtNumber(e.target.value.replace(/\D/g, '').slice(0, 2))
                  }
                  className="w-full min-h-[44px] px-2.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm font-mono-num text-center text-white placeholder:text-slate-500"
                />
              </div>

              <div>
                <label
                  htmlFor="sumula-minuto"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Min
                </label>
                <input
                  id="sumula-minuto"
                  type="number"
                  min={1}
                  max={130}
                  required
                  value={eventMinuto}
                  onChange={(e) => setEventMinuto(Number(e.target.value) || 1)}
                  className="w-full min-h-[44px] px-2.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm font-mono-num text-center text-white"
                />
              </div>
            </div>

            {modalType === 'gol' && (
              <div>
                <label
                  htmlFor="sumula-assist"
                  className="block text-xs font-medium text-slate-300 mb-1"
                >
                  Assistência (opcional)
                </label>
                <select
                  id="sumula-assist"
                  value={eventAssistId}
                  onChange={(e) => setEventAssistId(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
                >
                  <option value="">Sem assistência direta</option>
                  {selectedRoster
                    .filter((a) => a.id !== eventAtletaId)
                    .map((a) => {
                      const apelido = ligaMeta.athleteExtraById[a.id]?.apelido;
                      return (
                        <option key={a.id} value={a.id}>
                          {apelido || a.nome} ({a.posicao})
                        </option>
                      );
                    })}
                </select>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setModalType(null)}
                className="min-h-[44px] px-4 rounded-xl bg-white/5 text-sm font-semibold text-slate-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl bg-[#22c55e] text-slate-950 text-sm font-bold hover:bg-emerald-400 cursor-pointer"
              >
                Salvar no Supabase
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 2-Step Confirmation Modal for Finalizar Jogo (Exact LigaFull Flow) */}
      {finishStep > 0 && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Finalizar partida"
        >
          <div className="w-full max-w-sm bg-[#101713] border border-white/15 rounded-3xl p-5 space-y-4">
            {finishStep === 1 ? (
              <>
                <h2 className="font-display text-2xl font-bold text-white">
                  Finalizar esta partida?
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Você tem certeza que deseja <strong>FINALIZAR</strong>{' '}
                  <strong className="text-white">
                    {homeTeam?.sigla}{' '}
                    {mode === 'sheet' ? sheetHomeGoals : partida.gols_casa} x{' '}
                    {mode === 'sheet' ? sheetAwayGoals : partida.gols_fora}{' '}
                    {awayTeam?.sigla}
                  </strong>
                  ? Esta ação é permanente.
                </p>
                {missingNumberPlayers.length > 0 && mode === 'sheet' && (
                  <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl p-2.5">
                    Obs.: {missingNumberPlayers.length} jogador(es) com gol ou cartão estão
                    sem o Nº da camisa preenchido nesta partida.
                  </p>
                )}
                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setFinishStep(0)}
                    className="min-h-[44px] px-4 rounded-xl bg-white/5 text-sm font-semibold text-slate-300 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => setFinishStep(2)}
                    className="min-h-[44px] px-5 rounded-xl bg-[#22c55e] text-slate-950 text-sm font-bold hover:bg-emerald-400 cursor-pointer"
                  >
                    Continuar
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2 className="font-display text-2xl font-bold text-amber-300">
                  CONFIRMAÇÃO FINAL
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Uma vez finalizada, a súmula ficará fechada (<strong>Súmula Fechada</strong>)
                  e não poderá ser alterada. A classificação, artilharia e suspensões serão
                  atualizadas no Supabase. Continuar?
                </p>
                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setFinishStep(0)}
                    className="min-h-[44px] px-4 rounded-xl bg-white/5 text-sm font-semibold text-slate-300 cursor-pointer"
                  >
                    Voltar
                  </button>
                  <button
                    type="button"
                    disabled={savingSheet}
                    onClick={() =>
                      mode === 'sheet'
                        ? void handleSaveSheet(true)
                        : void handleFinishMatchLive()
                    }
                    className="min-h-[44px] px-5 rounded-xl bg-[#22c55e] text-slate-950 text-sm font-bold flex items-center gap-2 hover:bg-emerald-400 cursor-pointer"
                  >
                    {savingSheet && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Confirmar e Fechar Súmula</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      <EditMatchModal
        key={editDetailsOpen ? partida.id : 'closed'}
        match={editDetailsOpen ? partida : null}
        onClose={() => setEditDetailsOpen(false)}
      />

      <AthleteDetailModal
        atletaId={inspectedAthleteId}
        onClose={() => setInspectedAthleteId(null)}
        showRegistrationDocs={hasOfficialAccess}
        matchShirtNumber={
          inspectedAthleteId
            ? sheetStats[inspectedAthleteId]?.shirtNumber ||
              lineupNumbers[inspectedAthleteId] ||
              null
            : null
        }
        matchId={partida.id}
      />
    </div>
  );
};
