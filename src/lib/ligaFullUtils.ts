import {
  Campeonato,
  ChampGroupStructure,
  ChampionshipFinancials,
  EventoPartida,
  FixtureConfig,
  LigaFullMetadata,
  MatchExtra,
  OfficialExtra,
  Partida,
  Perfil,
  Time,
  UserRole,
} from '../types/league';

export function isLeagueAdminRole(role: UserRole): boolean {
  return role === 'admin_liga' || role === 'admin_sistema';
}

export function isSystemAdminRole(role: UserRole): boolean {
  return role === 'admin_sistema';
}

export function isMatchOfficialRole(role: UserRole): boolean {
  return role === 'mesario' || role === 'admin_liga' || role === 'admin_sistema';
}

export function isTableOfficialPerfil(
  perfil: Perfil,
  officialExtraByPerfilId: Record<string, OfficialExtra>
): boolean {
  if (perfil.tipo !== 'arbitro') return false;
  const funcao = officialExtraByPerfilId[perfil.id]?.funcao;
  if (funcao) return funcao === 'Mesário';
  return perfil.email.toLowerCase().endsWith('@mesario.ligapro.br');
}

export function isRefereeOfficialPerfil(
  perfil: Perfil,
  officialExtraByPerfilId: Record<string, OfficialExtra>
): boolean {
  if (perfil.tipo !== 'arbitro') return false;
  return !isTableOfficialPerfil(perfil, officialExtraByPerfilId);
}

export function isUserAssignedTableOfficial(
  currentUserId: string | undefined | null,
  partidaId: string | undefined | null,
  matchExtraById: Record<string, MatchExtra>
): boolean {
  if (!currentUserId || !partidaId) return false;
  return matchExtraById[partidaId]?.tableOfficialId === currentUserId;
}

export function canUserEditMatchSumula(
  role: UserRole,
  currentUserId: string | undefined | null,
  partidaId: string | undefined | null,
  matchExtraById: Record<string, MatchExtra>
): boolean {
  if (isLeagueAdminRole(role)) return true;
  if (role !== 'mesario') return false;
  return isUserAssignedTableOfficial(currentUserId, partidaId, matchExtraById);
}

export function getAssignedMatchesForOfficial(
  currentUserId: string | undefined | null,
  partidas: Partida[],
  matchExtraById: Record<string, MatchExtra>
): Partida[] {
  if (!currentUserId) return [];
  const statusWeight = (status: string) =>
    status === 'ao_vivo' ? 0 : status === 'agendado' ? 1 : 2;
  return partidas
    .filter((m) => matchExtraById[m.id]?.tableOfficialId === currentUserId)
    .sort((a, b) => {
      const diff = statusWeight(a.status) - statusWeight(b.status);
      if (diff !== 0) return diff;
      return a.rodada - b.rodada;
    });
}

export const BR_POSITIONS = [
  'Goleiro',
  'Defensor',
  'Lateral',
  'Volante',
  'Meio-campo',
  'Ponta',
  'Atacante',
] as const;

export const TECHNICAL_ROLES = [
  'Técnico',
  'Auxiliar Técnico',
  'Preparador Físico',
  'Massagista',
  'Roupeiro',
  'Diretor de Futebol',
] as const;

export function getUpcomingSundayISO(referenceDate: Date = new Date()): string {
  const local = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  );
  const day = local.getDay(); // 0 = Sunday
  const daysUntilSunday = (7 - day) % 7;
  local.setDate(local.getDate() + daysUntilSunday);
  const yyyy = local.getFullYear();
  const mm = String(local.getMonth() + 1).padStart(2, '0');
  const dd = String(local.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export const DEFAULT_FINANCIALS: ChampionshipFinancials = {
  refereeFee: 180,
  assistantFee: 90,
  tableOfficialFee: 80,
  fieldFee: 150,
  yellowCardFine: 25,
  redCardFine: 60,
  playerRegistrationDeadline: '',
};

const META_STORAGE_KEY = 'ligafull_ubatuba_meta_v1';

export const DEFAULT_FEED_ALGORITHM_SETTINGS = {
  boostResenhas: true,
  adFrequencyPosts: 3,
  businessCalloutHeadline: '',
};

export function emptyLigaFullMeta(): LigaFullMetadata {
  return {
    financialsByChamp: {},
    clubExtraById: {},
    athleteExtraById: {},
    staffByClubId: {},
    officialExtraByPerfilId: {},
    matchExtraById: {},
    matchOfficialPaymentsByMatchId: {},
    finePaidByClubChamp: {},
    finePaidByClubRound: {},
    clubPixClaimsByKey: {},
    leaguePixKey: '',
    leaguePixReceiverName: 'LIGA UBATUBENSE DE FUTEBOL',
    leaguePixCity: 'UBATUBA',
    leagueCity: 'Ubatuba',
    leagueName: 'Liga Ubatubense de Futebol',
    clubAdminTokens: {},
    systemAdmin: null,
    leagueAdmins: [],
    activeLeagueAdminId: null,
    fanIdolsByUserId: {},
    businessExtraByPerfilId: {},
    feedAlgorithmSettings: { ...DEFAULT_FEED_ALGORITHM_SETTINGS },
    socialAnnouncement: '',
    pinnedPostId: null,
    groupsByChampId: {},
  };
}

export function loadLigaFullMeta(): LigaFullMetadata {
  if (typeof window === 'undefined') return emptyLigaFullMeta();
  try {
    const raw = window.localStorage.getItem(META_STORAGE_KEY);
    if (!raw) return emptyLigaFullMeta();
    const parsed = JSON.parse(raw) as Partial<LigaFullMetadata>;
    const resolvedCity = parsed.leagueCity?.trim() || 'Ubatuba';
    const resolvedName =
      parsed.leagueName?.trim() ||
      (resolvedCity.toLowerCase() === 'ubatuba'
        ? 'Liga Ubatubense de Futebol'
        : `Liga de Futebol de ${resolvedCity}`);
    return {
      financialsByChamp: parsed.financialsByChamp ?? {},
      clubExtraById: parsed.clubExtraById ?? {},
      athleteExtraById: parsed.athleteExtraById ?? {},
      staffByClubId: parsed.staffByClubId ?? {},
      officialExtraByPerfilId: parsed.officialExtraByPerfilId ?? {},
      matchExtraById: parsed.matchExtraById ?? {},
      matchOfficialPaymentsByMatchId: parsed.matchOfficialPaymentsByMatchId ?? {},
      finePaidByClubChamp: parsed.finePaidByClubChamp ?? {},
      finePaidByClubRound: parsed.finePaidByClubRound ?? {},
      clubPixClaimsByKey: parsed.clubPixClaimsByKey ?? {},
      leaguePixKey: parsed.leaguePixKey ?? '',
      leaguePixReceiverName:
        parsed.leaguePixReceiverName || resolvedName.toUpperCase().slice(0, 60),
      leaguePixCity: parsed.leaguePixCity || resolvedCity.toUpperCase().slice(0, 30),
      leagueCity: resolvedCity,
      leagueName: resolvedName,
      clubAdminTokens: parsed.clubAdminTokens ?? {},
      systemAdmin: parsed.systemAdmin ?? null,
      leagueAdmins: parsed.leagueAdmins ?? [],
      activeLeagueAdminId: parsed.activeLeagueAdminId ?? null,
      fanIdolsByUserId: parsed.fanIdolsByUserId ?? {},
      businessExtraByPerfilId: parsed.businessExtraByPerfilId ?? {},
      feedAlgorithmSettings: {
        boostResenhas: parsed.feedAlgorithmSettings?.boostResenhas ?? true,
        adFrequencyPosts: Math.max(
          2,
          Math.min(8, Number(parsed.feedAlgorithmSettings?.adFrequencyPosts) || 3)
        ),
        businessCalloutHeadline:
          parsed.feedAlgorithmSettings?.businessCalloutHeadline ?? '',
      },
      socialAnnouncement: parsed.socialAnnouncement ?? '',
      pinnedPostId: parsed.pinnedPostId ?? null,
      groupsByChampId: parsed.groupsByChampId ?? {},
    };
  } catch {
    return emptyLigaFullMeta();
  }
}

export function saveLigaFullMeta(meta: LigaFullMetadata): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota errors
  }
}

export function formatCPF(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) {
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  }
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

export function formatPhoneBR(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function formatCurrencyBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number.isFinite(value) ? value : 0);
}

export interface GeneratedFixture {
  rodada: number;
  timeCasaId: string;
  timeForaId: string;
}

export function buildRoundRobinPairs(
  teamIds: string[],
  turns: 1 | 2
): GeneratedFixture[] {
  const list: (string | null)[] = [...teamIds];
  if (list.length % 2 !== 0) {
    list.push(null);
  }
  const n = list.length;
  if (n < 2) return [];
  const roundsPerTurn = n - 1;
  const half = n / 2;
  const fixtures: GeneratedFixture[] = [];

  for (let t = 0; t < turns; t += 1) {
    const rotating = [...list];
    for (let r = 0; r < roundsPerTurn; r += 1) {
      const roundNum = t * roundsPerTurn + r + 1;
      for (let m = 0; m < half; m += 1) {
        const home = rotating[m];
        const away = rotating[n - 1 - m];
        if (home && away) {
          fixtures.push({
            rodada: roundNum,
            timeCasaId: t % 2 === 1 ? away : home,
            timeForaId: t % 2 === 1 ? home : away,
          });
        }
      }
      const last = rotating.pop() ?? null;
      rotating.splice(1, 0, last);
    }
  }
  return fixtures;
}

export function getGroupLabels(numGroups: number): string[] {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  return Array.from(
    { length: Math.max(1, numGroups) },
    (_, i) => `Grupo ${alphabet[i] ?? i + 1}`
  );
}

export function buildChampGroupStructure(
  teams: Time[],
  config: FixtureConfig
): ChampGroupStructure {
  const numGroups = Math.max(2, Math.min(config.numGroups, Math.floor(teams.length / 2)));
  const groupNames = getGroupLabels(numGroups);
  const groupByTeamId: Record<string, string> = {};
  teams.forEach((team, idx) => {
    groupByTeamId[team.id] = groupNames[idx % numGroups];
  });
  return {
    numGroups,
    groupPlayType: config.groupPlayType,
    playoffs: config.playoffs,
    playoffTeamsPerGroup: config.playoffTeamsPerGroup,
    groupNames,
    groupByTeamId,
  };
}

export function generateChampionshipFixtures(
  teamIds: string[],
  config: FixtureConfig
): GeneratedFixture[] {
  if (teamIds.length < 2) return [];

  if (config.format === 'ROUND_ROBIN' || teamIds.length < 4) {
    return buildRoundRobinPairs(teamIds, config.turns);
  }

  const numGroups = Math.max(2, Math.min(config.numGroups, Math.floor(teamIds.length / 2)));
  const groups: string[][] = Array.from({ length: numGroups }, () => []);
  teamIds.forEach((id, idx) => {
    groups[idx % numGroups].push(id);
  });

  if (config.groupPlayType === 'WITHIN_GROUP') {
    const all: GeneratedFixture[] = [];
    groups.forEach((groupTeams) => {
      if (groupTeams.length >= 2) {
        all.push(...buildRoundRobinPairs(groupTeams, config.turns));
      }
    });
    return all.sort((a, b) => a.rodada - b.rodada);
  }

  // Cross-group fixtures (2 groups: A x B; 4+ groups: A x B / C x D or A x D / B x C)
  const fixtures: GeneratedFixture[] = [];
  const pairIndices: [number, number][] = [];
  if (config.groupPlayType === 'CROSS_GROUP_REVERSE' && numGroups >= 4) {
    for (let i = 0; i < numGroups / 2; i += 1) {
      pairIndices.push([i, numGroups - 1 - i]);
    }
  } else {
    for (let i = 0; i < numGroups; i += 2) {
      if (i + 1 < numGroups) pairIndices.push([i, i + 1]);
    }
  }

  let maxPairSize = 1;
  pairIndices.forEach(([gA, gB]) => {
    maxPairSize = Math.max(
      maxPairSize,
      groups[gA]?.length ?? 0,
      groups[gB]?.length ?? 0
    );
  });

  for (let t = 0; t < config.turns; t += 1) {
    const roundOffset = t * maxPairSize;
    pairIndices.forEach(([gA, gB]) => {
      const groupA = groups[gA] ?? [];
      const groupB = groups[gB] ?? [];
      const size = Math.max(groupA.length, groupB.length);
      if (size === 0) return;

      for (let r = 0; r < size; r += 1) {
        for (let i = 0; i < size; i += 1) {
          const teamA = groupA[i];
          const teamB = groupB[(i + r) % size];
          if (teamA && teamB) {
            fixtures.push({
              rodada: roundOffset + r + 1,
              timeCasaId: t % 2 === 1 ? teamB : teamA,
              timeForaId: t % 2 === 1 ? teamA : teamB,
            });
          }
        }
      }
    });
  }

  return fixtures.sort((a, b) => a.rodada - b.rodada);
}

export function previewChampionshipStructure(
  clubCount: number,
  config: FixtureConfig
) {
  let initialPhaseGames = 0;
  const effectiveNumGroups =
    config.format === 'GROUP_STAGE' && clubCount >= 4
      ? Math.max(2, Math.min(config.numGroups, Math.floor(clubCount / 2)))
      : 1;

  if (clubCount >= 2) {
    if (config.format === 'ROUND_ROBIN' || clubCount < 4) {
      const n = clubCount % 2 === 0 ? clubCount : clubCount + 1;
      initialPhaseGames = (n - 1) * (n / 2) * config.turns;
    } else {
      const base = Math.floor(clubCount / effectiveNumGroups);
      const rem = clubCount % effectiveNumGroups;
      const sizes = Array.from(
        { length: effectiveNumGroups },
        (_, i) => base + (i < rem ? 1 : 0)
      );
      if (config.groupPlayType === 'WITHIN_GROUP') {
        sizes.forEach((s) => {
          if (s >= 2) {
            const n = s % 2 === 0 ? s : s + 1;
            initialPhaseGames += (n - 1) * (n / 2) * config.turns;
          }
        });
      } else if (config.groupPlayType === 'CROSS_GROUP_REVERSE' && effectiveNumGroups >= 4) {
        for (let i = 0; i < effectiveNumGroups / 2; i += 1) {
          const j = effectiveNumGroups - 1 - i;
          initialPhaseGames += (sizes[i] ?? 0) * (sizes[j] ?? 0) * config.turns;
        }
      } else {
        for (let i = 0; i < sizes.length; i += 2) {
          if (sizes[i + 1]) {
            initialPhaseGames += sizes[i] * sizes[i + 1] * config.turns;
          }
        }
      }
    }
  }

  let playoffPhaseGames = 0;
  let playoffDescription = 'Sem mata-mata';
  const qualifiers =
    config.format === 'ROUND_ROBIN'
      ? config.playoffTeamsPerGroup
      : effectiveNumGroups * config.playoffTeamsPerGroup;

  if (config.playoffs && qualifiers > 1) {
    let stage = 'Mata-mata';
    if (qualifiers <= 2) {
      playoffPhaseGames = 1;
      stage = 'Final';
    } else if (qualifiers <= 4) {
      playoffPhaseGames = 3;
      stage = 'Semifinais';
    } else if (qualifiers <= 8) {
      playoffPhaseGames = 7;
      stage = 'Quartas de Final';
    } else {
      playoffPhaseGames = qualifiers - 1;
      stage = 'Oitavas de Final';
    }
    playoffDescription = `${qualifiers} classificados para ${stage}`;
  }

  let groupPlayText = 'Todos contra todos';
  if (config.format === 'GROUP_STAGE') {
    if (config.groupPlayType === 'WITHIN_GROUP') {
      groupPlayText = 'Dentro do próprio grupo';
    } else if (effectiveNumGroups === 2) {
      groupPlayText = 'Grupo A x Grupo B (um contra o outro)';
    } else if (config.groupPlayType === 'CROSS_GROUP_REVERSE') {
      groupPlayText = 'Cruzado (A x D, B x C)';
    } else {
      groupPlayText = 'Cruzado (A x B, C x D)';
    }
  }

  return {
    formatText:
      config.format === 'ROUND_ROBIN'
        ? 'Pontos Corridos (Grupo Único)'
        : `${effectiveNumGroups} Grupos`,
    groupPlayText,
    turnsText: config.turns === 1 ? '1 Turno (Ida)' : '2 Turnos (Ida e Volta)',
    initialPhaseGames,
    playoffDescription,
    playoffPhaseGames,
    totalGames: initialPhaseGames + playoffPhaseGames,
  };
}

export interface StandingsGroupSection {
  name: string;
  teams: Time[];
}

export interface ResolvedStandings {
  isGrouped: boolean;
  qualifiersPerGroup: number;
  groupPlayLabel: string | null;
  groupByTeamId: Record<string, string>;
  groups: StandingsGroupSection[];
}

export function sortStandingsTeams(list: Time[]): Time[] {
  return [...list].sort((a, b) => {
    if (b.pontos !== a.pontos) return b.pontos - a.pontos;
    if (b.vitorias !== a.vitorias) return b.vitorias - a.vitorias;
    const sgA = a.gols_pro - a.gols_contra;
    const sgB = b.gols_pro - b.gols_contra;
    if (sgB !== sgA) return sgB - sgA;
    if (b.gols_pro !== a.gols_pro) return b.gols_pro - a.gols_pro;
    return a.nome.localeCompare(b.nome);
  });
}

export function resolveChampionshipStandingsGroups(
  champ: Campeonato | undefined,
  champTeams: Time[],
  _champMatches: Partida[],
  groupStructure?: ChampGroupStructure
): ResolvedStandings {
  if (groupStructure && groupStructure.groupNames.length >= 2 && champTeams.length >= 4) {
    const buckets = new Map<string, Time[]>();
    groupStructure.groupNames.forEach((name) => buckets.set(name, []));
    const resolvedMap: Record<string, string> = {};

    champTeams.forEach((team, idx) => {
      const assigned =
        groupStructure.groupByTeamId[team.id] &&
        buckets.has(groupStructure.groupByTeamId[team.id])
          ? groupStructure.groupByTeamId[team.id]
          : groupStructure.groupNames[idx % groupStructure.groupNames.length];
      buckets.get(assigned)!.push(team);
      resolvedMap[team.id] = assigned;
    });

    const groupPlayLabel =
      groupStructure.groupPlayType === 'WITHIN_GROUP'
        ? 'Jogos dentro do próprio grupo'
        : groupStructure.numGroups === 2
        ? 'Um grupo contra o outro (Grupo A x Grupo B)'
        : groupStructure.groupPlayType === 'CROSS_GROUP_REVERSE'
        ? 'Cruzado (Chave A x D, B x C)'
        : 'Cruzado (Chave A x B, C x D)';

    return {
      isGrouped: true,
      qualifiersPerGroup: groupStructure.playoffs
        ? Math.max(1, groupStructure.playoffTeamsPerGroup)
        : 0,
      groupPlayLabel,
      groupByTeamId: resolvedMap,
      groups: groupStructure.groupNames
        .map((name) => ({
          name,
          teams: sortStandingsTeams(buckets.get(name) ?? []),
        }))
        .filter((g) => g.teams.length > 0),
    };
  }

  if (champ?.formato === 'grupos' && champTeams.length >= 4) {
    const orderedByName = [...champTeams].sort((a, b) =>
      a.nome.localeCompare(b.nome)
    );
    const names = getGroupLabels(2);
    const buckets = new Map<string, Time[]>(names.map((n) => [n, []]));
    const resolvedMap: Record<string, string> = {};
    orderedByName.forEach((t, idx) => {
      const g = names[idx % 2];
      buckets.get(g)!.push(t);
      resolvedMap[t.id] = g;
    });
    return {
      isGrouped: true,
      qualifiersPerGroup: 2,
      groupPlayLabel: 'Fase de Grupos (2 Grupos)',
      groupByTeamId: resolvedMap,
      groups: names.map((name) => ({
        name,
        teams: sortStandingsTeams(buckets.get(name) ?? []),
      })),
    };
  }

  return {
    isGrouped: false,
    qualifiersPerGroup: 4,
    groupPlayLabel: null,
    groupByTeamId: {},
    groups: [
      {
        name: 'Classificação Geral',
        teams: sortStandingsTeams(champTeams),
      },
    ],
  };
}

export interface PlayerCardStatus {
  isSuspended: boolean;
  suspensionRound: number | null;
  yellowCount: number;
  redCount: number;
  cardHistory: {
    tipo: 'cartao_amarelo' | 'cartao_vermelho';
    rodada: number;
    dataHora: string | null;
  }[];
}

export function getPlayerSuspensionStatus(
  atletaId: string,
  champMatches: Partida[],
  eventos: EventoPartida[],
  fallbackSuspenso = false
): PlayerCardStatus {
  const matchById = new Map(champMatches.map((m) => [m.id, m]));
  const cardEvents = eventos
    .filter(
      (ev) =>
        ev.atleta_id === atletaId &&
        (ev.tipo === 'cartao_amarelo' || ev.tipo === 'cartao_vermelho') &&
        matchById.has(ev.partida_id)
    )
    .map((ev) => {
      const m = matchById.get(ev.partida_id)!;
      return {
        tipo: ev.tipo as 'cartao_amarelo' | 'cartao_vermelho',
        rodada: m.rodada,
        dataHora: m.data_hora,
      };
    })
    .sort((a, b) => a.rodada - b.rodada);

  if (cardEvents.length === 0) {
    return {
      isSuspended: fallbackSuspenso,
      suspensionRound: null,
      yellowCount: 0,
      redCount: 0,
      cardHistory: [],
    };
  }

  const rounds = Array.from(new Set(champMatches.map((m) => m.rodada))).sort(
    (a, b) => a - b
  );
  let lastCompletedRound = 0;
  for (const r of rounds) {
    const roundMatches = champMatches.filter((m) => m.rodada === r);
    if (roundMatches.length > 0 && roundMatches.every((m) => m.status === 'encerrado')) {
      lastCompletedRound = r;
    } else {
      break;
    }
  }

  let yellows = 0;
  let reds = 0;
  const suspendedRounds = new Set<number>();

  cardEvents.forEach((ev) => {
    if (ev.tipo === 'cartao_vermelho') {
      reds += 1;
      suspendedRounds.add(ev.rodada + 1);
    } else {
      yellows += 1;
      if (yellows % 3 === 0) {
        suspendedRounds.add(ev.rodada + 1);
      }
    }
  });

  const upcoming = Array.from(suspendedRounds)
    .filter((r) => r > lastCompletedRound)
    .sort((a, b) => a - b);

  return {
    isSuspended: fallbackSuspenso || upcoming.length > 0,
    suspensionRound: upcoming[0] ?? null,
    yellowCount: yellows,
    redCount: reds,
    cardHistory: cardEvents,
  };
}

export type RecentResult = 'V' | 'E' | 'D';

export function getTeamRecentResults(
  teamId: string,
  champMatches: Partida[],
  limit = 5
): RecentResult[] {
  return champMatches
    .filter(
      (m) =>
        m.status === 'encerrado' &&
        (m.time_casa_id === teamId || m.time_fora_id === teamId)
    )
    .sort((a, b) => b.rodada - a.rodada)
    .slice(0, limit)
    .map((m) => {
      const isHome = m.time_casa_id === teamId;
      const myGoals = isHome ? m.gols_casa : m.gols_fora;
      const oppGoals = isHome ? m.gols_fora : m.gols_casa;
      if (myGoals > oppGoals) return 'V';
      if (myGoals < oppGoals) return 'D';
      return 'E';
    });
}
