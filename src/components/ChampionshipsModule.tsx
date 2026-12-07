import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BellRing,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Copy,
  DollarSign,
  Edit3,
  ImagePlus,
  KeyRound,
  Loader2,
  MessageCircle,
  Plus,
  QrCode,
  Shield,
  ShieldAlert,
  Star,
  Trophy,
  Wallet,
  Wand2,
} from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import {
  canUserEditMatchSumula,
  DEFAULT_FINANCIALS,
  formatCurrencyBRL,
  formatPhoneBR,
  getTeamRecentResults,
  isLeagueAdminRole,
  isUserAssignedTableOfficial,
  resolveChampionshipStandingsGroups,
} from '../lib/ligaFullUtils';
import { computeChampionshipAccounting } from '../lib/pixUtils';
import { ChampionshipFinancials, MatchStatus, Partida } from '../types/league';
import { ClubCardAccordion } from './ClubCardAccordion';
import { EditMatchModal } from './EditMatchModal';
import { FixtureWizardModal } from './FixtureWizardModal';
import { ResilientImage } from './ResilientImage';
import { TeamCrest } from './TeamCrest';

type ChampSubTab = 'matches' | 'clubs' | 'standings' | 'rankings' | 'financeiro';
type RankingCategory = 'goals' | 'assists' | 'fans';

function formatMatchDateLine(iso: string | null) {
  if (!iso) return 'Data e horário a definir';
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return 'Data a definir';
    const dayMonth = date.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
    });
    const weekday = date
      .toLocaleDateString('pt-BR', { weekday: 'short' })
      .replace('.', '');
    const time = date.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    });
    return `${dayMonth} · ${weekday} · ${time}`;
  } catch {
    return 'Data a definir';
  }
}

export const ChampionshipsModule: React.FC = () => {
  const {
    role,
    currentUser,
    campeonatos,
    selectedCampeonatoId,
    setSelectedCampeonatoId,
    times,
    partidas,
    atletas,
    eventos,
    perfis,
    ligaMeta,
    leagueCity,
    leagueName,
    getTimeById,
    setSelectedPartidaId,
    setSumulaPartidaId,
    setPixPaymentPartidaId,
    setClubPixModalTarget,
    setActiveTab,
    createTeam,
    toggleTeamTaxaPaga,
    saveChampionshipFinancials,
    saveLeaguePixConfig,
    toggleClubFinePaid,
    isFanOfAthlete,
    toggleFavoriteAthlete,
    getAthleteFanCount,
    seedUbatubaSampleData,
    seeding,
    showToast,
  } = useLeague();

  const [subTab, setSubTab] = useState<ChampSubTab>('matches');
  const [statusFilter, setStatusFilter] = useState<MatchStatus | 'all'>('all');
  const [rankingCat, setRankingCat] = useState<RankingCategory>('goals');
  const [showAllScorers, setShowAllScorers] = useState(false);
  const [selectedRodada, setSelectedRodada] = useState<number>(1);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [editingMatch, setEditingMatch] = useState<Partida | null>(null);

  // Add Club Inline Form
  const [showAddClub, setShowAddClub] = useState(false);
  const [clubNome, setClubNome] = useState('');
  const [clubSigla, setClubSigla] = useState('');
  const [clubWhatsapp, setClubWhatsapp] = useState('');
  const [clubEscudo, setClubEscudo] = useState<File | null>(null);
  const [savingClub, setSavingClub] = useState(false);

  const activeChamp =
    campeonatos.find((c) => c.id === selectedCampeonatoId) ?? campeonatos[0];

  const champTeams = useMemo(() => {
    const filtered = activeChamp
      ? times.filter((t) => !t.campeonato_id || t.campeonato_id === activeChamp.id)
      : times;

    return [...filtered].sort((a, b) => {
      if (b.pontos !== a.pontos) return b.pontos - a.pontos;
      if (b.vitorias !== a.vitorias) return b.vitorias - a.vitorias;
      const sgA = a.gols_pro - a.gols_contra;
      const sgB = b.gols_pro - b.gols_contra;
      if (sgB !== sgA) return sgB - sgA;
      return b.gols_pro - a.gols_pro;
    });
  }, [activeChamp, times]);

  const allChampMatches = useMemo(() => {
    const filtered = activeChamp
      ? partidas.filter((p) => !p.campeonato_id || p.campeonato_id === activeChamp.id)
      : partidas;
    return [...filtered].sort((a, b) => a.rodada - b.rodada);
  }, [activeChamp, partidas]);

  const standingsData = useMemo(
    () =>
      resolveChampionshipStandingsGroups(
        activeChamp,
        champTeams,
        allChampMatches,
        activeChamp ? ligaMeta.groupsByChampId?.[activeChamp.id] : undefined
      ),
    [activeChamp, allChampMatches, champTeams, ligaMeta.groupsByChampId]
  );

  const availableRounds = useMemo(() => {
    const set = new Set<number>();
    allChampMatches.forEach((m) => set.add(m.rodada));
    const arr = Array.from(set).sort((a, b) => a - b);
    return arr.length > 0 ? arr : [1];
  }, [allChampMatches]);

  useEffect(() => {
    if (!availableRounds.includes(selectedRodada)) {
      const liveMatch = allChampMatches.find((m) => m.status === 'ao_vivo');
      setSelectedRodada(liveMatch?.rodada ?? availableRounds[0] ?? 1);
    }
  }, [allChampMatches, availableRounds, selectedRodada]);

  const roundMatches = useMemo(() => {
    return allChampMatches
      .filter((m) => m.rodada === selectedRodada)
      .filter((m) => statusFilter === 'all' || m.status === statusFilter)
      .sort((a, b) => {
        if (a.status === 'ao_vivo' && b.status !== 'ao_vivo') return -1;
        if (b.status === 'ao_vivo' && a.status !== 'ao_vivo') return 1;
        return 0;
      });
  }, [allChampMatches, selectedRodada, statusFilter]);

  const roundIndex = availableRounds.indexOf(selectedRodada);
  const canPrevRound = roundIndex > 0;
  const canNextRound = roundIndex >= 0 && roundIndex < availableRounds.length - 1;

  // Financials State synced to activeChamp
  const activeFinancials = useMemo(
    () =>
      (activeChamp && ligaMeta.financialsByChamp[activeChamp.id]) ||
      DEFAULT_FINANCIALS,
    [activeChamp, ligaMeta.financialsByChamp]
  );
  const [finForm, setFinForm] = useState<ChampionshipFinancials>(activeFinancials);

  useEffect(() => {
    setFinForm(activeFinancials);
  }, [activeFinancials]);

  const finSummary = useMemo(() => {
    const gameCost =
      finForm.refereeFee +
      finForm.assistantFee * 2 +
      finForm.tableOfficialFee +
      finForm.fieldFee;
    const totalCost = gameCost * allChampMatches.length;
    const registrationFeePerClub =
      champTeams.length > 0 ? totalCost / champTeams.length : 0;
    return { gameCost, totalCost, registrationFeePerClub };
  }, [allChampMatches.length, champTeams.length, finForm]);

  const [quickLeaguePixKey, setQuickLeaguePixKey] = useState(
    ligaMeta.leaguePixKey ?? ''
  );

  useEffect(() => {
    setQuickLeaguePixKey(ligaMeta.leaguePixKey ?? '');
  }, [ligaMeta.leaguePixKey]);

  const accounting = useMemo(() => {
    if (!activeChamp) return null;
    return computeChampionshipAccounting({
      campeonatoId: activeChamp.id,
      champTeams,
      champMatches: allChampMatches,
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
    activeChamp,
    allChampMatches,
    atletas,
    champTeams,
    eventos,
    finForm,
    ligaMeta.finePaidByClubChamp,
    ligaMeta.finePaidByClubRound,
    ligaMeta.matchExtraById,
    ligaMeta.matchOfficialPaymentsByMatchId,
    ligaMeta.officialExtraByPerfilId,
    perfis,
  ]);

  const clubRowById = useMemo(() => {
    const map: Record<
      string,
      NonNullable<typeof accounting>['clubRows'][number]
    > = {};
    accounting?.clubRows.forEach((row) => {
      map[row.clubId] = row;
    });
    return map;
  }, [accounting]);

  const clubFines = useMemo(() => {
    const matchIds = new Set(allChampMatches.map((m) => m.id));
    const map: Record<string, { yellows: number; reds: number; totalFine: number }> = {};
    champTeams.forEach((t) => {
      map[t.id] = { yellows: 0, reds: 0, totalFine: 0 };
    });
    eventos.forEach((ev) => {
      if (!matchIds.has(ev.partida_id) || !ev.time_id || !map[ev.time_id]) return;
      if (ev.tipo === 'cartao_amarelo') {
        map[ev.time_id].yellows += 1;
      } else if (ev.tipo === 'cartao_vermelho') {
        map[ev.time_id].reds += 1;
      }
    });
    Object.keys(map).forEach((teamId) => {
      map[teamId].totalFine =
        map[teamId].yellows * activeFinancials.yellowCardFine +
        map[teamId].reds * activeFinancials.redCardFine;
    });
    return map;
  }, [
    activeFinancials.redCardFine,
    activeFinancials.yellowCardFine,
    allChampMatches,
    champTeams,
    eventos,
  ]);

  const rankedAthletes = useMemo(() => {
    const teamIds = new Set(champTeams.map((t) => t.id));
    const list = atletas.filter((a) => !a.time_id || teamIds.has(a.time_id));

    if (rankingCat === 'goals') {
      return [...list]
        .filter((a) => a.gols > 0)
        .sort((a, b) => b.gols - a.gols || b.assistencias - a.assistencias);
    }
    if (rankingCat === 'assists') {
      return [...list].sort((a, b) => b.assistencias - a.assistencias || b.gols - a.gols);
    }
    return [...list].sort(
      (a, b) =>
        getAthleteFanCount(b.id) - getAthleteFanCount(a.id) ||
        b.gols - a.gols ||
        a.nome.localeCompare(b.nome)
    );
  }, [atletas, champTeams, getAthleteFanCount, rankingCat]);

  const formatLabel = (fmt?: string) => {
    if (fmt === 'mata_mata') return 'Mata-Mata';
    if (fmt === 'grupos') return 'Fase de Grupos';
    return 'Pontos Corridos';
  };

  const statusLabel = (status: string) => {
    if (status === 'ao_vivo') return 'Em Andamento';
    if (status === 'encerrado') return 'Finalizado';
    return 'Agendado';
  };

  const isAdmin = isLeagueAdminRole(role);

  useEffect(() => {
    if (!isAdmin && subTab === 'financeiro') {
      setSubTab('matches');
    }
  }, [isAdmin, subTab]);

  const handleOpenSumula = (partidaId: string) => {
    setSumulaPartidaId(partidaId);
    setActiveTab('sumula');
  };

  const handleAddClub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChamp || !clubNome.trim() || !clubSigla.trim()) return;
    setSavingClub(true);
    try {
      await createTeam({
        campeonatoId: activeChamp.id,
        nome: clubNome,
        sigla: clubSigla,
        whatsapp: clubWhatsapp,
        escudoFile: clubEscudo,
      });
      setClubNome('');
      setClubSigla('');
      setClubWhatsapp('');
      setClubEscudo(null);
      setShowAddClub(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao cadastrar clube.');
    } finally {
      setSavingClub(false);
    }
  };

  const handleSaveFinancials = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChamp) return;
    saveChampionshipFinancials(activeChamp.id, finForm);
  };

  if (campeonatos.length === 0 && times.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 pb-24">
        <div className="bg-[#101713] border border-white/10 rounded-2xl p-8 text-center space-y-4">
          <Trophy className="w-9 h-9 text-[#22c55e] mx-auto" />
          <h1 className="font-display text-2xl font-bold text-white">
            Nenhum campeonato encontrado no Supabase
          </h1>
          <p className="text-sm text-slate-400">
            Popule os dados iniciais da {leagueName} ou crie um campeonato no Painel Admin.
          </p>
          <button
            type="button"
            disabled={seeding}
            onClick={() => void seedUbatubaSampleData()}
            className="min-h-[44px] px-5 rounded-xl bg-[#22c55e] text-slate-950 text-sm font-bold hover:bg-emerald-400 cursor-pointer"
          >
            Popular Dados de Exemplo ({leagueCity})
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-24 space-y-5">
      {/* Header & Championship Selector (LigaFull style) */}
      <div className="bg-[#101713] border border-white/10 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="text-center sm:text-left">
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            {activeChamp?.nome ?? 'Campeonato'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            {leagueName} · {formatLabel(activeChamp?.formato)} · Temporada{' '}
            {activeChamp?.temporada ?? '2026'}
          </p>
        </div>

        <div className="w-full sm:w-72 shrink-0">
          <label
            htmlFor="champ-selector"
            className="block text-[11px] font-medium text-slate-400 mb-1"
          >
            Trocar Campeonato
          </label>
          <select
            id="champ-selector"
            value={activeChamp?.id ?? ''}
            onChange={(e) => setSelectedCampeonatoId(e.target.value)}
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/15 text-sm font-semibold text-white focus:outline-none focus:border-[#22c55e]"
          >
            {campeonatos.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* LigaFull 5-Tab Bar: Jogos | Clubes | Classificação | Artilharia | Financeiro */}
      <div
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
        role="tablist"
      >
        {(
          [
            { id: 'matches', label: 'Jogos', icon: Calendar },
            { id: 'clubs', label: 'Clubes', icon: Shield },
            { id: 'standings', label: 'Classificação', icon: Trophy },
            { id: 'rankings', label: 'Artilharia', icon: Award },
            ...(isAdmin
              ? [{ id: 'financeiro', label: 'Financeiro', icon: DollarSign } as const]
              : []),
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(tab.id)}
              className={`min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                active
                  ? 'bg-[#22c55e] text-slate-950'
                  : 'bg-[#101713] border border-white/10 text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ================================================================= */}
      {/* TAB 1: JOGOS / RODADAS (< 1ª RODADA > + Construtor de Tabela)     */}
      {/* ================================================================= */}
      {subTab === 'matches' && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-wrap">
              <h2 className="font-display text-2xl font-extrabold text-white tracking-wide uppercase">
                Jogos
              </h2>
              {isAdmin && activeChamp && (
                <button
                  type="button"
                  onClick={() => setWizardOpen(true)}
                  className="min-h-[38px] px-3.5 rounded-xl bg-[#22c55e]/15 border border-[#22c55e]/40 text-[#22c55e] text-xs font-bold flex items-center gap-1.5 hover:bg-[#22c55e]/25 cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  <span>Construtor de Tabela</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(['all', 'ao_vivo', 'agendado', 'encerrado'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    statusFilter === st
                      ? 'bg-[#22c55e]/20 border border-[#22c55e] text-[#22c55e]'
                      : 'bg-[#101713] border border-white/10 text-slate-300 hover:text-white'
                  }`}
                >
                  {st === 'all' ? 'Todos' : statusLabel(st)}
                </button>
              ))}
            </div>
          </div>

          {isAdmin && allChampMatches.length === 0 && champTeams.length >= 2 && (
            <div className="bg-[#101713] border border-white/10 rounded-2xl p-6 text-center space-y-3">
              <h3 className="font-display text-xl font-bold text-white">
                Construir Tabela de Jogos
              </h3>
              <p className="text-xs sm:text-sm text-slate-400">
                Use o assistente para gerar automaticamente todas as rodadas para os{' '}
                {champTeams.length} clubes inscritos.
              </p>
              <button
                type="button"
                onClick={() => setWizardOpen(true)}
                className="min-h-[44px] px-5 rounded-xl bg-[#22c55e] text-slate-950 text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <Wand2 className="w-4 h-4" />
                <span>Construir Tabela</span>
              </button>
            </div>
          )}

          {/* Round Navigator (< 1ª RODADA >) */}
          <div className="bg-[#101713] border border-white/10 rounded-2xl px-4 py-3 flex items-center justify-between gap-4">
            <button
              type="button"
              disabled={!canPrevRound}
              onClick={() => {
                if (canPrevRound) setSelectedRodada(availableRounds[roundIndex - 1]);
              }}
              aria-label="Rodada anterior"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-30 flex items-center justify-center text-white cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div className="text-center">
              <p className="font-display text-xl sm:text-2xl font-extrabold text-white tracking-wider uppercase tabular-nums">
                {selectedRodada}ª RODADA
              </p>
              <p className="text-[11px] text-slate-400 tabular-nums">
                {allChampMatches.length === 0
                  ? 'Nenhuma rodada gerada ainda'
                  : `${availableRounds.length} rodada(s) cadastrada(s)`}
              </p>
            </div>

            <button
              type="button"
              disabled={!canNextRound}
              onClick={() => {
                if (canNextRound) setSelectedRodada(availableRounds[roundIndex + 1]);
              }}
              aria-label="Próxima rodada"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-30 flex items-center justify-center text-white cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* Match Cards inside selected Round */}
          {roundMatches.length === 0 ? (
            <div className="bg-[#101713] border border-white/10 rounded-2xl p-8 text-center text-sm text-slate-400">
              Nenhuma partida encontrada na {selectedRodada}ª Rodada para este filtro.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {roundMatches.map((m) => {
                const home = getTimeById(m.time_casa_id);
                const away = getTimeById(m.time_fora_id);
                const isLive = m.status === 'ao_vivo';

                return (
                  <article
                    key={m.id}
                    className={`rounded-2xl border p-5 flex flex-col items-center text-center gap-4 transition-colors ${
                      isLive
                        ? 'bg-[#121D17] border-[#22c55e]/50'
                        : 'bg-[#101713] border-white/10'
                    }`}
                  >
                    <div className="space-y-1">
                      <p className="text-xs text-slate-300 font-medium">
                        {m.local_campo || 'A definir'}
                      </p>
                      <p className="text-xs text-slate-400">
                        {formatMatchDateLine(m.data_hora)}
                      </p>
                      <p
                        className={`text-xs font-bold pt-0.5 ${
                          isLive
                            ? 'text-[#22c55e]'
                            : m.status === 'encerrado'
                            ? 'text-slate-300'
                            : 'text-sky-300'
                        }`}
                      >
                        {statusLabel(m.status)}
                      </p>
                    </div>

                    <div className="w-full flex items-center justify-between gap-3 py-1">
                      <div className="flex flex-col items-center gap-2 flex-1 min-w-0">
                        <TeamCrest team={home} size="lg" />
                        <span className="text-sm font-bold text-white truncate w-full">
                          {home?.nome ?? 'Mandante'}
                        </span>
                      </div>

                      <div className="font-display text-3xl font-extrabold text-white tabular-nums px-2 shrink-0">
                        {m.status === 'agendado' ? (
                          <span className="text-slate-300 text-2xl">x</span>
                        ) : (
                          `${m.gols_casa} x ${m.gols_fora}`
                        )}
                      </div>

                      <div className="flex flex-col items-center gap-2 flex-1 min-w-0">
                        <TeamCrest team={away} size="lg" />
                        <span className="text-sm font-bold text-white truncate w-full">
                          {away?.nome ?? 'Visitante'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
                      {canUserEditMatchSumula(
                        role,
                        currentUser?.perfilId,
                        m.id,
                        ligaMeta.matchExtraById
                      ) ? (
                        <button
                          type="button"
                          onClick={() => handleOpenSumula(m.id)}
                          className="min-h-[40px] px-4 rounded-xl bg-[#22c55e]/15 border border-[#22c55e]/40 hover:bg-[#22c55e]/25 text-xs font-bold text-[#22c55e] flex items-center gap-1.5 cursor-pointer"
                        >
                          <ClipboardList className="w-3.5 h-3.5" />
                          <span>
                            {role === 'mesario' &&
                            isUserAssignedTableOfficial(
                              currentUser?.perfilId,
                              m.id,
                              ligaMeta.matchExtraById
                            )
                              ? 'Editar Minha Súmula'
                              : 'Editar Súmula'}
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenSumula(m.id)}
                          className="min-h-[40px] px-4 rounded-xl bg-[#22c55e]/15 border border-[#22c55e]/35 hover:bg-[#22c55e]/25 text-xs font-bold text-[#22c55e] flex items-center gap-1.5 cursor-pointer"
                        >
                          <ClipboardList className="w-3.5 h-3.5" />
                          <span>Súmula</span>
                        </button>
                      )}
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => setEditingMatch(m)}
                          className="min-h-[40px] px-3.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Editar Jogo</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedPartidaId(m.id)}
                        className="min-h-[40px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white cursor-pointer"
                      >
                        Detalhes
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ================================================================= */}
      {/* TAB 2: CLUBES DO CAMPEONATO (Desempenho + Jogadores + Comissão)   */}
      {/* ================================================================= */}
      {subTab === 'clubs' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-white uppercase">
                Clubes Inscritos ({champTeams.length})
              </h2>
              <p className="text-xs text-slate-400">
                Toque em um clube para ver últimos 5 jogos, elenco, suspensões e comissão técnica.
              </p>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setShowAddClub((v) => !v)}
                className="min-h-[42px] px-4 rounded-xl bg-[#22c55e] text-slate-950 text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Adicionar Clube</span>
              </button>
            )}
          </div>

          {isAdmin && showAddClub && (
            <form
              onSubmit={(e) => void handleAddClub(e)}
              className="bg-[#101713] border border-white/10 rounded-2xl p-5 space-y-3"
            >
              <h3 className="font-display text-lg font-bold text-white">
                Novo Clube em {activeChamp?.nome}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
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
                  placeholder="Sigla (3-4 letras)"
                  className="min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white uppercase"
                />
                <input
                  type="tel"
                  value={clubWhatsapp}
                  onChange={(e) => setClubWhatsapp(formatPhoneBR(e.target.value))}
                  placeholder="WhatsApp (XX) XXXXX-XXXX"
                  className="min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
                />
              </div>
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <label className="min-h-[42px] px-3.5 rounded-xl bg-[#0B100D] border border-dashed border-white/20 flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <ImagePlus className="w-4 h-4 text-[#22c55e] shrink-0" />
                  <span>{clubEscudo ? clubEscudo.name : 'Escudo do clube (opcional)'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setClubEscudo(e.target.files?.[0] ?? null)}
                    className="hidden"
                  />
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddClub(false)}
                    className="min-h-[42px] px-4 rounded-xl bg-white/5 text-xs text-slate-300 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={savingClub}
                    className="min-h-[42px] px-5 rounded-xl bg-[#22c55e] text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    {savingClub && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Salvar Clube</span>
                  </button>
                </div>
              </div>
            </form>
          )}

          {champTeams.length === 0 ? (
            <div className="bg-[#101713] border border-white/10 rounded-2xl p-8 text-center text-sm text-slate-400">
              Nenhum clube inscrito neste campeonato ainda.
            </div>
          ) : (
            <div className="space-y-3">
              {champTeams.map((club, idx) => (
                <ClubCardAccordion
                  key={club.id}
                  club={club}
                  positionIndex={idx}
                  champMatches={allChampMatches}
                  registrationDeadline={activeFinancials.playerRegistrationDeadline}
                  campeonatoId={activeChamp?.id}
                  championshipName={activeChamp?.nome}
                  financials={activeFinancials}
                  registrationFeePerClub={finSummary.registrationFeePerClub}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* ================================================================= */}
      {/* TAB 3: CLASSIFICAÇÃO (separada por grupos ou geral)               */}
      {/* ================================================================= */}
      {subTab === 'standings' && (
        <div className="space-y-4">
          {standingsData.isGrouped && standingsData.groupPlayLabel && (
            <div className="bg-[#101713] border border-[#22c55e]/25 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#22c55e]">
                {standingsData.groups.length} Grupos · {standingsData.groupPlayLabel}
              </span>
              {standingsData.qualifiersPerGroup > 0 && (
                <span className="text-slate-300">
                  Classificam {standingsData.qualifiersPerGroup} por grupo para o mata-mata
                </span>
              )}
            </div>
          )}

          {standingsData.groups.map((group) => (
            <section
              key={group.name}
              className="bg-[#101713] border border-white/10 rounded-2xl overflow-hidden"
            >
              {standingsData.isGrouped && (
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
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 text-xs font-semibold text-slate-400">
                      <th className="py-3.5 pl-4 pr-2 w-10">#</th>
                      <th className="py-3.5 px-2 min-w-[180px]">Clube</th>
                      <th className="py-3.5 px-2.5 text-right tabular-nums text-white">P</th>
                      <th className="py-3.5 px-2.5 text-right tabular-nums">J</th>
                      <th className="py-3.5 px-2.5 text-right tabular-nums">V</th>
                      <th className="py-3.5 px-2.5 text-right tabular-nums">E</th>
                      <th className="py-3.5 px-2.5 text-right tabular-nums">D</th>
                      <th className="py-3.5 px-2.5 text-right tabular-nums">GP</th>
                      <th className="py-3.5 px-2.5 text-right tabular-nums">GC</th>
                      <th className="py-3.5 px-2.5 text-right tabular-nums">SG</th>
                      <th className="py-3.5 pl-2.5 pr-4 text-right min-w-[100px]">
                        Últimos 5
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-sm">
                    {group.teams.map((team, idx) => {
                      const sg = team.gols_pro - team.gols_contra;
                      const isTopZone =
                        standingsData.qualifiersPerGroup > 0 &&
                        idx < standingsData.qualifiersPerGroup;
                      const recent = getTeamRecentResults(team.id, allChampMatches, 5);
                      return (
                        <tr key={team.id} className="hover:bg-white/[0.03] h-12">
                          <td className="py-2.5 pl-4 pr-2 font-mono-num text-xs font-bold">
                            <span
                              className={isTopZone ? 'text-[#22c55e]' : 'text-slate-400'}
                            >
                              {idx + 1}º
                            </span>
                          </td>
                          <td className="py-2.5 px-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <TeamCrest team={team} size="xs" />
                              <div className="min-w-0">
                                <span className="font-semibold text-white truncate block">
                                  {team.nome}
                                </span>
                                {!team.aprovado && (
                                  <span className="text-[11px] text-amber-300">
                                    Aguardando aprovação
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono-num font-bold text-white tabular-nums">
                            {team.pontos}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono-num text-slate-300 tabular-nums">
                            {team.jogos}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono-num text-slate-300 tabular-nums">
                            {team.vitorias}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono-num text-slate-300 tabular-nums">
                            {team.empates}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono-num text-slate-300 tabular-nums">
                            {team.derrotas}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono-num text-slate-400 tabular-nums">
                            {team.gols_pro}
                          </td>
                          <td className="py-2.5 px-2.5 text-right font-mono-num text-slate-400 tabular-nums">
                            {team.gols_contra}
                          </td>
                          <td
                            className={`py-2.5 px-2.5 text-right font-mono-num font-semibold tabular-nums ${
                              sg > 0
                                ? 'text-[#22c55e]'
                                : sg < 0
                                ? 'text-rose-400'
                                : 'text-slate-400'
                            }`}
                          >
                            {sg > 0 ? `+${sg}` : sg}
                          </td>
                          <td className="py-2.5 pl-2.5 pr-4">
                            <div className="flex items-center justify-end gap-1">
                              {recent.length === 0 ? (
                                <span className="text-xs text-slate-500">—</span>
                              ) : (
                                recent.map((r, i) => (
                                  <span
                                    key={i}
                                    className={`w-4 h-4 rounded-full text-[9px] font-bold flex items-center justify-center ${
                                      r === 'V'
                                        ? 'bg-[#22c55e] text-slate-950'
                                        : r === 'E'
                                        ? 'bg-amber-400 text-slate-950'
                                        : 'bg-rose-500 text-white'
                                    }`}
                                  >
                                    {r}
                                  </span>
                                ))
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ))}

          <div className="bg-[#101713] border border-white/10 rounded-2xl px-4 py-3 text-xs text-slate-400 flex flex-wrap items-center justify-between gap-2">
            <span>Critérios: Pontos, Vitórias e Saldo de Gols (GP - GC).</span>
            <span>V = Vitória · E = Empate · D = Derrota</span>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: ARTILHARIA & RANKINGS                                      */}
      {/* ================================================================= */}
      {subTab === 'rankings' && (
        <section className="space-y-4">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {(
              [
                ['goals', 'Artilharia'],
                ['assists', 'Assistências'],
                ['fans', 'Mais Fãs'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setRankingCat(key);
                  setShowAllScorers(false);
                }}
                className={`min-h-[42px] px-4 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  rankingCat === key
                    ? 'bg-[#22c55e] text-slate-950'
                    : 'bg-[#101713] border border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="bg-[#101713] border border-white/10 rounded-2xl divide-y divide-white/5">
            {rankedAthletes.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-slate-400">
                {rankingCat === 'goals'
                  ? 'Nenhum gol marcado neste campeonato até o momento.'
                  : 'Nenhum atleta registrado nesta lista.'}
              </div>
            ) : (
              (rankingCat === 'goals' && !showAllScorers
                ? rankedAthletes.slice(0, 10)
                : rankedAthletes
              ).map((a, idx) => {
              const team = getTimeById(a.time_id);
              const extra = ligaMeta.athleteExtraById[a.id];
              return (
                <div
                  key={a.id}
                  className="px-4 py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`font-mono-num text-sm font-bold w-6 ${
                        idx < 3 ? 'text-[#22c55e]' : 'text-slate-500'
                      }`}
                    >
                      {idx + 1}º
                    </span>
                    {a.foto_url ? (
                      <ResilientImage
                        src={a.foto_url}
                        alt={a.nome}
                        className="w-9 h-9 rounded-full object-cover shrink-0 border border-white/10"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-white/10 border border-white/10 flex items-center justify-center text-xs font-bold text-slate-200 shrink-0">
                        {(extra?.apelido || a.nome).slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <TeamCrest team={team} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate flex items-center gap-1.5">
                        <span>{extra?.apelido || a.nome}</span>
                        {a.suspenso && (
                          <ShieldAlert
                            className="w-3.5 h-3.5 text-rose-400 shrink-0"
                            aria-label="Suspenso"
                          />
                        )}
                      </p>
                      <p className="text-xs text-slate-400 truncate">
                        {team?.nome ?? 'Sem clube'} · {a.posicao}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleFavoriteAthlete(a.id)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                        isFanOfAthlete(a.id)
                          ? 'bg-amber-400/20 border border-amber-400/50 text-amber-200'
                          : 'bg-white/5 border border-white/10 text-slate-300 hover:text-white'
                      }`}
                    >
                      <Star
                        className={`w-3 h-3 ${
                          isFanOfAthlete(a.id) ? 'fill-amber-300 text-amber-300' : ''
                        }`}
                      />
                      <span className="hidden sm:inline">
                        {isFanOfAthlete(a.id) ? 'Sou Fã' : 'Virar Fã'}
                      </span>
                      {getAthleteFanCount(a.id) > 0 && (
                        <span className="tabular-nums opacity-80">
                          {getAthleteFanCount(a.id)}
                        </span>
                      )}
                    </button>

                    {rankingCat === 'goals' && (
                      <span className="font-display text-2xl font-extrabold text-[#22c55e] tabular-nums shrink-0">
                        {a.gols}{' '}
                        <span className="text-xs font-sans font-normal text-slate-400">
                          gols
                        </span>
                      </span>
                    )}

                    {rankingCat === 'assists' && (
                      <span className="font-display text-2xl font-extrabold text-[#22c55e] tabular-nums shrink-0">
                        {a.assistencias}{' '}
                        <span className="text-xs font-sans font-normal text-slate-400">
                          assist.
                        </span>
                      </span>
                    )}

                    {rankingCat === 'fans' && (
                      <span className="font-display text-2xl font-extrabold text-amber-300 tabular-nums shrink-0">
                        {getAthleteFanCount(a.id)}{' '}
                        <span className="text-xs font-sans font-normal text-slate-400">
                          fã(s)
                        </span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })
            )}
          </div>

          {rankingCat === 'goals' && rankedAthletes.length > 10 && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setShowAllScorers((prev) => !prev)}
                className="min-h-[42px] px-5 rounded-xl bg-[#101713] border border-white/15 hover:border-[#22c55e]/50 hover:text-[#22c55e] text-xs sm:text-sm font-bold text-slate-200 cursor-pointer transition-colors"
              >
                {showAllScorers
                  ? 'Mostrar apenas Top 10'
                  : `Mostrar todos (${rankedAthletes.length} artilheiros)`}
              </button>
            </div>
          )}
        </section>
      )}

      {/* ================================================================= */}
      {/* TAB 5: FINANCEIRO E CONFIGURAÇÕES + MULTAS POR CLUBE (LigaFull)   */}
      {/* ================================================================= */}
      {subTab === 'financeiro' && isAdmin && (
        <section className="space-y-5">
          {/* Resumo Financeiro do Campeonato */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-[#101713] border border-white/10 rounded-2xl p-4">
              <p className="text-xs text-slate-400">Custo por Jogo</p>
              <p className="font-display text-2xl font-extrabold text-white tabular-nums mt-1">
                {formatCurrencyBRL(finSummary.gameCost)}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Árbitro + 2 Aux + Mesário + Campo
              </p>
            </div>
            <div className="bg-[#101713] border border-white/10 rounded-2xl p-4">
              <p className="text-xs text-slate-400">Jogos na Tabela</p>
              <p className="font-display text-2xl font-extrabold text-white tabular-nums mt-1">
                {allChampMatches.length}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {champTeams.length} clubes inscritos
              </p>
            </div>
            <div className="bg-[#101713] border border-white/10 rounded-2xl p-4">
              <p className="text-xs text-slate-400">Custo Total Estimado</p>
              <p className="font-display text-2xl font-extrabold text-[#22c55e] tabular-nums mt-1">
                {formatCurrencyBRL(finSummary.totalCost)}
              </p>
            </div>
            <div className="bg-[#101713] border border-white/10 rounded-2xl p-4">
              <p className="text-xs text-slate-400">Taxa Sugerida / Clube</p>
              <p className="font-display text-2xl font-extrabold text-[#22c55e] tabular-nums mt-1">
                {formatCurrencyBRL(finSummary.registrationFeePerClub)}
              </p>
            </div>
          </div>

          {/* Chave PIX Oficial da Liga & Fechamento de Contabilidade */}
          <div className="bg-[#101713] border border-[#22c55e]/25 rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-display text-base sm:text-lg font-bold text-white flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#22c55e] shrink-0" />
                  <span>Conta PIX da Liga (Entradas de Clubes × Saídas Arbitragem)</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {ligaMeta.leaguePixKey
                    ? `Chave oficial: ${ligaMeta.leaguePixKey} · ${
                        ligaMeta.leaguePixReceiverName || leagueName.toUpperCase()
                      }`
                    : 'Configure a Chave PIX da Liga para receber inscrições e multas de cartões direto na conta da Liga.'}
                </p>
              </div>
              {ligaMeta.leaguePixKey && (
                <button
                  type="button"
                  onClick={() => {
                    const keyToCopy = ligaMeta.leaguePixKey ?? '';
                    void navigator.clipboard
                      ?.writeText(keyToCopy)
                      .then(() => showToast('Chave PIX da Liga copiada!'))
                      .catch(() => showToast(`Chave PIX: ${keyToCopy}`));
                  }}
                  className="min-h-[36px] px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-200 inline-flex items-center gap-1.5 self-start cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-[#22c55e]" />
                  <span>Copiar Chave da Liga</span>
                </button>
              )}
            </div>

            {isAdmin && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveLeaguePixConfig({ pixKey: quickLeaguePixKey });
                }}
                className="flex flex-col sm:flex-row gap-2"
              >
                <input
                  type="text"
                  value={quickLeaguePixKey}
                  onChange={(e) => setQuickLeaguePixKey(e.target.value)}
                  placeholder="Chave PIX da Liga (CNPJ, e-mail, celular ou chave aleatória)"
                  className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-xs sm:text-sm text-white"
                />
                <button
                  type="submit"
                  className="min-h-[40px] px-4 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer shrink-0"
                >
                  Salvar Chave PIX da Liga
                </button>
              </form>
            )}

            {accounting && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                <div className="p-3 rounded-xl bg-[#0B100D] border border-[#22c55e]/20">
                  <p className="text-[11px] text-slate-400">Recebido via PIX (Clubes)</p>
                  <p className="font-display text-xl font-extrabold text-[#22c55e] tabular-nums mt-0.5">
                    {formatCurrencyBRL(accounting.totalEntradasRecebidas)}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#0B100D] border border-amber-400/20">
                  <p className="text-[11px] text-slate-400">A Receber (Taxas + Cartões)</p>
                  <p className="font-display text-xl font-extrabold text-amber-300 tabular-nums mt-0.5">
                    {formatCurrencyBRL(accounting.totalEntradasPendentes)}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#0B100D] border border-rose-500/20">
                  <p className="text-[11px] text-slate-400">Pago Arbitragem & Mesários</p>
                  <p className="font-display text-xl font-extrabold text-rose-300 tabular-nums mt-0.5">
                    {formatCurrencyBRL(accounting.saidasArbitragemPagas)}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#0B100D] border border-white/10">
                  <p className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Wallet className="w-3 h-3 text-[#22c55e]" />
                    <span>Saldo em Caixa Atual</span>
                  </p>
                  <p
                    className={`font-display text-xl font-extrabold tabular-nums mt-0.5 ${
                      accounting.saldoCaixaAtual >= 0
                        ? 'text-[#22c55e]'
                        : 'text-rose-400'
                    }`}
                  >
                    {formatCurrencyBRL(accounting.saldoCaixaAtual)}
                  </p>
                </div>
              </div>
            )}

            {isAdmin && accounting && accounting.pendingOfficialMatches.length > 0 && (
              <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2 flex-wrap text-xs">
                <span className="text-slate-300">
                  {accounting.pendingOfficialMatches.length} jogo(s) encerrado(s) com
                  arbitragem/mesário aguardando PIX (
                  <strong className="text-rose-300">
                    {formatCurrencyBRL(accounting.saidasArbitragemLiberadasPendentes)}
                  </strong>
                  ).
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPixPaymentPartidaId(
                      accounting.pendingOfficialMatches[0].partida.id
                    )
                  }
                  className="min-h-[34px] px-3 rounded-lg bg-[#22c55e]/15 border border-[#22c55e]/35 text-[#22c55e] font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#22c55e]/25"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>Pagar Próxima Partida PIX</span>
                </button>
              </div>
            )}
          </div>

          {/* Configurações de Custos, Multas e Prazo (Admin) */}
          {isAdmin && (
            <form
              onSubmit={handleSaveFinancials}
              className="bg-[#101713] border border-white/10 rounded-2xl p-5 space-y-5"
            >
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#22c55e]">
                    Financeiro e Configurações do Campeonato
                  </h2>
                  <p className="text-xs text-slate-400">
                    Defina taxas de arbitragem, campo, multas por cartão e prazo de inscrição.
                  </p>
                </div>
                <button
                  type="submit"
                  className="min-h-[42px] px-4 rounded-xl bg-[#22c55e] text-slate-950 text-xs font-bold hover:bg-emerald-400 cursor-pointer"
                >
                  Salvar Configurações
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  { key: 'refereeFee', label: 'Árbitro Principal (R$)' },
                  { key: 'assistantFee', label: 'Auxiliar / Bandeira (R$)' },
                  { key: 'tableOfficialFee', label: 'Mesário (R$)' },
                  { key: 'fieldFee', label: 'Taxa do Campo (R$)' },
                ].map((field) => (
                  <div key={field.key}>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      {field.label}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="1"
                      value={
                        finForm[field.key as keyof ChampionshipFinancials] as number
                      }
                      onChange={(e) =>
                        setFinForm((prev) => ({
                          ...prev,
                          [field.key]: parseFloat(e.target.value) || 0,
                        }))
                      }
                      className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-sm font-mono-num text-white"
                    />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 border-t border-white/10">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Multa Cartão Amarelo (R$)
                  </label>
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
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-sm font-mono-num text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Multa Cartão Vermelho (R$)
                  </label>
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
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-sm font-mono-num text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Data Limite de Inscrição de Atletas
                  </label>
                  <input
                    type="date"
                    value={finForm.playerRegistrationDeadline}
                    onChange={(e) =>
                      setFinForm((prev) => ({
                        ...prev,
                        playerRegistrationDeadline: e.target.value,
                      }))
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
                  />
                </div>
              </div>
            </form>
          )}

          {/* Situação de Inscrição e Multas por Clube */}
          <div className="bg-[#101713] border border-white/10 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-white/10">
              <h3 className="font-display text-lg font-bold text-white">
                Taxas de Inscrição e Multas Disciplinares por Clube
              </h3>
            </div>
            <div className="divide-y divide-white/5">
              {champTeams.map((t) => {
                const fine = clubFines[t.id] ?? { yellows: 0, reds: 0, totalFine: 0 };
                const rowFin = clubRowById[t.id];
                const finePaidKey = activeChamp ? `${activeChamp.id}:${t.id}` : t.id;
                const finePaid = rowFin
                  ? rowFin.totalFines > 0 && rowFin.pendingFines <= 0.01
                  : Boolean(ligaMeta.finePaidByClubChamp[finePaidKey]);
                const pendingTotal = rowFin
                  ? rowFin.totalPending
                  : (t.taxa_paga ? 0 : finSummary.registrationFeePerClub) +
                    (finePaid ? 0 : fine.totalFine);
                const pixClaim = activeChamp
                  ? ligaMeta.clubPixClaimsByKey?.[`${activeChamp.id}:${t.id}`]
                  : undefined;
                const whatsapp = ligaMeta.clubExtraById[t.id]?.whatsapp ?? '';
                const digits = whatsapp.replace(/\D/g, '');
                const chargeMsg = `Olá ${t.nome}! Resumo financeiro (${
                  activeChamp?.nome ?? 'Campeonato'
                }): Inscrição ${t.taxa_paga ? 'Quitada' : 'Pendente'} (${formatCurrencyBRL(
                  finSummary.registrationFeePerClub
                )}) | Multas por cartões (${fine.yellows} CA, ${fine.reds} CV): ${formatCurrencyBRL(
                  fine.totalFine
                )}.${
                  ligaMeta.leaguePixKey
                    ? `\nChave PIX da Liga: ${ligaMeta.leaguePixKey}`
                    : ''
                }`;

                return (
                  <div
                    key={t.id}
                    className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <TeamCrest team={t} size="sm" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-bold text-white truncate">{t.nome}</p>
                          {pixClaim && pendingTotal > 0.01 && (
                            <span className="px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-300 text-[10px] font-bold inline-flex items-center gap-1">
                              <BellRing className="w-3 h-3" />
                              <span>Avisou PIX</span>
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 tabular-nums">
                          {t.taxa_paga ? 'Inscrição quitada' : 'Inscrição em aberto'} ·
                          Multas ({fine.yellows} CA / {fine.reds} CV):{' '}
                          <strong className="text-white">
                            {formatCurrencyBRL(fine.totalFine)}
                          </strong>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap shrink-0">
                      {isAdmin ? (
                        <>
                          {activeChamp && (
                            <button
                              type="button"
                              onClick={() =>
                                setClubPixModalTarget({
                                  clubId: t.id,
                                  campeonatoId: activeChamp.id,
                                  initialMode: 'all',
                                })
                              }
                              className="min-h-[38px] px-3 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <QrCode className="w-3.5 h-3.5" />
                              <span>
                                {pendingTotal > 0.01 ? 'QR Code PIX' : 'Recibo PIX'}
                              </span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => void toggleTeamTaxaPaga(t.id)}
                            className={`min-h-[38px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                              t.taxa_paga
                                ? 'bg-[#22c55e]/15 border border-[#22c55e]/35 text-[#22c55e]'
                                : 'bg-amber-400/15 border border-amber-400/35 text-amber-300'
                            }`}
                          >
                            {t.taxa_paga ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <DollarSign className="w-3.5 h-3.5" />
                            )}
                            <span>{t.taxa_paga ? 'Taxa Paga' : 'Marcar Pago'}</span>
                          </button>

                          {fine.totalFine > 0 && activeChamp && (
                            <button
                              type="button"
                              onClick={() => toggleClubFinePaid(activeChamp.id, t.id)}
                              className={`min-h-[38px] px-3 rounded-xl text-xs font-bold cursor-pointer ${
                                finePaid
                                  ? 'bg-[#22c55e]/15 text-[#22c55e]'
                                  : 'bg-rose-500/15 border border-rose-500/35 text-rose-300'
                              }`}
                            >
                              {finePaid ? 'Multas Pagas' : 'Quitar Multa'}
                            </button>
                          )}

                          {digits.length >= 10 && (
                            <a
                              href={`https://wa.me/55${digits}?text=${encodeURIComponent(
                                chargeMsg
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[38px] px-3 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-bold text-[#22c55e] inline-flex items-center gap-1.5"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>WhatsApp</span>
                            </a>
                          )}
                        </>
                      ) : (
                        <span
                          className={`px-3 py-1 rounded-xl text-xs font-bold shrink-0 ${
                            t.taxa_paga
                              ? 'bg-[#22c55e]/15 text-[#22c55e]'
                              : 'bg-amber-400/15 text-amber-300'
                          }`}
                        >
                          {t.taxa_paga ? 'Inscrição Quitada' : 'Inscrição Pendente'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Modals */}
      {activeChamp && (
        <FixtureWizardModal
          isOpen={wizardOpen}
          onClose={() => setWizardOpen(false)}
          campeonatoId={activeChamp.id}
          campeonatoNome={activeChamp.nome}
          clubCount={champTeams.length}
          hasExistingMatches={allChampMatches.length > 0}
        />
      )}

      <EditMatchModal
        key={editingMatch?.id ?? 'none'}
        match={editingMatch}
        onClose={() => setEditingMatch(null)}
      />
    </div>
  );
};
