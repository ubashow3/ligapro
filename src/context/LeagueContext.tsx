import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  UBATUBA_SAMPLE_ATLETAS,
  UBATUBA_SAMPLE_CHAMPS,
  UBATUBA_SAMPLE_COMMENTS,
  UBATUBA_SAMPLE_EVENTOS,
  UBATUBA_SAMPLE_PARTIDAS,
  UBATUBA_SAMPLE_PERFIS,
  UBATUBA_SAMPLE_POSTS,
  UBATUBA_SAMPLE_TIMES,
} from '../data/ubatubaLocalExamples';
import { getDefaultTechnicalStaffForClub } from '../data/ubatubaPreset';
import { seedUbatubaDatabase } from '../data/ubatubaSeed';
import {
  buildChampGroupStructure,
  canUserEditMatchSumula,
  DEFAULT_FEED_ALGORITHM_SETTINGS,
  DEFAULT_FINANCIALS,
  generateChampionshipFixtures,
  getAssignedMatchesForOfficial,
  getUpcomingSundayISO,
  isLeagueAdminRole,
  isMatchOfficialRole,
  isSystemAdminRole,
  loadLigaFullMeta,
  saveLigaFullMeta,
} from '../lib/ligaFullUtils';
import { sanitizeExternalUrl } from '../lib/feedAlgorithm';
import { uploadCompressedMedia } from '../lib/imageCompression';
import { ensureSupabaseReady, supabase } from '../lib/supabase';
import {
  ActiveTab,
  Atleta,
  AuthUser,
  BusinessProfileExtra,
  Campeonato,
  ChampGroupStructure,
  ChampionshipFinancials,
  Comentario,
  EventoPartida,
  FeedAlgorithmSettings,
  FixtureConfig,
  LeagueAdminRecord,
  LigaFullMetadata,
  MatchEventType,
  MatchOfficialSlot,
  MatchPaymentsMap,
  OfficialExtra,
  Partida,
  Perfil,
  Post,
  SystemAdminRecord,
  TechnicalStaffMember,
  Time,
  UserRole,
} from '../types/league';

function reconcileLigaMetaWithDataset(
  prev: LigaFullMetadata,
  champs: Campeonato[],
  teams: Time[],
  athletes: Atleta[],
  matches: Partida[]
): LigaFullMetadata {
  const validChampIds = new Set(champs.map((c) => c.id));
  const validTeamIds = new Set(teams.map((t) => t.id));
  const validAthleteIds = new Set(athletes.map((a) => a.id));
  const validMatchIds = new Set(matches.map((m) => m.id));

  const nextFinancialsByChamp: Record<string, ChampionshipFinancials> = {};
  Object.entries(prev.financialsByChamp ?? {}).forEach(([cid, fin]) => {
    if (validChampIds.has(cid)) nextFinancialsByChamp[cid] = fin;
  });

  const nextMatchExtraById: LigaFullMetadata['matchExtraById'] = {};
  Object.entries(prev.matchExtraById ?? {}).forEach(([mid, extra]) => {
    if (validMatchIds.has(mid)) nextMatchExtraById[mid] = extra;
  });

  const nextMatchOfficialPaymentsByMatchId: Record<string, MatchPaymentsMap> = {};
  Object.entries(prev.matchOfficialPaymentsByMatchId ?? {}).forEach(([mid, payments]) => {
    if (validMatchIds.has(mid)) nextMatchOfficialPaymentsByMatchId[mid] = payments;
  });

  const nextFinePaidByClubChamp: Record<string, boolean> = {};
  Object.entries(prev.finePaidByClubChamp ?? {}).forEach(([key, val]) => {
    const [cid, tid] = key.split(':');
    if (validChampIds.has(cid) && validTeamIds.has(tid)) {
      nextFinePaidByClubChamp[key] = val;
    }
  });

  const nextFinePaidByClubRound: Record<string, boolean> = {};
  Object.entries(prev.finePaidByClubRound ?? {}).forEach(([key, val]) => {
    const [cid, tid] = key.split(':');
    if (validChampIds.has(cid) && validTeamIds.has(tid)) {
      nextFinePaidByClubRound[key] = val;
    }
  });

  const nextClubExtraById: LigaFullMetadata['clubExtraById'] = {};
  Object.entries(prev.clubExtraById ?? {}).forEach(([tid, extra]) => {
    if (validTeamIds.has(tid)) nextClubExtraById[tid] = extra;
  });

  const nextAthleteExtraById: LigaFullMetadata['athleteExtraById'] = {};
  Object.entries(prev.athleteExtraById ?? {}).forEach(([aid, extra]) => {
    if (validAthleteIds.has(aid)) nextAthleteExtraById[aid] = extra;
  });

  const nextClubAdminTokens: Record<string, string> = {};
  Object.entries(prev.clubAdminTokens ?? {}).forEach(([tid, token]) => {
    if (validTeamIds.has(tid)) nextClubAdminTokens[tid] = token;
  });

  const nextStaffByClubId: Record<string, TechnicalStaffMember[]> = {};
  Object.entries(prev.staffByClubId ?? {}).forEach(([tid, list]) => {
    if (validTeamIds.has(tid)) nextStaffByClubId[tid] = list;
  });
  teams.forEach((team) => {
    if (nextStaffByClubId[team.id] === undefined) {
      const defaults = getDefaultTechnicalStaffForClub(team.nome, team.id);
      if (defaults.length > 0) {
        nextStaffByClubId[team.id] = defaults;
      }
    }
  });

  const nextFanIdolsByUserId: Record<string, string[]> = {};
  Object.entries(prev.fanIdolsByUserId ?? {}).forEach(([uid, ids]) => {
    const filtered = ids.filter((aid) => validAthleteIds.has(aid));
    if (filtered.length > 0) nextFanIdolsByUserId[uid] = filtered;
  });

  const nextGroupsByChampId: Record<string, ChampGroupStructure> = {};
  Object.entries(prev.groupsByChampId ?? {}).forEach(([cid, struct]) => {
    if (!validChampIds.has(cid)) return;
    const filteredTeamMap: Record<string, string> = {};
    Object.entries(struct.groupByTeamId ?? {}).forEach(([tid, gName]) => {
      if (validTeamIds.has(tid)) filteredTeamMap[tid] = gName;
    });
    nextGroupsByChampId[cid] = {
      ...struct,
      groupByTeamId: filteredTeamMap,
    };
  });

  const nextClubPixClaimsByKey: LigaFullMetadata['clubPixClaimsByKey'] = {};
  Object.entries(prev.clubPixClaimsByKey ?? {}).forEach(([key, claim]) => {
    const [cid, tid] = key.split(':');
    if (validChampIds.has(cid) && validTeamIds.has(tid) && claim) {
      nextClubPixClaimsByKey[key] = claim;
    }
  });

  return {
    ...prev,
    financialsByChamp: nextFinancialsByChamp,
    matchExtraById: nextMatchExtraById,
    matchOfficialPaymentsByMatchId: nextMatchOfficialPaymentsByMatchId,
    finePaidByClubChamp: nextFinePaidByClubChamp,
    finePaidByClubRound: nextFinePaidByClubRound,
    clubPixClaimsByKey: nextClubPixClaimsByKey,
    clubExtraById: nextClubExtraById,
    athleteExtraById: nextAthleteExtraById,
    clubAdminTokens: nextClubAdminTokens,
    staffByClubId: nextStaffByClubId,
    fanIdolsByUserId: nextFanIdolsByUserId,
    groupsByChampId: nextGroupsByChampId,
  };
}

const POSTS_PAGE_SIZE = 10;

export type ClubPixPaymentMode = 'all' | 'taxa' | 'multas';

export interface ClubPixModalTarget {
  clubId: string;
  campeonatoId: string;
  initialMode?: ClubPixPaymentMode;
  initialRound?: number;
}

export interface MercadoPagoStatus {
  configured: boolean;
  webhookSecretConfigured: boolean;
  webhookUrl: string;
}

export interface SupabaseStatus {
  configured: boolean;
  usingCustomSupabase: boolean;
  supabaseUrl: string;
  serviceRoleConfigured: boolean;
  dbUrlConfigured: boolean;
  schemaReady: boolean;
  bucketReady: boolean;
  tablesFound: number;
  totalTables: number;
  lastError: string | null;
  lastBootstrapAt: string | null;
  sqlSnippet?: string;
}

export interface InspectedSocialAuthor {
  nome: string;
  tipo?: string;
  perfilId?: string;
}

interface LeagueContextValue {
  role: UserRole;
  setRole: (role: UserRole) => void;
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  inspectedSocialAuthor: InspectedSocialAuthor | null;
  openUserSocialProfile: (target: InspectedSocialAuthor) => void;
  clearInspectedSocialProfile: () => void;
  loading: boolean;
  seeding: boolean;
  usingSampleFallback: boolean;
  rlsBlockedWrite: boolean;
  dbError: string | null;
  toastMessage: string | null;
  showToast: (msg: string) => void;

  perfis: Perfil[];
  campeonatos: Campeonato[];
  times: Time[];
  atletas: Atleta[];
  partidas: Partida[];
  eventos: EventoPartida[];
  posts: Post[];
  comentariosByPost: Record<string, Comentario[]>;
  hasMorePosts: boolean;
  loadingMorePosts: boolean;
  likedPostIds: Record<string, boolean>;

  selectedCampeonatoId: string;
  setSelectedCampeonatoId: (id: string) => void;
  selectedPartidaId: string | null;
  setSelectedPartidaId: (id: string | null) => void;
  sumulaPartidaId: string;
  setSumulaPartidaId: (id: string) => void;
  pixPaymentPartidaId: string | null;
  setPixPaymentPartidaId: (id: string | null) => void;
  clubPixModalTarget: ClubPixModalTarget | null;
  setClubPixModalTarget: (target: ClubPixModalTarget | null) => void;
  activeTorcedorId: string;
  setActiveTorcedorId: (id: string) => void;
  activeTorcedor: Perfil | undefined;

  // Auth & Social User Session
  currentUser: AuthUser | null;
  authModalOpen: boolean;
  authModalMode: 'login' | 'register';
  authModalRegisterCategory: 'torcedor' | 'empresa';
  authPromptReason: string | null;
  pendingPostComposer: boolean;
  clearPendingPostComposer: () => void;
  openAuthModal: (
    mode?: 'login' | 'register',
    reason?: string,
    openComposerAfter?: boolean,
    registerCategory?: 'torcedor' | 'empresa'
  ) => void;
  closeAuthModal: () => void;
  registerUser: (input: {
    nome: string;
    email: string;
    password: string;
    favoriteTeamIds: string[];
    favoriteAthleteIds?: string[];
    avatarFile?: File | null;
    accountCategory?: 'torcedor' | 'empresa';
    businessInfo?: BusinessProfileExtra;
  }) => Promise<void>;
  loginWithCredentials: (input: { email: string; password: string }) => Promise<void>;
  loginWithDemoFan: (perfilId: string) => void;
  logoutUser: () => Promise<void>;
  requestPasswordRecovery: (email: string) => Promise<{
    maskedEmail: string;
    recoveryCodePreview: string;
    accountLabel: string;
  }>;
  confirmPasswordRecovery: (input: {
    email: string;
    code: string;
    newPassword: string;
  }) => Promise<void>;
  toggleCurrentUserTeam: (timeId: string) => Promise<void>;
  updateCurrentUserAvatar: (file: File) => Promise<void>;
  userPostIds: Record<string, boolean>;

  // Torcedor: Time e Fã de Jogadores (Ídolos)
  activeFanIdolIds: string[];
  toggleFavoriteAthlete: (atletaId: string) => void;
  isFanOfAthlete: (atletaId: string) => boolean;
  getAthleteFanCount: (atletaId: string) => number;

  // Níveis de Administração (Sistema vs Liga) & Instalação no Servidor
  systemAdmin: SystemAdminRecord | null;
  hasSystemAdmin: boolean;
  serverAdminStatusLoaded: boolean;
  isInstallerRoute: boolean;
  openInstallerRoute: () => void;
  exitInstallerRoute: (openLoginAfter?: boolean) => void;
  installSystemAdmin: (input: {
    nome: string;
    email: string;
    password: string;
    leagueCity?: string;
    leagueName?: string;
  }) => Promise<void>;
  leagueAdmins: LeagueAdminRecord[];
  activeLeagueAdmin: LeagueAdminRecord | null;
  hasCreatedLeagueAdmin: boolean;
  createLeagueAdmin: (input: {
    nome: string;
    email?: string;
    whatsapp?: string;
    pin?: string;
  }) => Promise<LeagueAdminRecord>;
  toggleLeagueAdminStatus: (adminId: string) => void;
  deleteLeagueAdmin: (adminId: string) => Promise<void>;
  enterLeagueAdminSession: (adminId: string, pin?: string) => Promise<boolean>;

  getTimeById: (id?: string | null) => Time | undefined;
  getAtletaById: (id?: string | null) => Atleta | undefined;

  refreshAllData: () => Promise<void>;
  seedUbatubaSampleData: () => Promise<void>;

  // Feed Social & Moderação (Admin do Sistema)
  loadMorePosts: () => Promise<void>;
  createPost: (input: { conteudo: string; imagemFile?: File | null }) => Promise<boolean>;
  likePost: (postId: string) => Promise<void>;
  addComment: (postId: string, texto: string) => Promise<boolean>;
  deletePost: (postId: string) => Promise<void>;
  deleteComment: (postId: string, commentId: string) => Promise<void>;
  saveSocialAnnouncement: (text: string) => void;
  togglePinPost: (postId: string) => void;
  deletePerfilByAdmin: (perfilId: string) => Promise<void>;
  updateBusinessProfileExtra: (perfilId: string, extra: BusinessProfileExtra) => void;
  toggleBusinessVerified: (perfilId: string) => void;
  saveFeedAlgorithmSettings: (settings: FeedAlgorithmSettings) => void;

  // Súmula Ao Vivo
  startMatch: (partidaId: string) => Promise<void>;
  recordMatchEvent: (input: {
    partidaId: string;
    atletaId: string;
    assistAtletaId?: string;
    timeId: string;
    tipo: MatchEventType;
    minuto: number;
    shirtNumber?: number | null;
  }) => Promise<void>;
  finishMatch: (partidaId: string) => Promise<void>;

  // Perfil
  updateAthletePhoto: (atletaId: string, file: File) => Promise<void>;
  updateFavoriteTeam: (timeId: string) => Promise<void>;
  createTorcedorProfile: (input: {
    nome: string;
    email: string;
    timeFavoritoId: string | null;
    avatarFile?: File | null;
  }) => Promise<void>;

  // Admin
  createChampionship: (input: {
    nome: string;
    temporada: string;
    formato: string;
  }) => Promise<void>;
  createTeam: (input: {
    campeonatoId: string;
    nome: string;
    sigla: string;
    whatsapp?: string;
    escudoFile?: File | null;
  }) => Promise<void>;
  updateTeamDetails: (input: {
    timeId: string;
    nome: string;
    sigla: string;
    whatsapp?: string;
    escudoFile?: File | null;
  }) => Promise<void>;
  createAthlete: (input: {
    timeId: string;
    nome: string;
    numeroCamisa: number;
    posicao: string;
    apelido?: string;
    cpf?: string;
    dataNascimento?: string;
    fotoFile?: File | null;
  }) => Promise<void>;
  updateAthleteDetails: (input: {
    atletaId: string;
    nome: string;
    numeroCamisa: number;
    posicao: string;
    apelido?: string;
    cpf?: string;
    dataNascimento?: string;
    fotoFile?: File | null;
  }) => Promise<void>;
  deleteAthlete: (atletaId: string) => Promise<void>;
  createMatch: (input: {
    campeonatoId: string;
    rodada: number;
    timeCasaId: string;
    timeForaId: string;
    localCampo: string;
  }) => Promise<void>;
  updateMatchDetails: (input: {
    partidaId: string;
    localCampo: string;
    dataHora: string | null;
    refereeId?: string;
    assistant1Id?: string;
    assistant2Id?: string;
    tableOfficialId?: string;
    timeCasaId?: string;
    timeForaId?: string;
  }) => Promise<void>;
  generateChampionshipSchedule: (
    campeonatoId: string,
    config: FixtureConfig
  ) => Promise<void>;
  saveSumulaSheet: (input: {
    partidaId: string;
    stats: Record<
      string,
      { shirtNumber: number | null; goals: number; yellows: number; reds: number }
    >;
    finalize?: boolean;
  }) => Promise<void>;
  toggleTeamTaxaPaga: (timeId: string) => Promise<void>;
  toggleTeamAprovado: (timeId: string) => Promise<void>;
  toggleAthleteSuspenso: (atletaId: string) => Promise<void>;
  deleteChampionship: (campeonatoId: string) => Promise<void>;
  createOfficialPerfil: (input: {
    nome: string;
    email?: string;
    tipo: 'arbitro' | 'admin' | 'torcedor';
    apelido?: string;
    cpf?: string;
    contaBancaria?: string;
    funcao?: 'Árbitro' | 'Assistente' | 'Mesário';
    loginEmail?: string;
    pin?: string;
  }) => Promise<{ perfil: Perfil; loginEmail: string; generatedPin?: string }>;
  updateOfficialDetails: (
    perfilId: string,
    input: {
      nome: string;
      email?: string;
      apelido?: string;
      cpf?: string;
      contaBancaria?: string;
      funcao?: 'Árbitro' | 'Assistente' | 'Mesário';
      loginEmail?: string;
      pin?: string;
    }
  ) => Promise<void>;
  resetOfficialAccessPin: (perfilId: string) => Promise<{
    loginEmail: string;
    pin: string;
  }>;
  assignTableOfficialToMatch: (
    partidaId: string,
    tableOfficialId: string | undefined
  ) => void;
  deleteOfficialPerfil: (perfilId: string) => Promise<void>;
  updateOfficialPixKey: (perfilId: string, pixKey: string) => void;
  setMatchOfficialPixPayment: (input: {
    partidaId: string;
    slot: MatchOfficialSlot;
    paid: boolean;
    amount?: number;
    pixKeySnapshot?: string;
  }) => void;
  markAllMatchOfficialsPixPaid: (partidaId: string) => void;
  ligaMeta: LigaFullMetadata;
  leagueCity: string;
  leagueName: string;
  saveLeagueBrandConfig: (input: {
    leagueCity: string;
    leagueName?: string;
  }) => Promise<void>;
  supabaseStatus: SupabaseStatus;
  bootstrappingDb: boolean;
  bootstrapSupabaseNow: () => Promise<void>;
  refreshSupabaseStatus: () => Promise<void>;
  mercadoPagoStatus: MercadoPagoStatus;
  saveLeaguePixConfig: (input: {
    pixKey: string;
    receiverName?: string;
    city?: string;
  }) => void;
  confirmClubPixPayment: (input: {
    campeonatoId: string;
    clubId: string;
    mode: ClubPixPaymentMode;
    round?: number;
  }) => Promise<void>;
  finalizeVerifiedMercadoPagoPayment: (paymentId: string) => Promise<boolean>;
  notifyClubPixSent: (input: {
    campeonatoId: string;
    clubId: string;
    mode: ClubPixPaymentMode;
    amount: number;
  }) => void;
  saveChampionshipFinancials: (
    campeonatoId: string,
    financials: ChampionshipFinancials
  ) => void;
  toggleClubFinePaid: (campeonatoId: string, clubId: string) => void;
  toggleClubRoundFinePaid: (
    campeonatoId: string,
    clubId: string,
    rodada: number
  ) => void;
  generateClubAccessToken: (clubId: string) => string;
  activeClubPortalToken: string | null;
  openClubPortal: (token: string) => void;
  exitClubPortal: () => void;
  resolveClubByToken: (token: string | null) => Time | undefined;
  addTechnicalStaff: (timeId: string, nome: string, cargo: string) => void;
  updateTechnicalStaff: (
    timeId: string,
    staffId: string,
    nome: string,
    cargo: string
  ) => void;
  deleteTechnicalStaff: (timeId: string, staffId: string) => void;
}

const LeagueContext = createContext<LeagueContextValue | null>(null);

function isRlsError(message?: string) {
  if (!message) return false;
  return (
    message.toLowerCase().includes('row-level security') ||
    message.toLowerCase().includes('permission denied')
  );
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value?: string | null): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

interface InMemoryAccount {
  email: string;
  salt: string;
  passwordHash: string;
  user: AuthUser;
}

async function hashPasswordInMemory(password: string, salt: string): Promise<string> {
  const input = new TextEncoder().encode(`${salt}:${password}`);
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const buf = await window.crypto.subtle.digest('SHA-256', input);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let acc = 0;
  for (let i = 0; i < input.length; i += 1) {
    acc = (acc * 31 + input[i]) >>> 0;
  }
  return acc.toString(16);
}

function generateSalt(): string {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint8Array(12);
    window.crypto.getRandomValues(arr);
    return Array.from(arr)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return Math.random().toString(36).slice(2);
}

const ACTIVE_SESSION_STORAGE_KEY = 'ligafull_active_session_v1';
const ACTIVE_TAB_STORAGE_KEY = 'ligafull_active_tab_v1';
const LOCAL_ACCOUNTS_STORAGE_KEY = 'ligafull_local_accounts_v1';

interface StoredSessionSnapshot {
  currentUser: AuthUser;
  role: UserRole;
}

function loadActiveSession(): StoredSessionSnapshot | null {
  if (typeof window === 'undefined') return null;
  const sources = [window.localStorage, window.sessionStorage];
  for (const storage of sources) {
    try {
      const raw = storage.getItem(ACTIVE_SESSION_STORAGE_KEY);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as Partial<StoredSessionSnapshot>;
      if (!parsed?.currentUser?.id || !parsed.role) {
        continue;
      }
      return {
        currentUser: {
          ...parsed.currentUser,
          email: parsed.currentUser.email ?? '',
        },
        role: parsed.role,
      };
    } catch {
      // Try next storage fallback
    }
  }
  return null;
}

function saveActiveSession(snapshot: StoredSessionSnapshot | null): void {
  if (typeof window === 'undefined') return;
  const targets = [window.localStorage, window.sessionStorage];
  for (const storage of targets) {
    try {
      if (!snapshot) {
        storage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
      } else {
        storage.setItem(
          ACTIVE_SESSION_STORAGE_KEY,
          JSON.stringify(snapshot)
        );
      }
    } catch {
      // Ignore storage quota errors
    }
  }
}

function loadSavedActiveTab(initialRole: UserRole): ActiveTab {
  if (typeof window === 'undefined') return 'feed';
  try {
    const raw = window.sessionStorage.getItem(ACTIVE_TAB_STORAGE_KEY);
    if (
      raw === 'feed' ||
      raw === 'campeonatos' ||
      raw === 'sumula' ||
      raw === 'perfil' ||
      (raw === 'admin' && (initialRole === 'admin_sistema' || initialRole === 'admin_liga'))
    ) {
      return raw;
    }
  } catch {
    // Ignore storage read errors
  }
  return 'feed';
}

function saveActiveTab(tab: ActiveTab | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!tab) {
      window.sessionStorage.removeItem(ACTIVE_TAB_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(ACTIVE_TAB_STORAGE_KEY, tab);
    }
  } catch {
    // Ignore storage quota errors
  }
}

function loadLocalAccounts(): Record<string, InMemoryAccount> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_ACCOUNTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, InMemoryAccount>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveLocalAccounts(accounts: Record<string, InMemoryAccount>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      LOCAL_ACCOUNTS_STORAGE_KEY,
      JSON.stringify(accounts)
    );
  } catch {
    // Ignore storage quota errors
  }
}

function generateSixDigitRecoveryCode(): string {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return String(100000 + (arr[0] % 900000));
  }
  return String(100000 + Math.floor(Math.random() * 900000));
}

function maskEmailAddress(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return email;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

function detectInstallerRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return (
    params.get('instalar') === '1' ||
    window.location.pathname.replace(/\/+$/, '').endsWith('/instalar')
  );
}

export function LeagueProvider({ children }: { children: React.ReactNode }) {
  const initialSessionRef = useRef<StoredSessionSnapshot | null | undefined>(undefined);
  if (initialSessionRef.current === undefined) {
    initialSessionRef.current = loadActiveSession();
  }

  const [role, setRole] = useState<UserRole>(
    () => initialSessionRef.current?.role ?? 'torcedor'
  );
  const [activeTab, setActiveTabState] = useState<ActiveTab>(() =>
    loadSavedActiveTab(initialSessionRef.current?.role ?? 'torcedor')
  );
  const [inspectedSocialAuthor, setInspectedSocialAuthor] =
    useState<InspectedSocialAuthor | null>(null);
  const setActiveTab = useCallback(
    (tabOrUpdater: ActiveTab | ((prev: ActiveTab) => ActiveTab)) => {
      setInspectedSocialAuthor(null);
      setActiveTabState((prev) => {
        const next =
          typeof tabOrUpdater === 'function' ? tabOrUpdater(prev) : tabOrUpdater;
        saveActiveTab(next);
        return next;
      });
    },
    []
  );
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [usingSampleFallback, setUsingSampleFallback] = useState(false);
  const [rlsBlockedWrite, setRlsBlockedWrite] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [perfis, setPerfis] = useState<Perfil[]>([]);
  const [campeonatos, setCampeonatos] = useState<Campeonato[]>([]);
  const [times, setTimes] = useState<Time[]>([]);
  const [atletas, setAtletas] = useState<Atleta[]>([]);
  const [partidas, setPartidas] = useState<Partida[]>([]);
  const [eventos, setEventos] = useState<EventoPartida[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [comentariosByPost, setComentariosByPost] = useState<Record<string, Comentario[]>>({});
  const [hasMorePosts, setHasMorePosts] = useState(false);
  const [loadingMorePosts, setLoadingMorePosts] = useState(false);
  const [likedPostIds, setLikedPostIds] = useState<Record<string, boolean>>({});

  const [selectedCampeonatoId, setSelectedCampeonatoId] = useState<string>('');
  const [selectedPartidaId, setSelectedPartidaId] = useState<string | null>(null);
  const [sumulaPartidaId, setSumulaPartidaId] = useState<string>('');
  const [pixPaymentPartidaId, setPixPaymentPartidaId] = useState<string | null>(null);
  const [clubPixModalTarget, setClubPixModalTarget] =
    useState<ClubPixModalTarget | null>(null);
  const [activeTorcedorId, setActiveTorcedorId] = useState<string>(
    () => initialSessionRef.current?.currentUser.perfilId ?? ''
  );
  const [ligaMeta, setLigaMeta] = useState<LigaFullMetadata>(() => loadLigaFullMeta());
  const [activeClubPortalToken, setActiveClubPortalToken] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const raw = new URLSearchParams(window.location.search).get('token');
    return raw && raw.trim() ? raw.trim() : null;
  });
  const [isInstallerRoute, setIsInstallerRoute] = useState<boolean>(() =>
    detectInstallerRoute()
  );

  const updateLigaMeta = useCallback(
    (updater: (prev: LigaFullMetadata) => LigaFullMetadata) => {
      setLigaMeta((prev) => {
        const next = updater(prev);
        saveLigaFullMeta(next);
        return next;
      });
    },
    []
  );

  // Social Auth Session (persisted on this machine until user logs out + Supabase Auth hydration)
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(
    () => initialSessionRef.current?.currentUser ?? null
  );
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [authModalRegisterCategory, setAuthModalRegisterCategory] = useState<
    'torcedor' | 'empresa'
  >('torcedor');
  const [authPromptReason, setAuthPromptReason] = useState<string | null>(null);
  const [pendingPostComposer, setPendingPostComposer] = useState(false);
  const [userPostIds, setUserPostIds] = useState<Record<string, boolean>>({});
  const inMemoryAccountsRef = useRef<Record<string, InMemoryAccount>>(loadLocalAccounts());
  const pendingRecoveryRef = useRef<{
    email: string;
    code: string;
    expiresAt: number;
  } | null>(null);
  const autoSeedAttemptedRef = useRef(false);
  const sessionHydratedRef = useRef(false);

  const adminBearerTokenRef = useRef<string | null>(null);
  const processedMpPaymentIdsRef = useRef<Set<string>>(new Set());
  const [serverAdminStatus, setServerAdminStatus] = useState<{
    configured: boolean;
    nome: string | null;
    emailMasked: string | null;
  }>({ configured: false, nome: null, emailMasked: null });
  const [serverAdminStatusLoaded, setServerAdminStatusLoaded] = useState(false);
  const [mercadoPagoStatus, setMercadoPagoStatus] = useState<MercadoPagoStatus>({
    configured: false,
    webhookSecretConfigured: false,
    webhookUrl: '/api/webhooks/mercadopago',
  });
  const [supabaseStatus, setSupabaseStatus] = useState<SupabaseStatus>({
    configured: true,
    usingCustomSupabase: false,
    supabaseUrl: '',
    serviceRoleConfigured: false,
    dbUrlConfigured: false,
    schemaReady: false,
    bucketReady: false,
    tablesFound: 0,
    totalTables: 8,
    lastError: null,
    lastBootstrapAt: null,
  });
  const [bootstrappingDb, setBootstrappingDb] = useState(false);
  const autoBootstrapAttemptedRef = useRef(false);

  const leagueCity = ligaMeta.leagueCity?.trim() || 'Ubatuba';
  const leagueName =
    ligaMeta.leagueName?.trim() ||
    (leagueCity.toLowerCase() === 'ubatuba'
      ? 'Liga Ubatubense de Futebol'
      : `Liga de Futebol de ${leagueCity}`);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title = `LigaPro ${leagueCity} - ${leagueName}`;
    }
  }, [leagueCity, leagueName]);

  const persistUserSession = useCallback(
    (user: AuthUser | null, nextRole: UserRole) => {
      setCurrentUser(user);
      setRole(nextRole);
      if (nextRole === 'admin_sistema') {
        // Keep custom admin session strictly in React memory (never in localStorage)
        saveActiveSession(null);
      } else {
        saveActiveSession(user ? { currentUser: user, role: nextRole } : null);
      }
    },
    []
  );

  const openUserSocialProfile = useCallback(
    (target: InspectedSocialAuthor) => {
      const cleanName = target.nome.trim();
      if (!cleanName) return;
      if (
        currentUser &&
        currentUser.nome.trim().toLowerCase() === cleanName.toLowerCase() &&
        (!target.perfilId || target.perfilId === currentUser.perfilId)
      ) {
        setInspectedSocialAuthor(null);
        setActiveTabState('perfil');
        return;
      }
      setInspectedSocialAuthor({
        nome: cleanName,
        tipo: target.tipo,
        perfilId: target.perfilId,
      });
      setActiveTabState('perfil');
    },
    [currentUser]
  );

  const clearInspectedSocialProfile = useCallback(() => {
    setInspectedSocialAuthor(null);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3800);
  }, []);

  const loadLocalExamples = useCallback(() => {
    setPerfis(UBATUBA_SAMPLE_PERFIS);
    setCampeonatos(UBATUBA_SAMPLE_CHAMPS);
    setTimes(UBATUBA_SAMPLE_TIMES);
    setAtletas(UBATUBA_SAMPLE_ATLETAS);
    setPartidas(UBATUBA_SAMPLE_PARTIDAS);
    setEventos(UBATUBA_SAMPLE_EVENTOS);
    setPosts(UBATUBA_SAMPLE_POSTS);
    setComentariosByPost(UBATUBA_SAMPLE_COMMENTS);
    setHasMorePosts(false);
    setSelectedCampeonatoId(UBATUBA_SAMPLE_CHAMPS[0]?.id ?? '');
    setSumulaPartidaId(UBATUBA_SAMPLE_PARTIDAS[0]?.id ?? '');
    setActiveTorcedorId(
      UBATUBA_SAMPLE_PERFIS.find((p) => p.tipo === 'torcedor')?.id ?? ''
    );
    updateLigaMeta((prev) =>
      reconcileLigaMetaWithDataset(
        prev,
        UBATUBA_SAMPLE_CHAMPS,
        UBATUBA_SAMPLE_TIMES,
        UBATUBA_SAMPLE_ATLETAS,
        UBATUBA_SAMPLE_PARTIDAS
      )
    );
    setUsingSampleFallback(true);
  }, [updateLigaMeta]);

  const fetchCommentsForPosts = useCallback(async (postIds: string[]) => {
    if (postIds.length === 0) return {};
    const { data, error } = await supabase
      .from('comentarios')
      .select('*')
      .in('post_id', postIds)
      .order('criado_em', { ascending: true });

    if (error || !data) return {};
    const grouped: Record<string, Comentario[]> = {};
    (data as Comentario[]).forEach((c) => {
      if (!grouped[c.post_id]) grouped[c.post_id] = [];
      grouped[c.post_id].push(c);
    });
    return grouped;
  }, []);

  const refreshAllData = useCallback(async () => {
    setLoading(true);
    setDbError(null);
    try {
      const publicCfg = await ensureSupabaseReady();

      const runQueries = () =>
        Promise.all([
          supabase.from('perfis').select('*'),
          supabase.from('campeonatos').select('*'),
          supabase.from('times').select('*').order('pontos', { ascending: false }),
          supabase.from('atletas').select('*').order('gols', { ascending: false }),
          supabase.from('partidas').select('*').order('rodada', { ascending: true }),
          supabase.from('eventos_partida').select('*').order('minuto', { ascending: true }),
          supabase
            .from('posts')
            .select('*')
            .order('criado_em', { ascending: false })
            .range(0, POSTS_PAGE_SIZE - 1),
        ]);

      let [
        perfisRes,
        champsRes,
        timesRes,
        atletasRes,
        partidasRes,
        eventosRes,
        postsRes,
      ] = await runQueries();

      let firstError =
        perfisRes.error ||
        champsRes.error ||
        timesRes.error ||
        atletasRes.error ||
        partidasRes.error ||
        eventosRes.error ||
        postsRes.error;

      if (
        firstError &&
        /42P01|PGRST205|does not exist|Could not find the table/i.test(firstError.message) &&
        !autoBootstrapAttemptedRef.current
      ) {
        autoBootstrapAttemptedRef.current = true;
        try {
          const bootRes = await fetch('/api/supabase/bootstrap', { method: 'POST' });
          const bootData = (await bootRes.json()) as SupabaseStatus;
          setSupabaseStatus(bootData);
          if (bootData.schemaReady) {
            [
              perfisRes,
              champsRes,
              timesRes,
              atletasRes,
              partidasRes,
              eventosRes,
              postsRes,
            ] = await runQueries();
            firstError =
              perfisRes.error ||
              champsRes.error ||
              timesRes.error ||
              atletasRes.error ||
              partidasRes.error ||
              eventosRes.error ||
              postsRes.error;
          }
        } catch {
          // Keep original error if bootstrap request fails
        }
      }

      if (firstError) {
        throw new Error(firstError.message);
      }

      let nextPerfis = (perfisRes.data ?? []) as Perfil[];
      let nextChamps = (champsRes.data ?? []) as Campeonato[];
      let nextTimes = (timesRes.data ?? []) as Time[];
      let nextAtletas = (atletasRes.data ?? []) as Atleta[];
      let nextPartidas = (partidasRes.data ?? []) as Partida[];
      let nextEventos = (eventosRes.data ?? []) as EventoPartida[];
      let nextPosts = (postsRes.data ?? []) as Post[];

      // If Supabase tables are completely empty, seed initial records once automatically
      if (
        nextChamps.length === 0 &&
        nextTimes.length === 0 &&
        nextPosts.length === 0 &&
        !autoSeedAttemptedRef.current
      ) {
        autoSeedAttemptedRef.current = true;
        try {
          await seedUbatubaDatabase({
            leagueCity: publicCfg.leagueCity,
            leagueName: publicCfg.leagueName,
          });
          const [p2, c2, t2, a2, m2, e2, po2] = await runQueries();
          if (!c2.error) nextChamps = (c2.data ?? []) as Campeonato[];
          if (!t2.error) nextTimes = (t2.data ?? []) as Time[];
          if (!p2.error) nextPerfis = (p2.data ?? []) as Perfil[];
          if (!a2.error) nextAtletas = (a2.data ?? []) as Atleta[];
          if (!m2.error) nextPartidas = (m2.data ?? []) as Partida[];
          if (!e2.error) nextEventos = (e2.data ?? []) as EventoPartida[];
          if (!po2.error) nextPosts = (po2.data ?? []) as Post[];
        } catch {
          // If auto-seed fails (e.g., RLS restriction), fall back below
        }
      }

      if (nextChamps.length === 0 && nextTimes.length === 0 && nextPosts.length === 0) {
        loadLocalExamples();
        return;
      }

      setUsingSampleFallback(false);
      setRlsBlockedWrite(false);
      setPerfis(nextPerfis);
      setCampeonatos(nextChamps);
      setTimes(nextTimes);
      setAtletas(nextAtletas);
      setPartidas(nextPartidas);
      setEventos(nextEventos);
      setPosts(nextPosts);
      setHasMorePosts(nextPosts.length === POSTS_PAGE_SIZE);

      updateLigaMeta((prev) =>
        reconcileLigaMetaWithDataset(
          prev,
          nextChamps,
          nextTimes,
          nextAtletas,
          nextPartidas
        )
      );

      const commentsMap = await fetchCommentsForPosts(nextPosts.map((p) => p.id));
      setComentariosByPost(commentsMap);

      setSelectedCampeonatoId((prev) =>
        prev && nextChamps.some((c) => c.id === prev) ? prev : nextChamps[0]?.id ?? ''
      );

      setSumulaPartidaId((prev) => {
        if (prev && nextPartidas.some((p) => p.id === prev)) return prev;
        const live = nextPartidas.find((p) => p.status === 'ao_vivo');
        return live?.id ?? nextPartidas[0]?.id ?? '';
      });

      setActiveTorcedorId((prev) => {
        if (prev && nextPerfis.some((p) => p.id === prev && p.tipo === 'torcedor')) {
          return prev;
        }
        return nextPerfis.find((p) => p.tipo === 'torcedor')?.id ?? nextPerfis[0]?.id ?? '';
      });

      if (!sessionHydratedRef.current) {
        sessionHydratedRef.current = true;
        const storedSession = loadActiveSession();
        if (storedSession) {
          setCurrentUser(storedSession.currentUser);
          setRole(storedSession.role);
        } else {
          try {
            const { data: sessData } = await supabase.auth.getSession();
            const sessUser = sessData?.session?.user;
            if (sessUser?.email) {
              const cleanEmail = sessUser.email.toLowerCase();
              const matchedPerfil = nextPerfis.find(
                (p) => p.email.toLowerCase() === cleanEmail
              );
              const metaTeams = Array.isArray(sessUser.user_metadata?.favorite_team_ids)
                ? (sessUser.user_metadata.favorite_team_ids as string[]).slice(0, 1)
                : matchedPerfil?.time_favorito_id
                ? [matchedPerfil.time_favorito_id]
                : [];
              const userNome =
                matchedPerfil?.nome ??
                (typeof sessUser.user_metadata?.nome === 'string'
                  ? sessUser.user_metadata.nome
                  : cleanEmail.split('@')[0]);
              const hydratedId = matchedPerfil?.id ?? sessUser.id;
              const hydratedUser: AuthUser = {
                id: sessUser.id,
                perfilId: hydratedId,
                nome: userNome,
                email: cleanEmail,
                tipo: 'torcedor',
                avatar_url: matchedPerfil?.avatar_url ?? null,
                favoriteTeamIds: metaTeams,
                favoriteAthleteIds:
                  loadLigaFullMeta().fanIdolsByUserId?.[hydratedId] ?? [],
              };
              persistUserSession(hydratedUser, 'torcedor');
            }
          } catch {
            // Ignore auth session hydration errors
          }
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Falha ao conectar com o Supabase.';
      setDbError(message);
      loadLocalExamples();
    } finally {
      setLoading(false);
    }
  }, [fetchCommentsForPosts, loadLocalExamples, updateLigaMeta]);

  useEffect(() => {
    void refreshAllData();
  }, [refreshAllData]);

  useEffect(() => {
    let active = true;
    const statusPromise = fetch('/api/system-admin/status', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          payload: {
            configured?: boolean;
            nome?: string | null;
            emailMasked?: string | null;
          } | null
        ) => {
          if (!active || !payload) return;
          setServerAdminStatus({
            configured: Boolean(payload.configured),
            nome: payload.nome ?? null,
            emailMasked: payload.emailMasked ?? null,
          });
        }
      )
      .catch(() => {
        // Ignore if running in static preview without backend
      });

    const sessionPromise = fetch('/api/system-admin/me', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          payload: {
            user?: {
              id: string;
              nome: string;
              email: string;
              tipo: 'admin_sistema';
            };
          } | null
        ) => {
          if (!active || !payload?.user || payload.user.tipo !== 'admin_sistema') {
            return;
          }
          // Só restaura o Admin Geral se não houver outra conta de usuário ativa salva
          if (loadActiveSession()) return;
          const meta = loadLigaFullMeta();
          const sysUser: AuthUser = {
            id: payload.user.id,
            perfilId: payload.user.id,
            nome: payload.user.nome,
            email: payload.user.email,
            tipo: 'admin_sistema',
            avatar_url: null,
            favoriteTeamIds: [],
            favoriteAthleteIds: meta.fanIdolsByUserId?.[payload.user.id] ?? [],
          };
          setCurrentUser(sysUser);
          setRole('admin_sistema');
          try {
            const savedTab = window.sessionStorage.getItem(ACTIVE_TAB_STORAGE_KEY);
            if (savedTab === 'admin') {
              setActiveTabState('admin');
            }
          } catch {
            // Ignore storage errors
          }
        }
      )
      .catch(() => {
        // Ignore if running without backend
      });

    void Promise.all([statusPromise, sessionPromise]).finally(() => {
      if (active) setServerAdminStatusLoaded(true);
    });

    fetch('/api/payments/mercadopago/status')
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          payload: {
            configured?: boolean;
            webhookSecretConfigured?: boolean;
            webhookUrl?: string;
          } | null
        ) => {
          if (!active || !payload) return;
          setMercadoPagoStatus({
            configured: Boolean(payload.configured),
            webhookSecretConfigured: Boolean(payload.webhookSecretConfigured),
            webhookUrl:
              typeof payload.webhookUrl === 'string' && payload.webhookUrl
                ? payload.webhookUrl
                : '/api/webhooks/mercadopago',
          });
        }
      )
      .catch(() => {
        // Ignore if running in static preview without backend
      });

    fetch('/api/league-brand-config')
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          payload: {
            leagueCity?: string;
            leagueName?: string;
            updatedAt?: string;
          } | null
        ) => {
          if (!active || !payload) return;
          const srvCity =
            typeof payload.leagueCity === 'string' && payload.leagueCity.trim()
              ? payload.leagueCity.trim()
              : '';
          const srvName =
            typeof payload.leagueName === 'string' && payload.leagueName.trim()
              ? payload.leagueName.trim()
              : '';
          if (!srvCity && !srvName) return;
          updateLigaMeta((prev) => ({
            ...prev,
            leagueCity:
              payload.updatedAt || !prev.leagueCity ? srvCity || prev.leagueCity : prev.leagueCity,
            leagueName:
              payload.updatedAt || !prev.leagueName ? srvName || prev.leagueName : prev.leagueName,
          }));
        }
      )
      .catch(() => {
        // Ignore if running without backend
      });

    fetch('/api/supabase/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: SupabaseStatus | null) => {
        if (!active || !payload) return;
        setSupabaseStatus(payload);
      })
      .catch(() => {
        // Ignore if running without backend
      });

    fetch('/api/league-pix-config')
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          payload: {
            leaguePixKey?: string;
            leaguePixReceiverName?: string;
            leaguePixCity?: string;
            updatedAt?: string;
          } | null
        ) => {
          if (!active || !payload) return;
          const serverKey =
            typeof payload.leaguePixKey === 'string' ? payload.leaguePixKey.trim() : '';
          const safeServerKey =
            serverKey.toUpperCase().startsWith('APP_USR-') ||
            serverKey.toUpperCase().startsWith('TEST-')
              ? ''
              : serverKey;
          updateLigaMeta((prev) => {
            const localKey = (prev.leaguePixKey ?? '').trim();
            const localIsSecret =
              localKey.toUpperCase().startsWith('APP_USR-') ||
              localKey.toUpperCase().startsWith('TEST-');
            const nextKey =
              payload.updatedAt || safeServerKey
                ? safeServerKey
                : localIsSecret
                ? ''
                : prev.leaguePixKey;
            return {
              ...prev,
              leaguePixKey: nextKey,
              leaguePixReceiverName:
                typeof payload.leaguePixReceiverName === 'string' &&
                payload.leaguePixReceiverName
                  ? payload.leaguePixReceiverName
                  : prev.leaguePixReceiverName,
              leaguePixCity:
                typeof payload.leaguePixCity === 'string' && payload.leaguePixCity
                  ? payload.leaguePixCity
                  : prev.leaguePixCity,
            };
          });
        }
      )
      .catch(() => {
        // Ignore if running in static preview without backend
      });

    return () => {
      active = false;
    };
  }, [updateLigaMeta]);

  useEffect(() => {
    if (typeof window === 'undefined' || !currentUser || partidas.length === 0) return;
    if (!isMatchOfficialRole(role)) return;
    const params = new URLSearchParams(window.location.search);
    const matchParam = params.get('match');
    const pixParam = params.get('pix');
    if (!matchParam || pixParam !== '1') return;
    const targetMatch = partidas.find((p) => p.id === matchParam);
    if (!targetMatch) return;
    setSumulaPartidaId(targetMatch.id);
    setActiveTabState('sumula');
    if (targetMatch.status === 'encerrado') {
      setPixPaymentPartidaId(targetMatch.id);
    } else {
      showToast('O QR Code PIX é liberado após o fechamento da súmula.');
    }
    params.delete('match');
    params.delete('pix');
    const nextSearch = params.toString();
    const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', nextUrl);
  }, [currentUser, partidas, role, showToast]);

  const activeTorcedor = useMemo(
    () =>
      perfis.find((p) => p.id === activeTorcedorId && p.tipo === 'torcedor') ??
      perfis.find((p) => p.tipo === 'torcedor') ??
      perfis[0],
    [activeTorcedorId, perfis]
  );

  const getTimeById = useCallback(
    (id?: string | null) => (id ? times.find((t) => t.id === id) : undefined),
    [times]
  );

  const getAtletaById = useCallback(
    (id?: string | null) => (id ? atletas.find((a) => a.id === id) : undefined),
    [atletas]
  );

  const seedUbatubaSampleData = useCallback(async () => {
    setSeeding(true);
    try {
      const result = await seedUbatubaDatabase({
        leagueCity,
        leagueName,
        forceSampleClubs: true,
      });
      setRlsBlockedWrite(false);
      await refreshAllData();
      showToast(result.message);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao popular dados.';
      if (isRlsError(msg)) {
        setRlsBlockedWrite(true);
        loadLocalExamples();
        showToast(
          'Exemplos carregados na sessão! Libere as políticas RLS no Supabase para salvar na nuvem.'
        );
      } else {
        showToast(msg);
      }
    } finally {
      setSeeding(false);
    }
  }, [leagueCity, leagueName, loadLocalExamples, refreshAllData, showToast]);

  // Feed Social (Paginação de 10 em 10)
  const loadMorePosts = useCallback(async () => {
    if (loadingMorePosts || !hasMorePosts) return;
    setLoadingMorePosts(true);
    try {
      const from = posts.length;
      const to = from + POSTS_PAGE_SIZE - 1;
      const { data, error } = await supabase
        .from('posts')
        .select('*')
        .order('criado_em', { ascending: false })
        .range(from, to);

      if (error) throw new Error(error.message);
      const nextBatch = (data ?? []) as Post[];
      if (nextBatch.length > 0) {
        const extraComments = await fetchCommentsForPosts(nextBatch.map((p) => p.id));
        setPosts((prev) => [...prev, ...nextBatch]);
        setComentariosByPost((prev) => ({ ...prev, ...extraComments }));
      }
      setHasMorePosts(nextBatch.length === POSTS_PAGE_SIZE);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao carregar mais postagens.');
    } finally {
      setLoadingMorePosts(false);
    }
  }, [fetchCommentsForPosts, hasMorePosts, loadingMorePosts, posts.length, showToast]);

  const openAuthModal = useCallback(
    (
      mode: 'login' | 'register' = 'login',
      reason?: string,
      openComposerAfter = false,
      registerCategory: 'torcedor' | 'empresa' = 'torcedor'
    ) => {
      setAuthModalMode(mode);
      setAuthModalRegisterCategory(registerCategory);
      setAuthPromptReason(reason ?? null);
      if (openComposerAfter) {
        setPendingPostComposer(true);
      }
      setAuthModalOpen(true);
    },
    []
  );

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
    setAuthPromptReason(null);
  }, []);

  const clearPendingPostComposer = useCallback(() => {
    setPendingPostComposer(false);
  }, []);

  const createPost = useCallback(
    async ({
      conteudo,
      imagemFile,
    }: {
      conteudo: string;
      imagemFile?: File | null;
    }): Promise<boolean> => {
      if (!currentUser) {
        openAuthModal(
          'login',
          'Faça login ou cadastre-se para publicar no Feed da Liga.',
          true
        );
        return false;
      }

      const businessProfile =
        ligaMeta.businessExtraByPerfilId?.[currentUser.perfilId];

      const authorTipo =
        role === 'admin_sistema'
          ? 'Administrador Geral'
          : role === 'admin_liga'
          ? 'Administrador da Liga'
          : role === 'mesario'
          ? 'Mesário'
          : businessProfile
          ? `Loja Parceira · ${businessProfile.segmento}`
          : 'Torcedor';

      const authorMeta = {
        nome: currentUser.nome,
        tipo: authorTipo,
      };

      let imagemUrl: string | null = null;
      let sizeNote = '';

      if (imagemFile) {
        try {
          const uploaded = await uploadCompressedMedia(imagemFile, 'posts');
          imagemUrl = uploaded.publicUrl;
          sizeNote = ` (${Math.round(uploaded.compressedBytes / 1024)} KB)`;
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Falha no upload da imagem.';
          showToast(`Erro ao enviar foto para o Storage: ${msg}`);
          return false;
        }
      }

      const { data, error } = await supabase
        .from('posts')
        .insert({
          autor_nome: authorMeta.nome,
          autor_tipo: authorMeta.tipo,
          conteudo: conteudo.trim(),
          imagem_url: imagemUrl,
          curtidas: 0,
        })
        .select()
        .single();

      if (error || !data) {
        if (error && isRlsError(error.message)) {
          setRlsBlockedWrite(true);
        }
        showToast(
          `Erro ao salvar publicação no Supabase: ${error?.message ?? 'resposta vazia'}`
        );
        return false;
      }

      const inserted = data as Post;
      setUsingSampleFallback(false);
      setPosts((prev) => [inserted, ...prev]);
      setUserPostIds((prev) => ({ ...prev, [inserted.id]: true }));
      showToast(`Publicação salva no Supabase${sizeNote}!`);
      return true;
    },
    [currentUser, ligaMeta.businessExtraByPerfilId, openAuthModal, role, showToast]
  );

  const likePost = useCallback(
    async (postId: string) => {
      const target = posts.find((p) => p.id === postId);
      if (!target) return;
      const alreadyLiked = !!likedPostIds[postId];
      const nextLikes = alreadyLiked
        ? Math.max(0, target.curtidas - 1)
        : target.curtidas + 1;

      setLikedPostIds((prev) => ({ ...prev, [postId]: !alreadyLiked }));
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, curtidas: nextLikes } : p))
      );

      if (isUuid(postId)) {
        const { error } = await supabase
          .from('posts')
          .update({ curtidas: nextLikes })
          .eq('id', postId);
        if (error) {
          if (isRlsError(error.message)) setRlsBlockedWrite(true);
          showToast(`Erro ao atualizar curtida no Supabase: ${error.message}`);
        }
      }
    },
    [likedPostIds, posts, showToast]
  );

  const addComment = useCallback(
    async (postId: string, texto: string): Promise<boolean> => {
      if (!currentUser) {
        openAuthModal('login', 'Faça login para comentar nas publicações da liga.');
        return false;
      }

      const trimmed = texto.trim();
      if (!trimmed) return false;

      if (!isUuid(postId)) {
        showToast('Publicação local não possui ID válido no Supabase.');
        return false;
      }

      const { data, error } = await supabase
        .from('comentarios')
        .insert({
          post_id: postId,
          autor_nome: currentUser.nome,
          texto: trimmed,
        })
        .select()
        .single();

      if (error || !data) {
        if (error && isRlsError(error.message)) setRlsBlockedWrite(true);
        showToast(
          `Erro ao salvar comentário no Supabase: ${error?.message ?? 'resposta vazia'}`
        );
        return false;
      }

      setComentariosByPost((prev) => ({
        ...prev,
        [postId]: [...(prev[postId] ?? []), data as Comentario],
      }));
      showToast('Comentário salvo no Supabase!');
      return true;
    },
    [currentUser, openAuthModal, showToast]
  );

  const deletePost = useCallback(
    async (postId: string) => {
      if (isUuid(postId)) {
        const { error } = await supabase.from('posts').delete().eq('id', postId);
        if (error) {
          if (isRlsError(error.message)) setRlsBlockedWrite(true);
          showToast(`Erro ao excluir postagem no Supabase: ${error.message}`);
          return;
        }
      }
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      if (ligaMeta.pinnedPostId === postId) {
        updateLigaMeta((prev) => ({ ...prev, pinnedPostId: null }));
      }
      showToast('Postagem removida da rede social.');
    },
    [ligaMeta.pinnedPostId, showToast, updateLigaMeta]
  );

  const deleteComment = useCallback(
    async (postId: string, commentId: string) => {
      if (isUuid(commentId)) {
        const { error } = await supabase.from('comentarios').delete().eq('id', commentId);
        if (error) {
          if (isRlsError(error.message)) setRlsBlockedWrite(true);
          showToast(`Erro ao excluir comentário: ${error.message}`);
          return;
        }
      }
      setComentariosByPost((prev) => ({
        ...prev,
        [postId]: (prev[postId] ?? []).filter((c) => c.id !== commentId),
      }));
      showToast('Comentário removido pelo Administrador do Sistema.');
    },
    [showToast]
  );

  const saveSocialAnnouncement = useCallback(
    (text: string) => {
      updateLigaMeta((prev) => ({
        ...prev,
        socialAnnouncement: text.trim(),
      }));
      showToast(
        text.trim()
          ? 'Aviso oficial publicado no topo da rede social!'
          : 'Aviso oficial removido do topo da rede social.'
      );
    },
    [showToast, updateLigaMeta]
  );

  const togglePinPost = useCallback(
    (postId: string) => {
      updateLigaMeta((prev) => {
        const next = prev.pinnedPostId === postId ? null : postId;
        return { ...prev, pinnedPostId: next };
      });
      showToast(
        ligaMeta.pinnedPostId === postId
          ? 'Publicação desafixada.'
          : 'Publicação fixada no destaque da rede social!'
      );
    },
    [ligaMeta.pinnedPostId, showToast, updateLigaMeta]
  );

  const deletePerfilByAdmin = useCallback(
    async (perfilId: string) => {
      const target = perfis.find((p) => p.id === perfilId);
      if (isUuid(perfilId)) {
        const { error } = await supabase.from('perfis').delete().eq('id', perfilId);
        if (error) {
          if (isRlsError(error.message)) setRlsBlockedWrite(true);
          throw new Error(`Erro ao remover usuário: ${error.message}`);
        }
      }
      setPerfis((prev) => prev.filter((p) => p.id !== perfilId));
      showToast(`Usuário "${target?.nome ?? 'Perfil'}" removido.`);
    },
    [perfis, showToast]
  );

  const updateBusinessProfileExtra = useCallback(
    (perfilId: string, extra: BusinessProfileExtra) => {
      const canEdit =
        isSystemAdminRole(role) ||
        (currentUser && currentUser.perfilId === perfilId);
      if (!canEdit) {
        showToast('Sem permissão para editar este perfil comercial.');
        return;
      }
      const cleanSite = extra.siteUrl ? sanitizeExternalUrl(extra.siteUrl) ?? '' : '';
      updateLigaMeta((prev) => {
        const existing = prev.businessExtraByPerfilId?.[perfilId];
        return {
          ...prev,
          businessExtraByPerfilId: {
            ...(prev.businessExtraByPerfilId ?? {}),
            [perfilId]: {
              ...existing,
              ...extra,
              nomeFantasia: extra.nomeFantasia.trim(),
              segmento: extra.segmento.trim() || 'Materiais Esportivos',
              cidade: extra.cidade?.trim() || 'Ubatuba',
              whatsapp: extra.whatsapp?.trim() || '',
              instagram: extra.instagram?.trim() || '',
              siteUrl: cleanSite,
              promocaoDestaque: extra.promocaoDestaque?.trim() || '',
              criadoEm: existing?.criadoEm ?? new Date().toISOString(),
            },
          },
        };
      });
      showToast('Perfil da Loja Esportiva salvo com sucesso!');
    },
    [currentUser, role, showToast, updateLigaMeta]
  );

  const toggleBusinessVerified = useCallback(
    (perfilId: string) => {
      if (!isSystemAdminRole(role)) {
        showToast('Apenas o Administrador do Sistema pode verificar empresas parceiras.');
        return;
      }
      updateLigaMeta((prev) => {
        const current = prev.businessExtraByPerfilId?.[perfilId];
        if (!current) return prev;
        return {
          ...prev,
          businessExtraByPerfilId: {
            ...(prev.businessExtraByPerfilId ?? {}),
            [perfilId]: {
              ...current,
              verificado: !current.verificado,
            },
          },
        };
      });
      showToast('Status de verificação da loja parceira atualizado!');
    },
    [role, showToast, updateLigaMeta]
  );

  const saveFeedAlgorithmSettings = useCallback(
    (settings: FeedAlgorithmSettings) => {
      if (!isSystemAdminRole(role)) {
        showToast('Apenas o Administrador do Sistema pode ajustar o algoritmo do feed.');
        return;
      }
      const normalized: FeedAlgorithmSettings = {
        boostResenhas: Boolean(settings.boostResenhas),
        adFrequencyPosts: Math.max(
          2,
          Math.min(8, Math.round(Number(settings.adFrequencyPosts) || 3))
        ),
        businessCalloutHeadline: settings.businessCalloutHeadline?.trim() ?? '',
      };
      updateLigaMeta((prev) => ({
        ...prev,
        feedAlgorithmSettings: normalized ?? DEFAULT_FEED_ALGORITHM_SETTINGS,
      }));
      showToast('Configurações do algoritmo de resenhas e anúncios salvas!');
    },
    [role, showToast, updateLigaMeta]
  );

  // Súmula Ao Vivo
  const startMatch = useCallback(
    async (partidaId: string) => {
      if (
        !canUserEditMatchSumula(
          role,
          currentUser?.perfilId,
          partidaId,
          ligaMeta.matchExtraById
        )
      ) {
        showToast(
          'Modo somente leitura: você só pode iniciar e editar a súmula em que foi relacionado.'
        );
        return;
      }

      if (isUuid(partidaId)) {
        const { error } = await supabase
          .from('partidas')
          .update({ status: 'ao_vivo' })
          .eq('id', partidaId);
        if (error) {
          if (isRlsError(error.message)) setRlsBlockedWrite(true);
          showToast(`Erro ao iniciar partida no Supabase: ${error.message}`);
          return;
        }
      }

      setPartidas((prev) =>
        prev.map((p) => (p.id === partidaId ? { ...p, status: 'ao_vivo' } : p))
      );
      showToast('Partida iniciada no Supabase (status: ao_vivo)!');
    },
    [currentUser?.perfilId, ligaMeta.matchExtraById, role, showToast]
  );

  const recordMatchEvent = useCallback(
    async ({
      partidaId,
      atletaId,
      assistAtletaId,
      timeId,
      tipo,
      minuto,
      shirtNumber,
    }: {
      partidaId: string;
      atletaId: string;
      assistAtletaId?: string;
      timeId: string;
      tipo: MatchEventType;
      minuto: number;
      shirtNumber?: number | null;
    }) => {
      if (
        !canUserEditMatchSumula(
          role,
          currentUser?.perfilId,
          partidaId,
          ligaMeta.matchExtraById
        )
      ) {
        showToast(
          'Modo somente leitura: você só pode lançar eventos nas súmulas em que foi relacionado.'
        );
        return;
      }
      const match = partidas.find((p) => p.id === partidaId);
      const atleta = atletas.find((a) => a.id === atletaId);
      if (!match || !atleta) return;

      if (
        shirtNumber !== undefined &&
        shirtNumber !== null &&
        Number.isFinite(shirtNumber) &&
        shirtNumber >= 0
      ) {
        const cleanNum = Math.floor(shirtNumber);
        updateLigaMeta((prev) => ({
          ...prev,
          matchExtraById: {
            ...prev.matchExtraById,
            [partidaId]: {
              ...prev.matchExtraById[partidaId],
              lineupNumbers: {
                ...(prev.matchExtraById[partidaId]?.lineupNumbers ?? {}),
                [atletaId]: cleanNum,
              },
            },
          },
        }));
      }

      const canPersist =
        isUuid(partidaId) && isUuid(atletaId) && isUuid(timeId);

      let createdEvent: EventoPartida = {
        id: `local-ev-${Date.now()}`,
        partida_id: partidaId,
        atleta_id: atletaId,
        time_id: timeId,
        tipo,
        minuto,
      };

      if (canPersist && tipo !== 'assistencia') {
        const { data, error } = await supabase
          .from('eventos_partida')
          .insert({
            partida_id: partidaId,
            atleta_id: atletaId,
            time_id: timeId,
            tipo,
            minuto,
          })
          .select()
          .single();
        if (error) {
          if (isRlsError(error.message)) setRlsBlockedWrite(true);
          showToast(`Erro ao salvar evento no Supabase: ${error.message}`);
          return;
        }
        if (data) createdEvent = data as EventoPartida;
      }

      const newEvents: EventoPartida[] = [createdEvent];

      if (tipo === 'gol') {
        const isHome = timeId === match.time_casa_id;
        const nextHomeGoals = isHome ? match.gols_casa + 1 : match.gols_casa;
        const nextAwayGoals = !isHome ? match.gols_fora + 1 : match.gols_fora;

        if (canPersist) {
          const [matchUpd, athUpd] = await Promise.all([
            supabase
              .from('partidas')
              .update({
                gols_casa: nextHomeGoals,
                gols_fora: nextAwayGoals,
                status: match.status === 'agendado' ? 'ao_vivo' : match.status,
              })
              .eq('id', partidaId),
            supabase
              .from('atletas')
              .update({ gols: atleta.gols + 1 })
              .eq('id', atletaId),
          ]);
          if (matchUpd.error) {
            showToast(`Erro ao atualizar placar no Supabase: ${matchUpd.error.message}`);
          }
          if (athUpd.error) {
            showToast(`Erro ao atualizar gols no Supabase: ${athUpd.error.message}`);
          }
        }

        setPartidas((prev) =>
          prev.map((p) =>
            p.id === partidaId
              ? {
                  ...p,
                  gols_casa: nextHomeGoals,
                  gols_fora: nextAwayGoals,
                  status: p.status === 'agendado' ? 'ao_vivo' : p.status,
                }
              : p
          )
        );

        setAtletas((prev) =>
          prev.map((a) => (a.id === atletaId ? { ...a, gols: a.gols + 1 } : a))
        );

        if (assistAtletaId && assistAtletaId !== atletaId) {
          const assistPlayer = atletas.find((a) => a.id === assistAtletaId);
          if (assistPlayer) {
            // NOTE: eventos_partida CHECK constraint only permits gol, cartao_amarelo, cartao_vermelho.
            // Update atletas.assistencias directly in Supabase and keep timeline hint in session state.
            if (isUuid(assistAtletaId)) {
              const { error: assErr } = await supabase
                .from('atletas')
                .update({ assistencias: assistPlayer.assistencias + 1 })
                .eq('id', assistAtletaId);
              if (assErr) {
                showToast(`Erro ao salvar assistência no Supabase: ${assErr.message}`);
              }
            }
            newEvents.push({
              id: `local-ev-ass-${Date.now()}`,
              partida_id: partidaId,
              atleta_id: assistAtletaId,
              time_id: timeId,
              tipo: 'assistencia',
              minuto,
            });
            setAtletas((prev) =>
              prev.map((a) =>
                a.id === assistAtletaId
                  ? { ...a, assistencias: a.assistencias + 1 }
                  : a
              )
            );
          }
        }

        showToast(`Gol registrado para ${atleta.nome} (${minuto}') no Supabase!`);
      } else if (tipo === 'cartao_amarelo') {
        const nextYellows = atleta.cartoes_amarelos + 1;
        const autoSuspended = atleta.suspenso || nextYellows >= 3;

        if (canPersist) {
          const { error: cardErr } = await supabase
            .from('atletas')
            .update({
              cartoes_amarelos: nextYellows,
              suspenso: autoSuspended,
            })
            .eq('id', atletaId);
          if (cardErr) {
            showToast(`Erro ao atualizar cartão no Supabase: ${cardErr.message}`);
          }
        }

        setAtletas((prev) =>
          prev.map((a) =>
            a.id === atletaId
              ? { ...a, cartoes_amarelos: nextYellows, suspenso: autoSuspended }
              : a
          )
        );

        showToast(
          nextYellows >= 3
            ? `3º Amarelo para ${atleta.nome} — atleta marcado como SUSPENSO!`
            : `Cartão amarelo registrado para ${atleta.nome} (${minuto}').`
        );
      } else if (tipo === 'cartao_vermelho') {
        const nextReds = atleta.cartoes_vermelhos + 1;

        if (canPersist) {
          const { error: redErr } = await supabase
            .from('atletas')
            .update({
              cartoes_vermelhos: nextReds,
              suspenso: true,
            })
            .eq('id', atletaId);
          if (redErr) {
            showToast(`Erro ao atualizar cartão no Supabase: ${redErr.message}`);
          }
        }

        setAtletas((prev) =>
          prev.map((a) =>
            a.id === atletaId
              ? { ...a, cartoes_vermelhos: nextReds, suspenso: true }
              : a
          )
        );

        showToast(
          `Cartão vermelho para ${atleta.nome} — marcado como SUSPENSO!`
        );
      }

      setEventos((prev) =>
        [...prev, ...newEvents].sort((a, b) => a.minuto - b.minuto)
      );
    },
    [
      atletas,
      currentUser?.perfilId,
      ligaMeta.matchExtraById,
      partidas,
      role,
      showToast,
      updateLigaMeta,
    ]
  );

  const finishMatch = useCallback(
    async (partidaId: string) => {
      if (
        !canUserEditMatchSumula(
          role,
          currentUser?.perfilId,
          partidaId,
          ligaMeta.matchExtraById
        )
      ) {
        showToast(
          'Modo somente leitura: você só pode finalizar as súmulas em que foi relacionado.'
        );
        return;
      }
      const match = partidas.find((p) => p.id === partidaId);
      const home = times.find((t) => t.id === match?.time_casa_id);
      const away = times.find((t) => t.id === match?.time_fora_id);
      if (!match || !home || !away || match.status === 'encerrado') return;

      const homeWin = match.gols_casa > match.gols_fora;
      const awayWin = match.gols_fora > match.gols_casa;
      const draw = match.gols_casa === match.gols_fora;

      const homeUpdate = {
        jogos: home.jogos + 1,
        vitorias: home.vitorias + (homeWin ? 1 : 0),
        empates: home.empates + (draw ? 1 : 0),
        derrotas: home.derrotas + (awayWin ? 1 : 0),
        pontos: home.pontos + (homeWin ? 3 : draw ? 1 : 0),
        gols_pro: home.gols_pro + match.gols_casa,
        gols_contra: home.gols_contra + match.gols_fora,
      };

      const awayUpdate = {
        jogos: away.jogos + 1,
        vitorias: away.vitorias + (awayWin ? 1 : 0),
        empates: away.empates + (draw ? 1 : 0),
        derrotas: away.derrotas + (homeWin ? 1 : 0),
        pontos: away.pontos + (awayWin ? 3 : draw ? 1 : 0),
        gols_pro: away.gols_pro + match.gols_fora,
        gols_contra: away.gols_contra + match.gols_casa,
      };

      if (isUuid(partidaId) && isUuid(home.id) && isUuid(away.id)) {
        const [matchRes, homeRes, awayRes] = await Promise.all([
          supabase.from('partidas').update({ status: 'encerrado' }).eq('id', partidaId),
          supabase.from('times').update(homeUpdate).eq('id', home.id),
          supabase.from('times').update(awayUpdate).eq('id', away.id),
        ]);
        const anyErr = matchRes.error || homeRes.error || awayRes.error;
        if (anyErr) {
          if (isRlsError(anyErr.message)) setRlsBlockedWrite(true);
          showToast(`Erro ao encerrar partida no Supabase: ${anyErr.message}`);
          return;
        }
      }

      setPartidas((prev) =>
        prev.map((p) => (p.id === partidaId ? { ...p, status: 'encerrado' } : p))
      );
      setTimes((prev) =>
        prev.map((t) => {
          if (t.id === home.id) return { ...t, ...homeUpdate };
          if (t.id === away.id) return { ...t, ...awayUpdate };
          return t;
        })
      );

      showToast(
        `Partida encerrada! Classificação de ${home.sigla} e ${away.sigla} atualizada no Supabase.`
      );
    },
    [currentUser?.perfilId, ligaMeta.matchExtraById, partidas, role, showToast, times]
  );

  // Perfil Actions
  const updateAthletePhoto = useCallback(
    async (atletaId: string, file: File) => {
      const uploaded = await uploadCompressedMedia(file, 'avatares');
      const fotoUrl = uploaded.publicUrl;
      const kbInfo = ` (${Math.round(uploaded.compressedBytes / 1024)} KB)`;

      if (isUuid(atletaId)) {
        const { error } = await supabase
          .from('atletas')
          .update({ foto_url: fotoUrl })
          .eq('id', atletaId);
        if (error) {
          if (isRlsError(error.message)) setRlsBlockedWrite(true);
          throw new Error(`Erro ao atualizar foto no Supabase: ${error.message}`);
        }
      }

      setAtletas((prev) =>
        prev.map((a) => (a.id === atletaId ? { ...a, foto_url: fotoUrl } : a))
      );
      showToast(`Foto do atleta salva no Supabase${kbInfo}!`);
    },
    [showToast]
  );

  const updateFavoriteTeam = useCallback(
    async (timeId: string) => {
      const fanProfile = activeTorcedor;
      if (!fanProfile) return;

      const validTeamId = isUuid(timeId) ? timeId : null;
      if (isUuid(fanProfile.id)) {
        const { error } = await supabase
          .from('perfis')
          .update({ time_favorito_id: validTeamId })
          .eq('id', fanProfile.id);
        if (error) {
          if (isRlsError(error.message)) setRlsBlockedWrite(true);
          showToast(`Erro ao atualizar time no Supabase: ${error.message}`);
          return;
        }
      }

      setPerfis((prev) =>
        prev.map((p) =>
          p.id === fanProfile.id ? { ...p, time_favorito_id: validTeamId } : p
        )
      );
      showToast(`Time do coração de ${fanProfile.nome} atualizado no Supabase!`);
    },
    [activeTorcedor, showToast]
  );

  const createTorcedorProfile = useCallback(
    async ({
      nome,
      email,
      timeFavoritoId,
      avatarFile,
    }: {
      nome: string;
      email: string;
      timeFavoritoId: string | null;
      avatarFile?: File | null;
    }) => {
      const cleanNome = nome.trim();
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanNome || !cleanEmail) {
        throw new Error('Informe nome e e-mail para criar o perfil.');
      }

      let avatarUrl: string | null = null;
      let kbNote = '';
      if (avatarFile) {
        const uploaded = await uploadCompressedMedia(avatarFile, 'avatares');
        avatarUrl = uploaded.publicUrl;
        kbNote = ` (${Math.round(uploaded.compressedBytes / 1024)} KB)`;
      }

      const { data, error } = await supabase
        .from('perfis')
        .insert({
          nome: cleanNome,
          email: cleanEmail,
          tipo: 'torcedor',
          avatar_url: avatarUrl,
          time_favorito_id: isUuid(timeFavoritoId) ? timeFavoritoId : null,
        })
        .select()
        .single();

      if (error || !data) {
        if (error && isRlsError(error.message)) {
          setRlsBlockedWrite(true);
        }
        throw new Error(
          `Erro ao salvar perfil no Supabase: ${error?.message ?? 'resposta vazia'}`
        );
      }

      const created = data as Perfil;
      setUsingSampleFallback(false);
      setPerfis((prev) => [created, ...prev]);
      setActiveTorcedorId(created.id);
      setRole('torcedor');
      showToast(`Perfil de torcedor "${created.nome}" criado no Supabase${kbNote}!`);
    },
    [showToast]
  );

  const registerUser = useCallback(
    async ({
      nome,
      email,
      password,
      favoriteTeamIds,
      favoriteAthleteIds = [],
      avatarFile,
      accountCategory = 'torcedor',
      businessInfo,
    }: {
      nome: string;
      email: string;
      password: string;
      favoriteTeamIds: string[];
      favoriteAthleteIds?: string[];
      avatarFile?: File | null;
      accountCategory?: 'torcedor' | 'empresa';
      businessInfo?: BusinessProfileExtra;
    }) => {
      const cleanNome =
        accountCategory === 'empresa' && businessInfo?.nomeFantasia?.trim()
          ? businessInfo.nomeFantasia.trim()
          : nome.trim();
      const cleanEmail = email.trim().toLowerCase();
      if (cleanNome.length < 2) {
        throw new Error(
          accountCategory === 'empresa'
            ? 'Informe o nome da sua empresa ou loja esportiva (mínimo 2 caracteres).'
            : 'Informe seu nome ou apelido (mínimo 2 caracteres).'
        );
      }
      if (!cleanEmail.includes('@')) {
        throw new Error('Informe um endereço de e-mail válido.');
      }
      if (password.length < 6) {
        throw new Error('A senha precisa ter pelo menos 6 caracteres.');
      }
      if (accountCategory === 'torcedor' && favoriteTeamIds.length === 0) {
        throw new Error('Escolha o time que você torce (1 clube).');
      }

      const singleTeamIds = favoriteTeamIds.slice(0, 1);

      let avatarUrl: string | null = null;
      if (avatarFile) {
        const uploaded = await uploadCompressedMedia(avatarFile, 'avatares');
        avatarUrl = uploaded.publicUrl;
      }

      // Attempt real Supabase Auth registration (best effort; works alongside perfis table)
      let supaUserId: string | null = null;
      try {
        const { data: authData } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: {
              nome: cleanNome,
              favorite_team_ids: singleTeamIds,
              account_category: accountCategory,
            },
          },
        });
        if (authData?.user?.id) {
          supaUserId = authData.user.id;
        }
      } catch {
        // Continue with perfis table persistence if Auth rate limit or signup setting triggers
      }

      const primaryTeamId = singleTeamIds.find((id) => isUuid(id)) ?? null;

      const { data, error } = await supabase
        .from('perfis')
        .insert({
          nome: cleanNome,
          email: cleanEmail,
          tipo: 'torcedor',
          avatar_url: avatarUrl,
          time_favorito_id: primaryTeamId,
        })
        .select()
        .single();

      if (error || !data) {
        if (error && isRlsError(error.message)) {
          setRlsBlockedWrite(true);
        }
        throw new Error(
          `Erro ao salvar cadastro no Supabase: ${error?.message ?? 'resposta vazia'}`
        );
      }

      const createdPerfil = data as Perfil;
      setUsingSampleFallback(false);

      const authUser: AuthUser = {
        id: supaUserId ?? createdPerfil.id,
        perfilId: createdPerfil.id,
        nome: createdPerfil.nome,
        email: createdPerfil.email,
        tipo: 'torcedor',
        avatar_url: createdPerfil.avatar_url,
        favoriteTeamIds: singleTeamIds,
        favoriteAthleteIds,
      };

      if (accountCategory === 'empresa' && businessInfo) {
        const cleanSite = businessInfo.siteUrl
          ? sanitizeExternalUrl(businessInfo.siteUrl) ?? ''
          : '';
        updateLigaMeta((prev) => ({
          ...prev,
          fanIdolsByUserId:
            favoriteAthleteIds.length > 0
              ? {
                  ...(prev.fanIdolsByUserId ?? {}),
                  [createdPerfil.id]: favoriteAthleteIds,
                }
              : prev.fanIdolsByUserId,
          businessExtraByPerfilId: {
            ...(prev.businessExtraByPerfilId ?? {}),
            [createdPerfil.id]: {
              nomeFantasia: cleanNome,
              segmento: businessInfo.segmento?.trim() || 'Materiais Esportivos',
              cidade: businessInfo.cidade?.trim() || 'Ubatuba',
              whatsapp: businessInfo.whatsapp?.trim() || '',
              instagram: businessInfo.instagram?.trim() || '',
              siteUrl: cleanSite,
              promocaoDestaque: businessInfo.promocaoDestaque?.trim() || '',
              verificado: false,
              criadoEm: new Date().toISOString(),
            },
          },
        }));
      } else if (favoriteAthleteIds.length > 0) {
        updateLigaMeta((prev) => ({
          ...prev,
          fanIdolsByUserId: {
            ...(prev.fanIdolsByUserId ?? {}),
            [createdPerfil.id]: favoriteAthleteIds,
          },
        }));
      }

      const salt = generateSalt();
      const passwordHash = await hashPasswordInMemory(password, salt);
      inMemoryAccountsRef.current[cleanEmail] = {
        email: cleanEmail,
        salt,
        passwordHash,
        user: authUser,
      };
      saveLocalAccounts(inMemoryAccountsRef.current);

      setPerfis((prev) => [
        createdPerfil,
        ...prev.filter((p) => p.id !== createdPerfil.id),
      ]);
      setActiveTorcedorId(createdPerfil.id);
      persistUserSession(authUser, 'torcedor');
      setAuthModalOpen(false);
      setAuthPromptReason(null);
      showToast(
        accountCategory === 'empresa'
          ? `Perfil comercial "${authUser.nome}" criado! Publique ofertas e apareça no Feed da Liga.`
          : `Bem-vindo(a), ${authUser.nome}! Você já está logado neste dispositivo.`
      );
    },
    [persistUserSession, showToast, updateLigaMeta]
  );

  const loginWithCredentials = useCallback(
    async ({ email, password }: { email: string; password: string }) => {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !password) {
        throw new Error('Preencha e-mail e senha para entrar.');
      }

      // 1. Administrador Geral (verificado no servidor via scrypt + Bearer token em memória)
      try {
        const srvRes = await fetch('/api/system-admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ email: cleanEmail, password }),
        });
        if (srvRes.ok) {
          const payload = (await srvRes.json()) as {
            user: { id: string; nome: string; email: string; tipo: 'admin_sistema' };
            token: string;
          };
          adminBearerTokenRef.current = payload.token;
          setServerAdminStatus({
            configured: true,
            nome: payload.user.nome,
            emailMasked: maskEmailAddress(payload.user.email),
          });
          const sysUser: AuthUser = {
            id: payload.user.id,
            perfilId: payload.user.id,
            nome: payload.user.nome,
            email: payload.user.email,
            tipo: 'admin_sistema',
            avatar_url: null,
            favoriteTeamIds: [],
            favoriteAthleteIds: ligaMeta.fanIdolsByUserId?.[payload.user.id] ?? [],
          };
          persistUserSession(sysUser, 'admin_sistema');
          setActiveTab('admin');
          setAuthModalOpen(false);
          setAuthPromptReason(null);
          showToast(
            `Bem-vindo(a), ${payload.user.nome}! Painéis de Rede Social e Liga liberados.`
          );
          return;
        }
      } catch {
        // Fall through to local/Supabase auth if backend is unreachable
      }

      const sysAdmin = ligaMeta.systemAdmin;
      if (sysAdmin && sysAdmin.email.toLowerCase() === cleanEmail) {
        const candidateHash = await hashPasswordInMemory(password, sysAdmin.passwordSalt);
        if (candidateHash !== sysAdmin.passwordHash) {
          throw new Error('Senha do Administrador Geral incorreta.');
        }
        const sysUser: AuthUser = {
          id: sysAdmin.id,
          perfilId: sysAdmin.id,
          nome: sysAdmin.nome,
          email: sysAdmin.email,
          tipo: 'admin_sistema',
          avatar_url: null,
          favoriteTeamIds: [],
          favoriteAthleteIds: ligaMeta.fanIdolsByUserId?.[sysAdmin.id] ?? [],
        };
        persistUserSession(sysUser, 'admin_sistema');
        setActiveTab('admin');
        setAuthModalOpen(false);
        setAuthPromptReason(null);
        showToast(
          `Bem-vindo(a), ${sysAdmin.nome}! Painéis de Rede Social e Liga liberados.`
        );
        return;
      }

      // 2. Administrador da Liga (criado pelo Administrador Geral)
      const matchedLeagueAdmin = (ligaMeta.leagueAdmins ?? []).find(
        (adm) => adm.email.toLowerCase() === cleanEmail
      );
      if (matchedLeagueAdmin) {
        if (!matchedLeagueAdmin.ativo) {
          throw new Error('Este Administrador da Liga está pausado pelo Administrador Geral.');
        }
        if (matchedLeagueAdmin.pinHash && matchedLeagueAdmin.pinSalt) {
          const candidatePin = await hashPasswordInMemory(
            password.trim(),
            matchedLeagueAdmin.pinSalt
          );
          if (candidatePin !== matchedLeagueAdmin.pinHash) {
            throw new Error('Senha/PIN do Administrador da Liga incorreto.');
          }
        }
        updateLigaMeta((prev) => ({
          ...prev,
          activeLeagueAdminId: matchedLeagueAdmin.id,
        }));
        const leagueAdmUser: AuthUser = {
          id: matchedLeagueAdmin.id,
          perfilId: matchedLeagueAdmin.id,
          nome: matchedLeagueAdmin.nome,
          email: matchedLeagueAdmin.email,
          tipo: 'admin_liga',
          avatar_url: null,
          favoriteTeamIds: [],
          favoriteAthleteIds: [],
        };
        persistUserSession(leagueAdmUser, 'admin_liga');
        setActiveTab('admin');
        setAuthModalOpen(false);
        setAuthPromptReason(null);
        showToast(`Entrou como Administrador da Liga: ${matchedLeagueAdmin.nome}`);
        return;
      }

      // 3. Mesário / Árbitro com acesso configurado
      const matchedOfficial = perfis.find((p) => {
        if (p.tipo !== 'arbitro') return false;
        const extra = ligaMeta.officialExtraByPerfilId[p.id];
        return (
          p.email.toLowerCase() === cleanEmail ||
          extra?.loginEmail?.toLowerCase() === cleanEmail
        );
      });
      if (matchedOfficial) {
        const extra = ligaMeta.officialExtraByPerfilId[matchedOfficial.id];
        if (extra?.pinHash && extra.pinSalt) {
          const candidatePin = await hashPasswordInMemory(password.trim(), extra.pinSalt);
          if (candidatePin !== extra.pinHash) {
            throw new Error('Senha/PIN de Mesário/Árbitro incorreto.');
          }
          const officialUser: AuthUser = {
            id: matchedOfficial.id,
            perfilId: matchedOfficial.id,
            nome: matchedOfficial.nome,
            email: extra.loginEmail || matchedOfficial.email,
            tipo: 'mesario',
            avatar_url: matchedOfficial.avatar_url,
            favoriteTeamIds: [],
            favoriteAthleteIds: [],
          };
          persistUserSession(officialUser, 'mesario');
          const assignedMatches = getAssignedMatchesForOfficial(
            matchedOfficial.id,
            partidas,
            ligaMeta.matchExtraById
          );
          if (assignedMatches[0]) {
            setSumulaPartidaId(assignedMatches[0].id);
          }
          setActiveTab('sumula');
          setAuthModalOpen(false);
          setAuthPromptReason(null);
          showToast(
            assignedMatches.length > 0
              ? `Entrou como Mesário: ${matchedOfficial.nome} (${assignedMatches.length} súmula(s) relacionada(s))`
              : `Entrou como Mesário: ${matchedOfficial.nome} (modo visualização até ser escalado)`
          );
          return;
        }
      }

      // 4. Usuário comum da Rede Social (conta salva nesta máquina ou Supabase Auth)
      const memAccount = inMemoryAccountsRef.current[cleanEmail];
      if (memAccount) {
        const candidateHash = await hashPasswordInMemory(password, memAccount.salt);
        if (candidateHash === memAccount.passwordHash) {
          persistUserSession(memAccount.user, 'torcedor');
          setActiveTorcedorId(memAccount.user.perfilId);
          setAuthModalOpen(false);
          setAuthPromptReason(null);
          showToast(`Login efetuado! Olá, ${memAccount.user.nome}.`);
          return;
        }
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error || !data?.user) {
        if (error?.message.toLowerCase().includes('email not confirmed')) {
          throw new Error(
            'Seu e-mail ainda aguarda confirmação no Supabase. Confirme no link recebido ou entre com um perfil da liga.'
          );
        }
        throw new Error(
          'E-mail ou senha inválidos. Verifique seus dados ou clique em "Esqueci minha senha".'
        );
      }

      const matchedPerfil = perfis.find(
        (p) => p.email.toLowerCase() === cleanEmail
      );
      const userNome =
        matchedPerfil?.nome ??
        (typeof data.user.user_metadata?.nome === 'string'
          ? data.user.user_metadata.nome
          : cleanEmail.split('@')[0]);
      const metaTeams = Array.isArray(data.user.user_metadata?.favorite_team_ids)
        ? (data.user.user_metadata.favorite_team_ids as string[]).slice(0, 1)
        : matchedPerfil?.time_favorito_id
        ? [matchedPerfil.time_favorito_id]
        : [];

      const perfilKey = matchedPerfil?.id ?? data.user.id;
      const authUser: AuthUser = {
        id: data.user.id,
        perfilId: perfilKey,
        nome: userNome,
        email: cleanEmail,
        tipo: 'torcedor',
        avatar_url: matchedPerfil?.avatar_url ?? null,
        favoriteTeamIds: metaTeams,
        favoriteAthleteIds: ligaMeta.fanIdolsByUserId?.[perfilKey] ?? [],
      };

      persistUserSession(authUser, 'torcedor');
      if (matchedPerfil) setActiveTorcedorId(matchedPerfil.id);
      setAuthModalOpen(false);
      setAuthPromptReason(null);
      showToast(`Bem-vindo(a) de volta, ${authUser.nome}!`);
    },
    [
      ligaMeta.fanIdolsByUserId,
      ligaMeta.leagueAdmins,
      ligaMeta.matchExtraById,
      ligaMeta.officialExtraByPerfilId,
      ligaMeta.systemAdmin,
      partidas,
      perfis,
      persistUserSession,
      showToast,
      updateLigaMeta,
    ]
  );

  const loginWithDemoFan = useCallback(
    (perfilId: string) => {
      const target = perfis.find((p) => p.id === perfilId);
      if (!target) return;
      const authUser: AuthUser = {
        id: target.id,
        perfilId: target.id,
        nome: target.nome,
        email: target.email,
        tipo: 'torcedor',
        avatar_url: target.avatar_url,
        favoriteTeamIds: target.time_favorito_id ? [target.time_favorito_id] : [],
        favoriteAthleteIds: ligaMeta.fanIdolsByUserId?.[target.id] ?? [],
      };
      persistUserSession(authUser, 'torcedor');
      setActiveTorcedorId(target.id);
      setAuthModalOpen(false);
      setAuthPromptReason(null);
      showToast(`Conectado como ${target.nome}!`);
    },
    [ligaMeta.fanIdolsByUserId, perfis, persistUserSession, showToast]
  );

  const logoutUser = useCallback(async () => {
    adminBearerTokenRef.current = null;
    try {
      await fetch('/api/system-admin/logout', {
        method: 'POST',
        credentials: 'include',
      });
    } catch {
      // Ignore network errors during logout
    }
    try {
      await supabase.auth.signOut();
    } catch {
      // Ignore network errors during local signout
    }
    saveActiveTab(null);
    persistUserSession(null, 'torcedor');
    setActiveTabState((prev) => (prev === 'admin' ? 'feed' : prev));
    setPendingPostComposer(false);
    showToast('Você saiu da sua conta. Use Entrar ou Cadastrar quando quiser.');
  }, [persistUserSession, showToast]);

  const requestPasswordRecovery = useCallback(
    async (email: string) => {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes('@')) {
        throw new Error('Informe o e-mail cadastrado para resgatar a senha.');
      }

      const sysAdmin = ligaMeta.systemAdmin;
      const matchedLeagueAdmin = (ligaMeta.leagueAdmins ?? []).find(
        (adm) => adm.email.toLowerCase() === cleanEmail
      );
      const matchedOfficial = perfis.find((p) => {
        if (p.tipo !== 'arbitro') return false;
        const extra = ligaMeta.officialExtraByPerfilId[p.id];
        return (
          p.email.toLowerCase() === cleanEmail ||
          extra?.loginEmail?.toLowerCase() === cleanEmail
        );
      });
      const memAccount = inMemoryAccountsRef.current[cleanEmail];
      const matchedPerfil = perfis.find(
        (p) => p.email.toLowerCase() === cleanEmail
      );

      let accountLabel = '';
      if (sysAdmin && sysAdmin.email.toLowerCase() === cleanEmail) {
        accountLabel = `Administrador Geral (${sysAdmin.nome})`;
      } else if (matchedLeagueAdmin) {
        accountLabel = `Administrador da Liga (${matchedLeagueAdmin.nome})`;
      } else if (matchedOfficial) {
        accountLabel = `Mesário / Árbitro (${matchedOfficial.nome})`;
      } else if (memAccount) {
        accountLabel = `Torcedor (${memAccount.user.nome})`;
      } else if (matchedPerfil) {
        accountLabel = `Conta (${matchedPerfil.nome})`;
      } else {
        throw new Error('Nenhuma conta encontrada com este e-mail.');
      }

      try {
        await supabase.auth.resetPasswordForEmail(cleanEmail);
      } catch {
        // Fallback to local verification code when SMTP/Supabase email isn't configured
      }

      const code = generateSixDigitRecoveryCode();
      pendingRecoveryRef.current = {
        email: cleanEmail,
        code,
        expiresAt: Date.now() + 15 * 60 * 1000,
      };

      showToast(`Código de resgate gerado para ${maskEmailAddress(cleanEmail)}.`);
      return {
        maskedEmail: maskEmailAddress(cleanEmail),
        recoveryCodePreview: code,
        accountLabel,
      };
    },
    [
      ligaMeta.leagueAdmins,
      ligaMeta.officialExtraByPerfilId,
      ligaMeta.systemAdmin,
      perfis,
      showToast,
    ]
  );

  const confirmPasswordRecovery = useCallback(
    async ({
      email,
      code,
      newPassword,
    }: {
      email: string;
      code: string;
      newPassword: string;
    }) => {
      const cleanEmail = email.trim().toLowerCase();
      const cleanCode = code.trim();
      if (newPassword.length < 6) {
        throw new Error('A nova senha deve ter pelo menos 6 caracteres.');
      }

      const pending = pendingRecoveryRef.current;
      if (
        !pending ||
        pending.email !== cleanEmail ||
        pending.code !== cleanCode ||
        Date.now() > pending.expiresAt
      ) {
        throw new Error(
          'Código de recuperação inválido ou expirado. Solicite um novo código.'
        );
      }

      const nextSalt = generateSalt();
      const nextHash = await hashPasswordInMemory(newPassword, nextSalt);

      if (
        ligaMeta.systemAdmin &&
        ligaMeta.systemAdmin.email.toLowerCase() === cleanEmail
      ) {
        updateLigaMeta((prev) => ({
          ...prev,
          systemAdmin: prev.systemAdmin
            ? {
                ...prev.systemAdmin,
                passwordHash: nextHash,
                passwordSalt: nextSalt,
              }
            : null,
        }));
      } else {
        const matchedLeagueAdmin = (ligaMeta.leagueAdmins ?? []).find(
          (adm) => adm.email.toLowerCase() === cleanEmail
        );
        if (matchedLeagueAdmin) {
          updateLigaMeta((prev) => ({
            ...prev,
            leagueAdmins: (prev.leagueAdmins ?? []).map((adm) =>
              adm.id === matchedLeagueAdmin.id
                ? { ...adm, pinHash: nextHash, pinSalt: nextSalt }
                : adm
            ),
          }));
        } else {
          const matchedOfficial = perfis.find((p) => {
            if (p.tipo !== 'arbitro') return false;
            const extra = ligaMeta.officialExtraByPerfilId[p.id];
            return (
              p.email.toLowerCase() === cleanEmail ||
              extra?.loginEmail?.toLowerCase() === cleanEmail
            );
          });
          if (matchedOfficial) {
            updateLigaMeta((prev) => ({
              ...prev,
              officialExtraByPerfilId: {
                ...prev.officialExtraByPerfilId,
                [matchedOfficial.id]: {
                  ...prev.officialExtraByPerfilId[matchedOfficial.id],
                  pinHash: nextHash,
                  pinSalt: nextSalt,
                },
              },
            }));
          } else if (inMemoryAccountsRef.current[cleanEmail]) {
            inMemoryAccountsRef.current[cleanEmail] = {
              ...inMemoryAccountsRef.current[cleanEmail],
              salt: nextSalt,
              passwordHash: nextHash,
            };
            saveLocalAccounts(inMemoryAccountsRef.current);
          } else {
            const matchedPerfil = perfis.find(
              (p) => p.email.toLowerCase() === cleanEmail
            );
            if (matchedPerfil) {
              inMemoryAccountsRef.current[cleanEmail] = {
                email: cleanEmail,
                salt: nextSalt,
                passwordHash: nextHash,
                user: {
                  id: matchedPerfil.id,
                  perfilId: matchedPerfil.id,
                  nome: matchedPerfil.nome,
                  email: matchedPerfil.email,
                  tipo: 'torcedor',
                  avatar_url: matchedPerfil.avatar_url,
                  favoriteTeamIds: matchedPerfil.time_favorito_id
                    ? [matchedPerfil.time_favorito_id]
                    : [],
                  favoriteAthleteIds:
                    ligaMeta.fanIdolsByUserId?.[matchedPerfil.id] ?? [],
                },
              };
              saveLocalAccounts(inMemoryAccountsRef.current);
            }
          }
        }
      }

      pendingRecoveryRef.current = null;
      showToast('Senha redefinida com sucesso! Já pode entrar com a nova senha.');
    },
    [
      ligaMeta.fanIdolsByUserId,
      ligaMeta.leagueAdmins,
      ligaMeta.officialExtraByPerfilId,
      ligaMeta.systemAdmin,
      perfis,
      showToast,
      updateLigaMeta,
    ]
  );

  const toggleCurrentUserTeam = useCallback(
    async (timeId: string) => {
      if (!currentUser) return;
      const exists = currentUser.favoriteTeamIds.includes(timeId);
      // Usuário escolhe apenas 1 time do coração
      const nextIds = exists ? [] : [timeId];

      const primaryTeamId = nextIds.find((id) => isUuid(id)) ?? null;

      if (isUuid(currentUser.perfilId)) {
        const { error } = await supabase
          .from('perfis')
          .update({ time_favorito_id: primaryTeamId })
          .eq('id', currentUser.perfilId);
        if (error) {
          if (isRlsError(error.message)) setRlsBlockedWrite(true);
          showToast(`Erro ao atualizar time no Supabase: ${error.message}`);
          return;
        }
      }

      try {
        await supabase.auth.updateUser({
          data: { favorite_team_ids: nextIds },
        });
      } catch {
        // Auth session may not be active when using email confirmation or demo profile
      }

      const updatedUser: AuthUser = {
        ...currentUser,
        favoriteTeamIds: nextIds,
      };
      persistUserSession(updatedUser, role);

      if (inMemoryAccountsRef.current[currentUser.email]) {
        inMemoryAccountsRef.current[currentUser.email].user = updatedUser;
        saveLocalAccounts(inMemoryAccountsRef.current);
      }

      setPerfis((prev) =>
        prev.map((p) =>
          p.id === currentUser.perfilId ? { ...p, time_favorito_id: primaryTeamId } : p
        )
      );

      const teamName = times.find((t) => t.id === timeId)?.nome ?? 'Time';
      showToast(
        exists
          ? `${teamName} removido dos seus times.`
          : `Agora você torce pelo ${teamName}!`
      );
    },
    [currentUser, persistUserSession, role, showToast, times]
  );

  const updateCurrentUserAvatar = useCallback(
    async (file: File) => {
      if (!currentUser) return;
      const uploaded = await uploadCompressedMedia(file, 'avatares');
      const avatarUrl = uploaded.publicUrl;
      const kbNote = ` (${Math.round(uploaded.compressedBytes / 1024)} KB)`;

      if (isUuid(currentUser.perfilId)) {
        const { error } = await supabase
          .from('perfis')
          .update({ avatar_url: avatarUrl })
          .eq('id', currentUser.perfilId);
        if (error) {
          if (isRlsError(error.message)) setRlsBlockedWrite(true);
          throw new Error(`Erro ao salvar foto no Supabase: ${error.message}`);
        }
      }

      const updatedUser: AuthUser = { ...currentUser, avatar_url: avatarUrl };
      persistUserSession(updatedUser, role);

      if (inMemoryAccountsRef.current[currentUser.email]) {
        inMemoryAccountsRef.current[currentUser.email].user = updatedUser;
        saveLocalAccounts(inMemoryAccountsRef.current);
      }

      setPerfis((prev) =>
        prev.map((p) =>
          p.id === currentUser.perfilId ? { ...p, avatar_url: avatarUrl } : p
        )
      );

      showToast(`Foto de perfil salva no Supabase${kbNote}!`);
    },
    [currentUser, persistUserSession, role, showToast]
  );

  // Admin Actions
  const createChampionship = useCallback(
    async ({
      nome,
      temporada,
      formato,
    }: {
      nome: string;
      temporada: string;
      formato: string;
    }) => {
      const { data, error } = await supabase
        .from('campeonatos')
        .insert({
          nome: nome.trim(),
          temporada: temporada.trim() || '2026',
          formato,
          status: 'em_andamento',
        })
        .select()
        .single();

      if (error || !data) {
        if (error && isRlsError(error.message)) setRlsBlockedWrite(true);
        throw new Error(
          `Erro ao criar campeonato no Supabase: ${error?.message ?? 'resposta vazia'}`
        );
      }

      const created = data as Campeonato;
      setUsingSampleFallback(false);
      setCampeonatos((prev) => [created, ...prev]);
      setSelectedCampeonatoId(created.id);
      showToast(`Campeonato "${created.nome}" criado no Supabase!`);
    },
    [showToast]
  );

  const createTeam = useCallback(
    async ({
      campeonatoId,
      nome,
      sigla,
      whatsapp,
      escudoFile,
    }: {
      campeonatoId: string;
      nome: string;
      sigla: string;
      whatsapp?: string;
      escudoFile?: File | null;
    }) => {
      let escudoUrl: string | null = null;
      if (escudoFile) {
        const uploaded = await uploadCompressedMedia(escudoFile, 'escudos');
        escudoUrl = uploaded.publicUrl;
      }

      const { data, error } = await supabase
        .from('times')
        .insert({
          campeonato_id: isUuid(campeonatoId) ? campeonatoId : null,
          nome: nome.trim(),
          sigla: sigla.trim().toUpperCase().slice(0, 4),
          escudo_url: escudoUrl,
          aprovado: false,
          taxa_paga: false,
          pontos: 0,
          jogos: 0,
          vitorias: 0,
          empates: 0,
          derrotas: 0,
          gols_pro: 0,
          gols_contra: 0,
        })
        .select()
        .single();

      if (error || !data) {
        if (error && isRlsError(error.message)) setRlsBlockedWrite(true);
        throw new Error(
          `Erro ao cadastrar time no Supabase: ${error?.message ?? 'resposta vazia'}`
        );
      }

      const created = data as Time;
      if (whatsapp?.trim()) {
        updateLigaMeta((prev) => ({
          ...prev,
          clubExtraById: {
            ...prev.clubExtraById,
            [created.id]: { whatsapp: whatsapp.trim() },
          },
        }));
      }

      setUsingSampleFallback(false);
      setTimes((prev) => [...prev, created]);
      showToast(`Time "${created.nome}" cadastrado no Supabase!`);
    },
    [showToast, updateLigaMeta]
  );

  const updateTeamDetails = useCallback(
    async ({
      timeId,
      nome,
      sigla,
      whatsapp,
      escudoFile,
    }: {
      timeId: string;
      nome: string;
      sigla: string;
      whatsapp?: string;
      escudoFile?: File | null;
    }) => {
      const target = times.find((t) => t.id === timeId);
      if (!target) return;

      let escudoUrl = target.escudo_url;
      if (escudoFile) {
        const uploaded = await uploadCompressedMedia(escudoFile, 'escudos');
        escudoUrl = uploaded.publicUrl;
      }

      const cleanNome = nome.trim();
      const cleanSigla = sigla.trim().toUpperCase().slice(0, 4);

      if (isUuid(timeId)) {
        const { error } = await supabase
          .from('times')
          .update({
            nome: cleanNome,
            sigla: cleanSigla,
            escudo_url: escudoUrl,
          })
          .eq('id', timeId);
        if (error) {
          if (isRlsError(error.message)) setRlsBlockedWrite(true);
          throw new Error(`Erro ao atualizar clube no Supabase: ${error.message}`);
        }
      }

      updateLigaMeta((prev) => ({
        ...prev,
        clubExtraById: {
          ...prev.clubExtraById,
          [timeId]: { whatsapp: whatsapp?.trim() ?? '' },
        },
      }));

      setTimes((prev) =>
        prev.map((t) =>
          t.id === timeId
            ? { ...t, nome: cleanNome, sigla: cleanSigla, escudo_url: escudoUrl }
            : t
        )
      );
      showToast(`Clube "${cleanNome}" atualizado no Supabase!`);
    },
    [showToast, times, updateLigaMeta]
  );

  const createAthlete = useCallback(
    async ({
      timeId,
      nome,
      numeroCamisa,
      posicao,
      apelido,
      cpf,
      dataNascimento,
      fotoFile,
    }: {
      timeId: string;
      nome: string;
      numeroCamisa: number;
      posicao: string;
      apelido?: string;
      cpf?: string;
      dataNascimento?: string;
      fotoFile?: File | null;
    }) => {
      let fotoUrl: string | null = null;
      if (fotoFile) {
        const uploaded = await uploadCompressedMedia(fotoFile, 'avatares');
        fotoUrl = uploaded.publicUrl;
      }

      const { data, error } = await supabase
        .from('atletas')
        .insert({
          perfil_id: null,
          time_id: isUuid(timeId) ? timeId : null,
          nome: nome.trim(),
          numero_camisa: numeroCamisa,
          posicao,
          foto_url: fotoUrl,
          gols: 0,
          assistencias: 0,
          cartoes_amarelos: 0,
          cartoes_vermelhos: 0,
          suspenso: false,
          craque_jogo: 0,
        })
        .select()
        .single();

      if (error || !data) {
        if (error && isRlsError(error.message)) setRlsBlockedWrite(true);
        throw new Error(
          `Erro ao cadastrar atleta no Supabase: ${error?.message ?? 'resposta vazia'}`
        );
      }

      const created = data as Atleta;
      if (apelido?.trim() || cpf?.trim() || dataNascimento?.trim()) {
        updateLigaMeta((prev) => ({
          ...prev,
          athleteExtraById: {
            ...prev.athleteExtraById,
            [created.id]: {
              apelido: apelido?.trim() || undefined,
              cpf: cpf?.trim() || undefined,
              dataNascimento: dataNascimento?.trim() || undefined,
            },
          },
        }));
      }

      setUsingSampleFallback(false);
      setAtletas((prev) => [...prev, created]);
      showToast(`Atleta "${created.nome}" inscrito no Supabase!`);
    },
    [showToast, updateLigaMeta]
  );

  const updateAthleteDetails = useCallback(
    async ({
      atletaId,
      nome,
      numeroCamisa,
      posicao,
      apelido,
      cpf,
      dataNascimento,
      fotoFile,
    }: {
      atletaId: string;
      nome: string;
      numeroCamisa: number;
      posicao: string;
      apelido?: string;
      cpf?: string;
      dataNascimento?: string;
      fotoFile?: File | null;
    }) => {
      const target = atletas.find((a) => a.id === atletaId);
      if (!target) return;

      let fotoUrl = target.foto_url;
      if (fotoFile) {
        const uploaded = await uploadCompressedMedia(fotoFile, 'avatares');
        fotoUrl = uploaded.publicUrl;
      }

      const cleanNome = nome.trim();
      if (isUuid(atletaId)) {
        const { error } = await supabase
          .from('atletas')
          .update({
            nome: cleanNome,
            numero_camisa: numeroCamisa,
            posicao,
            foto_url: fotoUrl,
          })
          .eq('id', atletaId);
        if (error) {
          if (isRlsError(error.message)) setRlsBlockedWrite(true);
          throw new Error(`Erro ao atualizar jogador no Supabase: ${error.message}`);
        }
      }

      updateLigaMeta((prev) => ({
        ...prev,
        athleteExtraById: {
          ...prev.athleteExtraById,
          [atletaId]: {
            apelido: apelido?.trim() || undefined,
            cpf: cpf?.trim() || undefined,
            dataNascimento: dataNascimento?.trim() || undefined,
          },
        },
      }));

      setAtletas((prev) =>
        prev.map((a) =>
          a.id === atletaId
            ? {
                ...a,
                nome: cleanNome,
                numero_camisa: numeroCamisa,
                posicao,
                foto_url: fotoUrl,
              }
            : a
        )
      );
      showToast(`Jogador "${cleanNome}" atualizado no Supabase!`);
    },
    [atletas, showToast, updateLigaMeta]
  );

  const deleteAthlete = useCallback(
    async (atletaId: string) => {
      const target = atletas.find((a) => a.id === atletaId);
      if (isUuid(atletaId)) {
        const { error } = await supabase.from('atletas').delete().eq('id', atletaId);
        if (error) {
          if (isRlsError(error.message)) setRlsBlockedWrite(true);
          throw new Error(`Erro ao excluir jogador no Supabase: ${error.message}`);
        }
      }
      setAtletas((prev) => prev.filter((a) => a.id !== atletaId));
      showToast(`Jogador "${target?.nome ?? 'Atleta'}" excluído.`);
    },
    [atletas, showToast]
  );

  const createMatch = useCallback(
    async ({
      campeonatoId,
      rodada,
      timeCasaId,
      timeForaId,
      localCampo,
    }: {
      campeonatoId: string;
      rodada: number;
      timeCasaId: string;
      timeForaId: string;
      localCampo: string;
    }) => {
      if (!isUuid(timeCasaId) || !isUuid(timeForaId)) {
        throw new Error('Selecione times válidos cadastrados no Supabase.');
      }

      const { data, error } = await supabase
        .from('partidas')
        .insert({
          campeonato_id: isUuid(campeonatoId) ? campeonatoId : null,
          rodada,
          time_casa_id: timeCasaId,
          time_fora_id: timeForaId,
          gols_casa: 0,
          gols_fora: 0,
          data_hora: new Date().toISOString(),
          local_campo: localCampo.trim() || 'Estádio Ciccillo Matarazzo',
          status: 'agendado',
        })
        .select()
        .single();

      if (error || !data) {
        if (error && isRlsError(error.message)) setRlsBlockedWrite(true);
        throw new Error(
          `Erro ao agendar partida no Supabase: ${error?.message ?? 'resposta vazia'}`
        );
      }

      setUsingSampleFallback(false);
      setPartidas((prev) => [...prev, data as Partida]);
      showToast('Partida agendada no Supabase!');
    },
    [showToast]
  );

  const updateMatchDetails = useCallback(
    async ({
      partidaId,
      localCampo,
      dataHora,
      refereeId,
      assistant1Id,
      assistant2Id,
      tableOfficialId,
      timeCasaId,
      timeForaId,
    }: {
      partidaId: string;
      localCampo: string;
      dataHora: string | null;
      refereeId?: string;
      assistant1Id?: string;
      assistant2Id?: string;
      tableOfficialId?: string;
      timeCasaId?: string;
      timeForaId?: string;
    }) => {
      if (!isLeagueAdminRole(role)) {
        throw new Error(
          'Apenas o Administrador da Liga pode alterar detalhes ou relacionar mesários da partida.'
        );
      }

      const target = partidas.find((p) => p.id === partidaId);
      if (!target) return;

      const nextCasa =
        timeCasaId && isUuid(timeCasaId) ? timeCasaId : target.time_casa_id;
      const nextFora =
        timeForaId && isUuid(timeForaId) ? timeForaId : target.time_fora_id;

      const patch = {
        local_campo: localCampo.trim() || 'A definir',
        data_hora: dataHora,
        time_casa_id: nextCasa,
        time_fora_id: nextFora,
      };

      if (isUuid(partidaId)) {
        const { error } = await supabase
          .from('partidas')
          .update(patch)
          .eq('id', partidaId);
        if (error) {
          if (isRlsError(error.message)) setRlsBlockedWrite(true);
          throw new Error(`Erro ao atualizar jogo no Supabase: ${error.message}`);
        }
      }

      updateLigaMeta((prev) => ({
        ...prev,
        matchExtraById: {
          ...prev.matchExtraById,
          [partidaId]: {
            ...prev.matchExtraById[partidaId],
            refereeId: refereeId || undefined,
            assistant1Id: assistant1Id || undefined,
            assistant2Id: assistant2Id || undefined,
            tableOfficialId: tableOfficialId || undefined,
          },
        },
      }));

      setPartidas((prev) =>
        prev.map((p) => (p.id === partidaId ? { ...p, ...patch } : p))
      );
      showToast('Detalhes do jogo atualizados!');
    },
    [partidas, role, showToast, updateLigaMeta]
  );

  const generateChampionshipSchedule = useCallback(
    async (campeonatoId: string, config: FixtureConfig) => {
      const champTeams = times.filter(
        (t) => t.campeonato_id === campeonatoId && isUuid(t.id)
      );
      if (champTeams.length < 2) {
        throw new Error(
          'Cadastre pelo menos 2 clubes válidos neste campeonato para gerar a tabela.'
        );
      }

      const orderedTeams = [...champTeams].sort((a, b) =>
        a.nome.localeCompare(b.nome)
      );

      const fixtures = generateChampionshipFixtures(
        orderedTeams.map((t) => t.id),
        config
      );
      if (fixtures.length === 0) {
        throw new Error('Não foi possível gerar confrontos com a configuração escolhida.');
      }

      // Remove existing scheduled matches in this championship before inserting the full schedule
      if (isUuid(campeonatoId)) {
        const { error: delErr } = await supabase
          .from('partidas')
          .delete()
          .eq('campeonato_id', campeonatoId);
        if (delErr) {
          if (isRlsError(delErr.message)) setRlsBlockedWrite(true);
          throw new Error(
            `Erro ao substituir jogos anteriores no Supabase: ${delErr.message}`
          );
        }
      }

      const startIso = config.startDate || getUpcomingSundayISO();
      const [sy, sm, sd] = startIso.split('-').map(Number);
      const baseDate =
        sy && sm && sd
          ? new Date(sy, sm - 1, sd, 9, 0, 0, 0)
          : (() => {
              const [fy, fm, fd] = getUpcomingSundayISO().split('-').map(Number);
              return new Date(fy, fm - 1, fd, 9, 0, 0, 0);
            })();

      const sundaySlots = [9, 11, 15, 17];
      const countByRound = new Map<number, number>();

      const rows = fixtures.map((f) => {
        const slotIdx = countByRound.get(f.rodada) ?? 0;
        countByRound.set(f.rodada, slotIdx + 1);
        const dt = new Date(baseDate);
        dt.setDate(baseDate.getDate() + (f.rodada - 1) * 7);
        dt.setHours(sundaySlots[slotIdx % sundaySlots.length], 0, 0, 0);
        return {
          campeonato_id: isUuid(campeonatoId) ? campeonatoId : null,
          rodada: f.rodada,
          time_casa_id: f.timeCasaId,
          time_fora_id: f.timeForaId,
          gols_casa: 0,
          gols_fora: 0,
          data_hora: dt.toISOString(),
          local_campo: 'A definir',
          status: 'agendado',
        };
      });

      const { data, error } = await supabase
        .from('partidas')
        .insert(rows)
        .select();

      if (error || !data) {
        if (error && isRlsError(error.message)) setRlsBlockedWrite(true);
        throw new Error(
          `Erro ao salvar tabela gerada no Supabase: ${error?.message ?? 'resposta vazia'}`
        );
      }

      const isGroupStage =
        config.format === 'GROUP_STAGE' && orderedTeams.length >= 4;
      const nextFormato = isGroupStage ? 'grupos' : 'pontos_corridos';

      if (isUuid(campeonatoId)) {
        await supabase
          .from('campeonatos')
          .update({ formato: nextFormato })
          .eq('id', campeonatoId);
      }

      setCampeonatos((prev) =>
        prev.map((c) =>
          c.id === campeonatoId ? { ...c, formato: nextFormato } : c
        )
      );

      updateLigaMeta((prev) => {
        const nextGroups = { ...(prev.groupsByChampId ?? {}) };
        if (isGroupStage) {
          nextGroups[campeonatoId] = buildChampGroupStructure(orderedTeams, config);
        } else {
          delete nextGroups[campeonatoId];
        }
        return {
          ...prev,
          groupsByChampId: nextGroups,
        };
      });

      const inserted = data as Partida[];
      setPartidas((prev) => [
        ...prev.filter((p) => p.campeonato_id !== campeonatoId),
        ...inserted,
      ]);
      if (inserted[0]) {
        setSumulaPartidaId(inserted[0].id);
      }
      showToast(`Tabela gerada com ${inserted.length} partidas no Supabase!`);
    },
    [showToast, times, updateLigaMeta]
  );

  const saveSumulaSheet = useCallback(
    async ({
      partidaId,
      stats,
      finalize = false,
    }: {
      partidaId: string;
      stats: Record<
        string,
        { shirtNumber: number | null; goals: number; yellows: number; reds: number }
      >;
      finalize?: boolean;
    }) => {
      if (
        !canUserEditMatchSumula(
          role,
          currentUser?.perfilId,
          partidaId,
          ligaMeta.matchExtraById
        )
      ) {
        throw new Error(
          'Acesso somente leitura: você só pode salvar ou finalizar as súmulas das partidas em que foi relacionado pelo administrador da liga.'
        );
      }

      const match = partidas.find((p) => p.id === partidaId);
      if (!match) return;

      const homePlayers = atletas.filter((a) => a.time_id === match.time_casa_id);
      const awayPlayers = atletas.filter((a) => a.time_id === match.time_fora_id);
      const allMatchPlayers = [...homePlayers, ...awayPlayers];

      let nextHomeGoals = 0;
      let nextAwayGoals = 0;
      const lineupNumbers: Record<string, number> = {};
      const newEventsPayload: {
        partida_id: string;
        atleta_id: string;
        time_id: string;
        tipo: 'gol' | 'cartao_amarelo' | 'cartao_vermelho';
        minuto: number;
      }[] = [];

      allMatchPlayers.forEach((player) => {
        const entry = stats[player.id] ?? {
          shirtNumber: null,
          goals: 0,
          yellows: 0,
          reds: 0,
        };
        if (
          entry.shirtNumber !== null &&
          entry.shirtNumber !== undefined &&
          Number.isFinite(entry.shirtNumber) &&
          entry.shirtNumber >= 0
        ) {
          lineupNumbers[player.id] = Math.floor(entry.shirtNumber);
        }
        const teamId = player.time_id ?? match.time_casa_id;
        const isHome = teamId === match.time_casa_id;
        const goals = Math.max(0, Math.floor(entry.goals || 0));
        const yellows = Math.max(0, Math.floor(entry.yellows || 0));
        const reds = Math.max(0, Math.floor(entry.reds || 0));

        if (isHome) nextHomeGoals += goals;
        else nextAwayGoals += goals;

        for (let i = 0; i < goals; i += 1) {
          newEventsPayload.push({
            partida_id: partidaId,
            atleta_id: player.id,
            time_id: teamId,
            tipo: 'gol',
            minuto: 15 + i * 10,
          });
        }
        for (let i = 0; i < yellows; i += 1) {
          newEventsPayload.push({
            partida_id: partidaId,
            atleta_id: player.id,
            time_id: teamId,
            tipo: 'cartao_amarelo',
            minuto: 25 + i * 15,
          });
        }
        for (let i = 0; i < reds; i += 1) {
          newEventsPayload.push({
            partida_id: partidaId,
            atleta_id: player.id,
            time_id: teamId,
            tipo: 'cartao_vermelho',
            minuto: 70 + i * 5,
          });
        }
      });

      const nextStatus = finalize
        ? 'encerrado'
        : match.status === 'agendado'
        ? 'ao_vivo'
        : match.status;

      let persistedEvents: EventoPartida[] = newEventsPayload.map((e, i) => ({
        id: `local-ev-${Date.now()}-${i}`,
        ...e,
      }));

      if (isUuid(partidaId)) {
        const { error: delEvErr } = await supabase
          .from('eventos_partida')
          .delete()
          .eq('partida_id', partidaId);
        if (delEvErr) {
          if (isRlsError(delEvErr.message)) setRlsBlockedWrite(true);
          throw new Error(`Erro ao atualizar eventos no Supabase: ${delEvErr.message}`);
        }

        if (newEventsPayload.length > 0) {
          const { data: insEvData, error: insEvErr } = await supabase
            .from('eventos_partida')
            .insert(newEventsPayload)
            .select();
          if (insEvErr) {
            if (isRlsError(insEvErr.message)) setRlsBlockedWrite(true);
            throw new Error(`Erro ao gravar eventos da súmula: ${insEvErr.message}`);
          }
          if (insEvData) persistedEvents = insEvData as EventoPartida[];
        }

        const { error: matchUpdErr } = await supabase
          .from('partidas')
          .update({
            gols_casa: nextHomeGoals,
            gols_fora: nextAwayGoals,
            status: nextStatus,
          })
          .eq('id', partidaId);
        if (matchUpdErr) {
          if (isRlsError(matchUpdErr.message)) setRlsBlockedWrite(true);
          throw new Error(`Erro ao salvar placar no Supabase: ${matchUpdErr.message}`);
        }
      }

      const mergedEvents = [
        ...eventos.filter((ev) => ev.partida_id !== partidaId),
        ...persistedEvents,
      ];

      // Recalculate athlete stats for match players from mergedEvents
      const updatedAtletas = atletas.map((a) => {
        if (a.time_id !== match.time_casa_id && a.time_id !== match.time_fora_id) {
          return a;
        }
        const playerEvents = mergedEvents.filter((ev) => ev.atleta_id === a.id);
        const gols = playerEvents.filter((ev) => ev.tipo === 'gol').length;
        const am = playerEvents.filter((ev) => ev.tipo === 'cartao_amarelo').length;
        const vm = playerEvents.filter((ev) => ev.tipo === 'cartao_vermelho').length;
        const suspenso = vm > 0 || (am > 0 && am % 3 === 0);
        return {
          ...a,
          gols,
          cartoes_amarelos: am,
          cartoes_vermelhos: vm,
          suspenso,
        };
      });

      if (isUuid(partidaId)) {
        await Promise.all(
          updatedAtletas
            .filter(
              (a) =>
                isUuid(a.id) &&
                (a.time_id === match.time_casa_id || a.time_id === match.time_fora_id)
            )
            .map((a) =>
              supabase
                .from('atletas')
                .update({
                  gols: a.gols,
                  cartoes_amarelos: a.cartoes_amarelos,
                  cartoes_vermelhos: a.cartoes_vermelhos,
                  suspenso: a.suspenso,
                })
                .eq('id', a.id)
            )
        );
      }

      updateLigaMeta((prev) => ({
        ...prev,
        matchExtraById: {
          ...prev.matchExtraById,
          [partidaId]: {
            ...prev.matchExtraById[partidaId],
            lineupNumbers,
          },
        },
      }));

      setEventos(mergedEvents);
      setAtletas(updatedAtletas);
      setPartidas((prev) =>
        prev.map((p) =>
          p.id === partidaId
            ? {
                ...p,
                gols_casa: nextHomeGoals,
                gols_fora: nextAwayGoals,
                status: nextStatus,
              }
            : p
        )
      );

      if (finalize && match.status !== 'encerrado') {
        const home = times.find((t) => t.id === match.time_casa_id);
        const away = times.find((t) => t.id === match.time_fora_id);
        if (home && away) {
          const homeWin = nextHomeGoals > nextAwayGoals;
          const awayWin = nextAwayGoals > nextHomeGoals;
          const draw = nextHomeGoals === nextAwayGoals;

          const homeUpd = {
            jogos: home.jogos + 1,
            vitorias: home.vitorias + (homeWin ? 1 : 0),
            empates: home.empates + (draw ? 1 : 0),
            derrotas: home.derrotas + (awayWin ? 1 : 0),
            pontos: home.pontos + (homeWin ? 3 : draw ? 1 : 0),
            gols_pro: home.gols_pro + nextHomeGoals,
            gols_contra: home.gols_contra + nextAwayGoals,
          };
          const awayUpd = {
            jogos: away.jogos + 1,
            vitorias: away.vitorias + (awayWin ? 1 : 0),
            empates: away.empates + (draw ? 1 : 0),
            derrotas: away.derrotas + (homeWin ? 1 : 0),
            pontos: away.pontos + (awayWin ? 3 : draw ? 1 : 0),
            gols_pro: away.gols_pro + nextAwayGoals,
            gols_contra: away.gols_contra + nextHomeGoals,
          };

          if (isUuid(home.id) && isUuid(away.id)) {
            await Promise.all([
              supabase.from('times').update(homeUpd).eq('id', home.id),
              supabase.from('times').update(awayUpd).eq('id', away.id),
            ]);
          }

          setTimes((prev) =>
            prev.map((t) => {
              if (t.id === home.id) return { ...t, ...homeUpd };
              if (t.id === away.id) return { ...t, ...awayUpd };
              return t;
            })
          );
        }
        showToast('Partida finalizada e Súmula fechada no Supabase!');
      } else {
        showToast('Rascunho da súmula salvo no Supabase!');
      }
    },
    [
      atletas,
      currentUser?.perfilId,
      eventos,
      ligaMeta.matchExtraById,
      partidas,
      role,
      showToast,
      times,
      updateLigaMeta,
    ]
  );

  const toggleTeamTaxaPaga = useCallback(
    async (timeId: string) => {
      const target = times.find((t) => t.id === timeId);
      if (!target) return;
      const next = !target.taxa_paga;

      if (isUuid(timeId)) {
        const { error } = await supabase
          .from('times')
          .update({ taxa_paga: next })
          .eq('id', timeId);
        if (error) {
          if (isRlsError(error.message)) setRlsBlockedWrite(true);
          showToast(`Erro ao atualizar taxa no Supabase: ${error.message}`);
          return;
        }
      }

      setTimes((prev) =>
        prev.map((t) => (t.id === timeId ? { ...t, taxa_paga: next } : t))
      );
      showToast(
        next
          ? `Taxa de ${target.nome} marcada como PAGA no Supabase.`
          : `Taxa de ${target.nome} marcada como PENDENTE no Supabase.`
      );
    },
    [showToast, times]
  );

  const toggleTeamAprovado = useCallback(
    async (timeId: string) => {
      const target = times.find((t) => t.id === timeId);
      if (!target) return;
      const next = !target.aprovado;

      if (isUuid(timeId)) {
        const { error } = await supabase
          .from('times')
          .update({ aprovado: next })
          .eq('id', timeId);
        if (error) {
          if (isRlsError(error.message)) setRlsBlockedWrite(true);
          showToast(`Erro ao atualizar aprovação no Supabase: ${error.message}`);
          return;
        }
      }

      setTimes((prev) =>
        prev.map((t) => (t.id === timeId ? { ...t, aprovado: next } : t))
      );
      showToast(
        next
          ? `Cadastro de ${target.nome} APROVADO no Supabase!`
          : `Cadastro de ${target.nome} voltou para pendente.`
      );
    },
    [showToast, times]
  );

  const toggleAthleteSuspenso = useCallback(
    async (atletaId: string) => {
      const target = atletas.find((a) => a.id === atletaId);
      if (!target) return;
      const next = !target.suspenso;

      if (isUuid(atletaId)) {
        const { error } = await supabase
          .from('atletas')
          .update({ suspenso: next })
          .eq('id', atletaId);
        if (error) {
          if (isRlsError(error.message)) setRlsBlockedWrite(true);
          showToast(`Erro ao atualizar suspensão no Supabase: ${error.message}`);
          return;
        }
      }

      setAtletas((prev) =>
        prev.map((a) => (a.id === atletaId ? { ...a, suspenso: next } : a))
      );
      showToast(
        next
          ? `${target.nome} foi SUSPENSO no Supabase.`
          : `${target.nome} foi LIBERADO para jogo no Supabase.`
      );
    },
    [atletas, showToast]
  );

  const deleteChampionship = useCallback(
    async (campeonatoId: string) => {
      const target = campeonatos.find((c) => c.id === campeonatoId);
      if (!target) return;

      const hasLinkedTeams = times.some((t) => t.campeonato_id === campeonatoId);
      const hasLinkedMatches = partidas.some((p) => p.campeonato_id === campeonatoId);
      if (hasLinkedTeams || hasLinkedMatches) {
        throw new Error(
          'Este campeonato possui times ou partidas vinculadas. Remova os vínculos primeiro ou crie um novo campeonato.'
        );
      }

      if (isUuid(campeonatoId)) {
        const { error } = await supabase
          .from('campeonatos')
          .delete()
          .eq('id', campeonatoId);
        if (error) {
          if (isRlsError(error.message)) setRlsBlockedWrite(true);
          throw new Error(`Erro ao excluir campeonato no Supabase: ${error.message}`);
        }
      }

      setCampeonatos((prev) => prev.filter((c) => c.id !== campeonatoId));
      if (selectedCampeonatoId === campeonatoId) {
        const remaining = campeonatos.filter((c) => c.id !== campeonatoId);
        setSelectedCampeonatoId(remaining[0]?.id ?? '');
      }
      showToast(`Campeonato "${target.nome}" excluído do Supabase.`);
    },
    [campeonatos, partidas, selectedCampeonatoId, showToast, times]
  );

  const createOfficialPerfil = useCallback(
    async ({
      nome,
      email,
      tipo,
      apelido,
      cpf,
      contaBancaria,
      funcao,
      loginEmail,
      pin,
    }: {
      nome: string;
      email?: string;
      tipo: 'arbitro' | 'admin' | 'torcedor';
      apelido?: string;
      cpf?: string;
      contaBancaria?: string;
      funcao?: 'Árbitro' | 'Assistente' | 'Mesário';
      loginEmail?: string;
      pin?: string;
    }): Promise<{ perfil: Perfil; loginEmail: string; generatedPin?: string }> => {
      if (!isLeagueAdminRole(role)) {
        throw new Error('Apenas o Administrador da Liga pode cadastrar árbitros e mesários.');
      }
      const cleanNome = nome.trim().toUpperCase();
      if (cleanNome.length < 2) {
        throw new Error('Informe um nome válido.');
      }
      const slug = cleanNome
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '.')
        .replace(/^\.+|\.+$/g, '');

      const isTableOfficial = tipo === 'arbitro' && funcao === 'Mesário';
      const existingEmails = new Set(
        perfis.map((p) => p.email.toLowerCase()).concat(
          Object.values(ligaMeta.officialExtraByPerfilId)
            .map((ex) => ex.loginEmail?.toLowerCase())
            .filter((v): v is string => Boolean(v))
        )
      );

      let cleanLoginEmail =
        loginEmail && loginEmail.trim().includes('@')
          ? loginEmail.trim().toLowerCase()
          : undefined;

      if (!cleanLoginEmail && isTableOfficial) {
        const baseLocal = slug || 'mesario';
        let candidate = `${baseLocal}@mesario.ligapro.br`;
        let suffix = 2;
        while (existingEmails.has(candidate)) {
          candidate = `${baseLocal}.${suffix}@mesario.ligapro.br`;
          suffix += 1;
        }
        cleanLoginEmail = candidate;
      }

      const cleanEmail =
        cleanLoginEmail ??
        (email && email.trim().includes('@')
          ? email.trim().toLowerCase()
          : `${slug || 'oficial'}.${Date.now().toString(36)}@ligafull.local`);

      const { data, error } = await supabase
        .from('perfis')
        .insert({
          nome: cleanNome,
          email: cleanEmail,
          tipo,
          avatar_url: null,
          time_favorito_id: null,
        })
        .select()
        .single();

      if (error || !data) {
        if (error && isRlsError(error.message)) setRlsBlockedWrite(true);
        throw new Error(
          `Erro ao cadastrar perfil no Supabase: ${error?.message ?? 'resposta vazia'}`
        );
      }

      const created = data as Perfil;
      const rawPin =
        pin && pin.trim().length > 0
          ? pin.trim()
          : isTableOfficial
          ? generateSixDigitRecoveryCode()
          : undefined;

      let pinHash: string | undefined;
      let pinSalt: string | undefined;
      if (rawPin) {
        pinSalt = generateSalt();
        pinHash = await hashPasswordInMemory(rawPin, pinSalt);
      }

      if (
        apelido?.trim() ||
        cpf?.trim() ||
        contaBancaria?.trim() ||
        funcao ||
        cleanLoginEmail ||
        pinHash
      ) {
        const extra: OfficialExtra = {
          apelido: apelido?.trim() || undefined,
          cpf: cpf?.trim() || undefined,
          contaBancaria: contaBancaria?.trim() || undefined,
          funcao: funcao ?? 'Árbitro',
          loginEmail: cleanLoginEmail ?? cleanEmail,
          pinHash,
          pinSalt,
        };
        updateLigaMeta((prev) => ({
          ...prev,
          officialExtraByPerfilId: {
            ...prev.officialExtraByPerfilId,
            [created.id]: extra,
          },
        }));
      }

      setUsingSampleFallback(false);
      setPerfis((prev) => [created, ...prev]);
      showToast(
        `${
          tipo === 'arbitro'
            ? funcao ?? 'Árbitro/Mesário'
            : tipo === 'admin'
            ? 'Administrador'
            : 'Torcedor'
        } "${created.nome}" cadastrado no Supabase!`
      );
      return {
        perfil: created,
        loginEmail: cleanLoginEmail ?? created.email,
        generatedPin: rawPin,
      };
    },
    [ligaMeta.officialExtraByPerfilId, perfis, role, showToast, updateLigaMeta]
  );

  const updateOfficialDetails = useCallback(
    async (
      perfilId: string,
      input: {
        nome: string;
        email?: string;
        apelido?: string;
        cpf?: string;
        contaBancaria?: string;
        funcao?: 'Árbitro' | 'Assistente' | 'Mesário';
        loginEmail?: string;
        pin?: string;
      }
    ) => {
      if (!isLeagueAdminRole(role)) {
        throw new Error('Apenas o Administrador da Liga pode editar árbitros e mesários.');
      }
      const existing = perfis.find((p) => p.id === perfilId);
      const existingExtra = ligaMeta.officialExtraByPerfilId[perfilId];
      const cleanNome = input.nome.trim().toUpperCase();
      const cleanLoginEmail =
        input.loginEmail && input.loginEmail.trim().includes('@')
          ? input.loginEmail.trim().toLowerCase()
          : existingExtra?.loginEmail;
      const cleanEmail =
        cleanLoginEmail ??
        (input.email && input.email.trim().includes('@')
          ? input.email.trim().toLowerCase()
          : existing?.email ?? `${perfilId}@ligafull.local`);
      if (isUuid(perfilId)) {
        const { error } = await supabase
          .from('perfis')
          .update({ nome: cleanNome, email: cleanEmail })
          .eq('id', perfilId);
        if (error) {
          if (isRlsError(error.message)) setRlsBlockedWrite(true);
          throw new Error(`Erro ao atualizar oficial no Supabase: ${error.message}`);
        }
      }

      let pinHash = existingExtra?.pinHash;
      let pinSalt = existingExtra?.pinSalt;
      if (input.pin && input.pin.trim().length > 0) {
        pinSalt = generateSalt();
        pinHash = await hashPasswordInMemory(input.pin.trim(), pinSalt);
      }

      updateLigaMeta((prev) => ({
        ...prev,
        officialExtraByPerfilId: {
          ...prev.officialExtraByPerfilId,
          [perfilId]: {
            apelido: input.apelido?.trim() || undefined,
            cpf: input.cpf?.trim() || undefined,
            contaBancaria: input.contaBancaria?.trim() || undefined,
            funcao:
              input.funcao ?? prev.officialExtraByPerfilId[perfilId]?.funcao ?? 'Árbitro',
            loginEmail: cleanLoginEmail ?? cleanEmail,
            pinHash,
            pinSalt,
          },
        },
      }));

      setPerfis((prev) =>
        prev.map((p) =>
          p.id === perfilId ? { ...p, nome: cleanNome, email: cleanEmail } : p
        )
      );
      showToast(`Oficial "${cleanNome}" atualizado!`);
    },
    [ligaMeta.officialExtraByPerfilId, perfis, role, showToast, updateLigaMeta]
  );

  const resetOfficialAccessPin = useCallback(
    async (perfilId: string): Promise<{ loginEmail: string; pin: string }> => {
      if (!isLeagueAdminRole(role)) {
        throw new Error('Apenas o Administrador da Liga pode gerar acesso para mesários.');
      }
      const existing = perfis.find((p) => p.id === perfilId);
      if (!existing) {
        throw new Error('Perfil não encontrado.');
      }
      const existingExtra = ligaMeta.officialExtraByPerfilId[perfilId];
      let loginEmail =
        existingExtra?.loginEmail && existingExtra.loginEmail.includes('@')
          ? existingExtra.loginEmail
          : existing.email;

      if (!loginEmail || loginEmail.endsWith('@ligafull.local')) {
        const slug = existing.nome
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '.')
          .replace(/^\.+|\.+$/g, '');
        loginEmail = `${slug || 'mesario'}@mesario.ligapro.br`;
        if (isUuid(perfilId)) {
          await supabase
            .from('perfis')
            .update({ email: loginEmail })
            .eq('id', perfilId);
        }
        setPerfis((prev) =>
          prev.map((p) => (p.id === perfilId ? { ...p, email: loginEmail } : p))
        );
      }

      const nextPin = generateSixDigitRecoveryCode();
      const nextSalt = generateSalt();
      const nextHash = await hashPasswordInMemory(nextPin, nextSalt);

      updateLigaMeta((prev) => ({
        ...prev,
        officialExtraByPerfilId: {
          ...prev.officialExtraByPerfilId,
          [perfilId]: {
            ...prev.officialExtraByPerfilId[perfilId],
            funcao: prev.officialExtraByPerfilId[perfilId]?.funcao ?? 'Mesário',
            loginEmail,
            pinHash: nextHash,
            pinSalt: nextSalt,
          },
        },
      }));

      showToast(`Novo PIN de acesso gerado para ${existing.nome}!`);
      return { loginEmail, pin: nextPin };
    },
    [ligaMeta.officialExtraByPerfilId, perfis, role, showToast, updateLigaMeta]
  );

  const assignTableOfficialToMatch = useCallback(
    (partidaId: string, tableOfficialId: string | undefined) => {
      if (!isLeagueAdminRole(role)) {
        showToast('Apenas o Administrador da Liga pode relacionar mesários às súmulas.');
        return;
      }
      updateLigaMeta((prev) => ({
        ...prev,
        matchExtraById: {
          ...prev.matchExtraById,
          [partidaId]: {
            ...prev.matchExtraById[partidaId],
            tableOfficialId: tableOfficialId || undefined,
          },
        },
      }));
      showToast(
        tableOfficialId
          ? 'Mesário relacionado à súmula da partida!'
          : 'Mesário desvinculado desta súmula.'
      );
    },
    [role, showToast, updateLigaMeta]
  );

  const deleteOfficialPerfil = useCallback(
    async (perfilId: string) => {
      if (!isLeagueAdminRole(role)) {
        throw new Error('Apenas o Administrador da Liga pode excluir árbitros e mesários.');
      }
      const target = perfis.find((p) => p.id === perfilId);
      if (isUuid(perfilId)) {
        const { error } = await supabase.from('perfis').delete().eq('id', perfilId);
        if (error) {
          if (isRlsError(error.message)) setRlsBlockedWrite(true);
          throw new Error(`Erro ao excluir oficial no Supabase: ${error.message}`);
        }
      }
      updateLigaMeta((prev) => {
        const nextOfficials = { ...prev.officialExtraByPerfilId };
        delete nextOfficials[perfilId];
        const nextMatches: LigaFullMetadata['matchExtraById'] = {};
        Object.entries(prev.matchExtraById).forEach(([mid, ex]) => {
          nextMatches[mid] = {
            ...ex,
            refereeId: ex.refereeId === perfilId ? undefined : ex.refereeId,
            assistant1Id: ex.assistant1Id === perfilId ? undefined : ex.assistant1Id,
            assistant2Id: ex.assistant2Id === perfilId ? undefined : ex.assistant2Id,
            tableOfficialId:
              ex.tableOfficialId === perfilId ? undefined : ex.tableOfficialId,
          };
        });
        return {
          ...prev,
          officialExtraByPerfilId: nextOfficials,
          matchExtraById: nextMatches,
        };
      });
      setPerfis((prev) => prev.filter((p) => p.id !== perfilId));
      showToast(`Oficial "${target?.nome ?? 'Perfil'}" excluído.`);
    },
    [perfis, role, showToast, updateLigaMeta]
  );

  const updateOfficialPixKey = useCallback(
    (perfilId: string, pixKey: string) => {
      if (!isLeagueAdminRole(role)) {
        showToast('Apenas o Administrador da Liga pode alterar a chave PIX.');
        return;
      }
      const cleaned = pixKey.trim();
      updateLigaMeta((prev) => ({
        ...prev,
        officialExtraByPerfilId: {
          ...prev.officialExtraByPerfilId,
          [perfilId]: {
            ...prev.officialExtraByPerfilId[perfilId],
            contaBancaria: cleaned || undefined,
          },
        },
      }));
      showToast(
        cleaned
          ? 'Chave PIX salva no cadastro do oficial!'
          : 'Chave PIX removida do cadastro.'
      );
    },
    [role, showToast, updateLigaMeta]
  );

  const setMatchOfficialPixPayment = useCallback(
    (input: {
      partidaId: string;
      slot: MatchOfficialSlot;
      paid: boolean;
      amount?: number;
      pixKeySnapshot?: string;
    }) => {
      if (!isLeagueAdminRole(role)) {
        showToast('Apenas o Administrador da Liga pode confirmar pagamentos PIX.');
        return;
      }
      const match = partidas.find((p) => p.id === input.partidaId);
      if (!match || match.status !== 'encerrado') {
        showToast('A súmula precisa estar fechada para confirmar o pagamento PIX.');
        return;
      }
      updateLigaMeta((prev) => {
        const currentMatchPayments =
          prev.matchOfficialPaymentsByMatchId?.[input.partidaId] ?? {};
        return {
          ...prev,
          matchOfficialPaymentsByMatchId: {
            ...(prev.matchOfficialPaymentsByMatchId ?? {}),
            [input.partidaId]: {
              ...currentMatchPayments,
              [input.slot]: {
                paid: input.paid,
                paidAt: input.paid ? new Date().toISOString() : undefined,
                paidBy: input.paid ? currentUser?.nome : undefined,
                amount: input.paid ? input.amount : undefined,
                pixKeySnapshot: input.paid ? input.pixKeySnapshot : undefined,
              },
            },
          },
        };
      });
      showToast(
        input.paid
          ? 'Pagamento PIX confirmado (Status: Pago)!'
          : 'Pagamento marcado como pendente.'
      );
    },
    [currentUser?.nome, partidas, role, showToast, updateLigaMeta]
  );

  const markAllMatchOfficialsPixPaid = useCallback(
    (partidaId: string) => {
      if (!isLeagueAdminRole(role)) {
        showToast('Apenas o Administrador da Liga pode confirmar pagamentos PIX.');
        return;
      }
      const match = partidas.find((p) => p.id === partidaId);
      if (!match || match.status !== 'encerrado') {
        showToast('A súmula precisa estar fechada para confirmar os pagamentos PIX.');
        return;
      }
      const matchExtra = ligaMeta.matchExtraById[partidaId];
      if (!matchExtra) return;

      const financials =
        (match.campeonato_id
          ? ligaMeta.financialsByChamp[match.campeonato_id]
          : undefined) ?? DEFAULT_FINANCIALS;

      const nowIso = new Date().toISOString();
      const slotFees: Array<{
        slot: MatchOfficialSlot;
        perfilId?: string;
        amount: number;
      }> = [
        { slot: 'referee', perfilId: matchExtra.refereeId, amount: financials.refereeFee },
        {
          slot: 'assistant1',
          perfilId: matchExtra.assistant1Id,
          amount: financials.assistantFee,
        },
        {
          slot: 'assistant2',
          perfilId: matchExtra.assistant2Id,
          amount: financials.assistantFee,
        },
        {
          slot: 'tableOfficial',
          perfilId: matchExtra.tableOfficialId,
          amount: financials.tableOfficialFee,
        },
      ];

      updateLigaMeta((prev) => {
        const nextMap: MatchPaymentsMap = {
          ...(prev.matchOfficialPaymentsByMatchId?.[partidaId] ?? {}),
        };
        slotFees.forEach(({ slot, perfilId, amount }) => {
          if (!perfilId) return;
          const pixKey = prev.officialExtraByPerfilId[perfilId]?.contaBancaria;
          nextMap[slot] = {
            paid: true,
            paidAt: nowIso,
            paidBy: currentUser?.nome,
            amount,
            pixKeySnapshot: pixKey,
          };
        });
        return {
          ...prev,
          matchOfficialPaymentsByMatchId: {
            ...(prev.matchOfficialPaymentsByMatchId ?? {}),
            [partidaId]: nextMap,
          },
        };
      });
      showToast('Todos os pagamentos PIX da partida foram marcados como Pago!');
    },
    [
      currentUser?.nome,
      ligaMeta.financialsByChamp,
      ligaMeta.matchExtraById,
      partidas,
      role,
      showToast,
      updateLigaMeta,
    ]
  );

  const getCardRoundsForClub = useCallback(
    (campeonatoId: string, clubId: string): number[] => {
      const champMatches = partidas.filter(
        (p) => !p.campeonato_id || p.campeonato_id === campeonatoId
      );
      const matchById = new Map(champMatches.map((m) => [m.id, m]));
      const roster = atletas.filter((a) => a.time_id === clubId);
      const rosterIds = new Set(roster.map((a) => a.id));
      const rounds = new Set<number>();
      eventos.forEach((ev) => {
        if (ev.tipo !== 'cartao_amarelo' && ev.tipo !== 'cartao_vermelho') return;
        const m = matchById.get(ev.partida_id);
        if (!m) return;
        if (ev.time_id === clubId || (ev.atleta_id && rosterIds.has(ev.atleta_id))) {
          rounds.add(m.rodada);
        }
      });
      if (rounds.size === 0) {
        const hasAthleteCards = roster.some(
          (a) =>
            (Number(a.cartoes_amarelos) || 0) > 0 ||
            (Number(a.cartoes_vermelhos) || 0) > 0
        );
        if (hasAthleteCards) {
          rounds.add(1);
        }
      }
      return Array.from(rounds).sort((a, b) => a - b);
    },
    [atletas, eventos, partidas]
  );

  const saveLeagueBrandConfig = useCallback(
    async (input: { leagueCity: string; leagueName?: string }) => {
      if (!isLeagueAdminRole(role)) {
        showToast('Apenas o Administrador pode alterar a cidade e o nome da liga.');
        return;
      }
      const cleanCity = input.leagueCity.trim().slice(0, 50);
      if (cleanCity.length < 2) {
        showToast('Informe o nome da cidade (mínimo 2 caracteres).');
        return;
      }
      const cleanName =
        (input.leagueName ?? '').trim().slice(0, 80) ||
        (cleanCity.toLowerCase() === 'ubatuba'
          ? 'Liga Ubatubense de Futebol'
          : `Liga de Futebol de ${cleanCity}`);

      updateLigaMeta((prev) => {
        const shouldSyncPixCity =
          !prev.leaguePixCity ||
          prev.leaguePixCity === (prev.leagueCity ?? 'Ubatuba').toUpperCase();
        const shouldSyncPixReceiver =
          !prev.leaguePixReceiverName ||
          prev.leaguePixReceiverName ===
            (prev.leagueName ?? 'Liga Ubatubense de Futebol').toUpperCase();
        return {
          ...prev,
          leagueCity: cleanCity,
          leagueName: cleanName,
          leaguePixCity: shouldSyncPixCity
            ? cleanCity.toUpperCase().slice(0, 30)
            : prev.leaguePixCity,
          leaguePixReceiverName: shouldSyncPixReceiver
            ? cleanName.toUpperCase().slice(0, 60)
            : prev.leaguePixReceiverName,
        };
      });

      try {
        const res = await fetch('/api/league-brand-config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            leagueCity: cleanCity,
            leagueName: cleanName,
          }),
        });
        if (!res.ok) {
          const errPayload = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errPayload.error || 'Erro ao salvar cidade no servidor.');
        }
        showToast(`Identidade atualizada para LigaPro ${cleanCity}!`);
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : `Cidade ${cleanCity} aplicada neste dispositivo.`
        );
      }
    },
    [role, showToast, updateLigaMeta]
  );

  const refreshSupabaseStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/supabase/status');
      if (res.ok) {
        const payload = (await res.json()) as SupabaseStatus;
        setSupabaseStatus(payload);
      }
    } catch {
      // Ignore if offline
    }
  }, []);

  const hasSystemAdmin = serverAdminStatus.configured || Boolean(ligaMeta.systemAdmin);

  const bootstrapSupabaseNow = useCallback(async () => {
    if (hasSystemAdmin) {
      showToast('Sistema já instalado. A estrutura do banco fica bloqueada após a instalação.');
      return;
    }
    setBootstrappingDb(true);
    try {
      const headers: Record<string, string> = {};
      if (adminBearerTokenRef.current) {
        headers.Authorization = `Bearer ${adminBearerTokenRef.current}`;
      }
      const res = await fetch('/api/supabase/bootstrap', { method: 'POST', headers });
      const payload = (await res.json()) as SupabaseStatus & { message?: string; error?: string };
      if (!res.ok && payload.error) {
        showToast(payload.error);
        return;
      }
      setSupabaseStatus(payload);
      if (payload.schemaReady) {
        autoBootstrapAttemptedRef.current = true;
        await refreshAllData();
      }
      showToast(
        payload.message ||
          (payload.schemaReady
            ? 'Banco Supabase configurado e pronto!'
            : 'Verifique os detalhes da estrutura no Supabase.')
      );
    } catch {
      showToast('Não foi possível conectar ao servidor para verificar o Supabase.');
    } finally {
      setBootstrappingDb(false);
    }
  }, [hasSystemAdmin, refreshAllData, showToast]);

  const saveLeaguePixConfig = useCallback(
    (input: { pixKey: string; receiverName?: string; city?: string }) => {
      if (!isLeagueAdminRole(role)) {
        showToast('Apenas o Administrador da Liga pode configurar a Chave PIX da Liga.');
        return;
      }
      const cleanKey = input.pixKey.trim();
      if (
        cleanKey.toUpperCase().startsWith('APP_USR-') ||
        cleanKey.toUpperCase().startsWith('TEST-')
      ) {
        showToast(
          'Esse código (APP_USR-...) é o Access Token secreto do Mercado Pago, não é chave PIX! Cole-o nos Secrets (engrenagem ⚙️ no topo do AI Studio) como MERCADOPAGO_ACCESS_TOKEN.'
        );
        return;
      }
      const cleanReceiver =
        (input.receiverName ?? '').trim().toUpperCase() ||
        leagueName.toUpperCase().slice(0, 60) ||
        'LIGA UBATUBENSE DE FUTEBOL';
      const cleanCity =
        (input.city ?? '').trim().toUpperCase() ||
        leagueCity.toUpperCase().slice(0, 30) ||
        'UBATUBA';
      updateLigaMeta((prev) => ({
        ...prev,
        leaguePixKey: cleanKey,
        leaguePixReceiverName: cleanReceiver,
        leaguePixCity: cleanCity,
      }));
      void fetch('/api/league-pix-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leaguePixKey: cleanKey,
          leaguePixReceiverName: cleanReceiver,
          leaguePixCity: cleanCity,
        }),
      }).catch(() => {
        // Local persistence still applies if offline
      });
      showToast(
        cleanKey
          ? 'Chave PIX oficial da Liga salva! Clubes já podem pagar taxas e cartões via PIX.'
          : 'Chave PIX oficial da Liga removida.'
      );
    },
    [leagueCity, leagueName, role, showToast, updateLigaMeta]
  );

  const applyConfirmedClubPayment = useCallback(
    async (input: {
      campeonatoId: string;
      clubId: string;
      mode: ClubPixPaymentMode;
      round?: number;
      isAutoMp?: boolean;
      silent?: boolean;
    }) => {
      const { campeonatoId, clubId, mode, round, isAutoMp, silent } = input;
      const club = times.find((t) => t.id === clubId);
      if (!club) return false;

      const shouldPayTaxa = mode === 'all' || mode === 'taxa';
      const shouldPayMultas = mode === 'all' || mode === 'multas';

      if (shouldPayTaxa && !club.taxa_paga) {
        if (isUuid(clubId)) {
          try {
            const { error } = await supabase
              .from('times')
              .update({ taxa_paga: true })
              .eq('id', clubId);
            if (error && !isAutoMp) {
              if (isRlsError(error.message)) setRlsBlockedWrite(true);
              showToast(`Erro ao confirmar taxa no Supabase: ${error.message}`);
              return false;
            }
          } catch {
            if (!isAutoMp) {
              showToast('Erro ao confirmar taxa no Supabase.');
              return false;
            }
          }
        }
        setTimes((prev) =>
          prev.map((t) => (t.id === clubId ? { ...t, taxa_paga: true } : t))
        );
      }

      const roundsForClub = getCardRoundsForClub(campeonatoId, clubId);
      updateLigaMeta((prev) => {
        const nextFineRound = { ...(prev.finePaidByClubRound ?? {}) };
        const nextFineChamp = { ...(prev.finePaidByClubChamp ?? {}) };
        const champKey = `${campeonatoId}:${clubId}`;

        if (shouldPayMultas) {
          if (typeof round === 'number') {
            nextFineRound[`${champKey}:${round}`] = true;
            const allPaid =
              roundsForClub.length > 0 &&
              roundsForClub.every((r) => Boolean(nextFineRound[`${champKey}:${r}`]));
            if (allPaid) {
              nextFineChamp[champKey] = true;
            }
          } else {
            roundsForClub.forEach((r) => {
              nextFineRound[`${champKey}:${r}`] = true;
            });
            nextFineChamp[champKey] = true;
          }
        }

        const nextClaims = { ...(prev.clubPixClaimsByKey ?? {}) };
        delete nextClaims[champKey];

        return {
          ...prev,
          finePaidByClubRound: nextFineRound,
          finePaidByClubChamp: nextFineChamp,
          clubPixClaimsByKey: nextClaims,
        };
      });

      if (!silent) {
        showToast(
          isAutoMp
            ? `Pagamento efetuado com sucesso! Recebimento de ${club.nome} confirmado automaticamente pelo Mercado Pago.`
            : `Recebimento PIX de ${club.nome} confirmado na conta da Liga!`
        );
      }
      return true;
    },
    [getCardRoundsForClub, showToast, times, updateLigaMeta]
  );

  const confirmClubPixPayment = useCallback(
    async (input: {
      campeonatoId: string;
      clubId: string;
      mode: ClubPixPaymentMode;
      round?: number;
    }) => {
      if (!isLeagueAdminRole(role)) {
        showToast('Apenas o Administrador da Liga pode confirmar recebimentos PIX.');
        return;
      }
      await applyConfirmedClubPayment(input);
    },
    [applyConfirmedClubPayment, role, showToast]
  );

  const finalizeVerifiedMercadoPagoPayment = useCallback(
    async (paymentId: string): Promise<boolean> => {
      const cleanId = paymentId.trim();
      if (!cleanId) return false;
      try {
        const res = await fetch(
          `/api/payments/mercadopago/pix/${encodeURIComponent(cleanId)}`
        );
        if (!res.ok) return false;
        const data = (await res.json()) as {
          approved?: boolean;
          campeonatoId?: string;
          clubId?: string;
          mode?: ClubPixPaymentMode;
          round?: number | null;
        };
        if (!data.approved || !data.campeonatoId || !data.clubId) return false;
        if (processedMpPaymentIdsRef.current.has(cleanId)) return true;
        processedMpPaymentIdsRef.current.add(cleanId);
        const nextMode: ClubPixPaymentMode =
          data.mode === 'taxa' || data.mode === 'multas' ? data.mode : 'all';
        await applyConfirmedClubPayment({
          campeonatoId: data.campeonatoId,
          clubId: data.clubId,
          mode: nextMode,
          round: typeof data.round === 'number' ? data.round : undefined,
          isAutoMp: true,
        });
        return true;
      } catch {
        return false;
      }
    },
    [applyConfirmedClubPayment]
  );

  useEffect(() => {
    if (times.length === 0) return;
    let active = true;
    fetch('/api/payments/mercadopago/recent')
      .then((res) => (res.ok ? res.json() : null))
      .then(
        async (
          payload: {
            payments?: Array<{
              paymentId?: string;
              campeonatoId?: string;
              clubId?: string;
              mode?: ClubPixPaymentMode;
              round?: number | null;
            }>;
          } | null
        ) => {
          if (!active || !payload?.payments?.length) return;
          for (const p of payload.payments) {
            if (!p.paymentId || !p.campeonatoId || !p.clubId) continue;
            if (processedMpPaymentIdsRef.current.has(p.paymentId)) continue;
            const club = times.find((t) => t.id === p.clubId);
            if (!club) continue;

            const mode: ClubPixPaymentMode =
              p.mode === 'taxa' || p.mode === 'multas' ? p.mode : 'all';
            const champKey = `${p.campeonatoId}:${p.clubId}`;
            const roundVal = typeof p.round === 'number' ? p.round : undefined;

            const alreadyPaid =
              mode === 'taxa'
                ? Boolean(club.taxa_paga)
                : mode === 'multas'
                ? roundVal !== undefined
                  ? Boolean(
                      ligaMeta.finePaidByClubRound?.[`${champKey}:${roundVal}`] ||
                        ligaMeta.finePaidByClubChamp?.[champKey]
                    )
                  : Boolean(ligaMeta.finePaidByClubChamp?.[champKey])
                : Boolean(club.taxa_paga) &&
                  Boolean(ligaMeta.finePaidByClubChamp?.[champKey]);

            processedMpPaymentIdsRef.current.add(p.paymentId);
            if (!alreadyPaid) {
              await applyConfirmedClubPayment({
                campeonatoId: p.campeonatoId,
                clubId: p.clubId,
                mode,
                round: roundVal,
                isAutoMp: true,
                silent: true,
              });
            }
          }
        }
      )
      .catch(() => {
        // Ignore transient network errors
      });
    return () => {
      active = false;
    };
  }, [
    applyConfirmedClubPayment,
    ligaMeta.finePaidByClubChamp,
    ligaMeta.finePaidByClubRound,
    times,
  ]);

  const notifyClubPixSent = useCallback(
    (input: {
      campeonatoId: string;
      clubId: string;
      mode: ClubPixPaymentMode;
      amount: number;
    }) => {
      const { campeonatoId, clubId, mode, amount } = input;
      const portalMatches = Boolean(
        activeClubPortalToken &&
          ligaMeta.clubAdminTokens?.[clubId] === activeClubPortalToken
      );
      if (!portalMatches && !isLeagueAdminRole(role)) {
        showToast('Acesso não autorizado para informar pagamento deste clube.');
        return;
      }
      const key = `${campeonatoId}:${clubId}`;
      updateLigaMeta((prev) => ({
        ...prev,
        clubPixClaimsByKey: {
          ...(prev.clubPixClaimsByKey ?? {}),
          [key]: {
            mode,
            amount: Number(amount.toFixed(2)),
            claimedAt: new Date().toISOString(),
          },
        },
      }));
      showToast(
        'Comprovante informado! A Liga confirmará o crédito PIX e dará baixa no lançamento.'
      );
    },
    [activeClubPortalToken, ligaMeta.clubAdminTokens, role, showToast, updateLigaMeta]
  );

  const saveChampionshipFinancials = useCallback(
    (campeonatoId: string, financials: ChampionshipFinancials) => {
      updateLigaMeta((prev) => ({
        ...prev,
        financialsByChamp: {
          ...prev.financialsByChamp,
          [campeonatoId]: financials ?? DEFAULT_FINANCIALS,
        },
      }));
      showToast('Configurações financeiras e prazos salvos!');
    },
    [showToast, updateLigaMeta]
  );

  const toggleClubFinePaid = useCallback(
    (campeonatoId: string, clubId: string) => {
      const key = `${campeonatoId}:${clubId}`;
      const roundsForClub = getCardRoundsForClub(campeonatoId, clubId);
      updateLigaMeta((prev) => {
        const nextPaid = !prev.finePaidByClubChamp[key];
        const nextFineRound = { ...(prev.finePaidByClubRound ?? {}) };
        roundsForClub.forEach((r) => {
          nextFineRound[`${key}:${r}`] = nextPaid;
        });
        const nextClaims = { ...(prev.clubPixClaimsByKey ?? {}) };
        if (nextPaid) {
          delete nextClaims[key];
        }
        return {
          ...prev,
          finePaidByClubChamp: {
            ...prev.finePaidByClubChamp,
            [key]: nextPaid,
          },
          finePaidByClubRound: nextFineRound,
          clubPixClaimsByKey: nextClaims,
        };
      });
      showToast('Status de multas do clube atualizado!');
    },
    [getCardRoundsForClub, showToast, updateLigaMeta]
  );

  const toggleClubRoundFinePaid = useCallback(
    (campeonatoId: string, clubId: string, rodada: number) => {
      const champKey = `${campeonatoId}:${clubId}`;
      const roundKey = `${champKey}:${rodada}`;
      const roundsForClub = getCardRoundsForClub(campeonatoId, clubId);
      updateLigaMeta((prev) => {
        const currentRound = prev.finePaidByClubRound ?? {};
        const fallbackChampPaid = Boolean(prev.finePaidByClubChamp?.[champKey]);
        const currentVal =
          currentRound[roundKey] !== undefined
            ? Boolean(currentRound[roundKey])
            : fallbackChampPaid;
        const nextVal = !currentVal;
        const nextFineRound = {
          ...currentRound,
          [roundKey]: nextVal,
        };
        const allRoundsPaid =
          roundsForClub.length > 0 &&
          roundsForClub.every((r) => {
            const k = `${champKey}:${r}`;
            return nextFineRound[k] !== undefined
              ? Boolean(nextFineRound[k])
              : fallbackChampPaid;
          });
        const nextClaims = { ...(prev.clubPixClaimsByKey ?? {}) };
        if (allRoundsPaid) {
          delete nextClaims[champKey];
        }
        return {
          ...prev,
          finePaidByClubRound: nextFineRound,
          finePaidByClubChamp: {
            ...(prev.finePaidByClubChamp ?? {}),
            [champKey]: allRoundsPaid,
          },
          clubPixClaimsByKey: nextClaims,
        };
      });
      showToast(`Status da multa (${rodada}ª Rodada) atualizado!`);
    },
    [getCardRoundsForClub, showToast, updateLigaMeta]
  );

  const generateClubAccessToken = useCallback(
    (clubId: string) => {
      const token =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID().split('-')[0]
          : Math.random().toString(36).slice(2, 10);
      updateLigaMeta((prev) => ({
        ...prev,
        clubAdminTokens: {
          ...(prev.clubAdminTokens ?? {}),
          [clubId]: token,
        },
      }));
      showToast('Link exclusivo do clube gerado!');
      return token;
    },
    [showToast, updateLigaMeta]
  );

  const openClubPortal = useCallback((token: string) => {
    const clean = token.trim();
    if (!clean) return;
    setActiveClubPortalToken(clean);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('token', clean);
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  const exitClubPortal = useCallback(() => {
    setActiveClubPortalToken(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('token');
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  const resolveClubByToken = useCallback(
    (token: string | null): Time | undefined => {
      if (!token) return undefined;
      const clean = token.trim();
      if (!clean) return undefined;
      const entry = Object.entries(ligaMeta.clubAdminTokens ?? {}).find(
        ([, storedToken]) => storedToken === clean
      );
      if (!entry) return undefined;
      const [clubId] = entry;
      return times.find((t) => t.id === clubId);
    },
    [ligaMeta.clubAdminTokens, times]
  );

  const addTechnicalStaff = useCallback(
    (timeId: string, nome: string, cargo: string) => {
      const cleanNome = nome.trim();
      const cleanCargo = cargo.trim() || 'Técnico';
      if (!cleanNome) return;
      updateLigaMeta((prev) => {
        const existing = prev.staffByClubId[timeId] ?? [];
        return {
          ...prev,
          staffByClubId: {
            ...prev.staffByClubId,
            [timeId]: [
              ...existing,
              {
                id: `staff-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                timeId,
                nome: cleanNome,
                cargo: cleanCargo,
              },
            ],
          },
        };
      });
      showToast(`${cleanNome} (${cleanCargo}) adicionado à comissão técnica!`);
    },
    [showToast, updateLigaMeta]
  );

  const updateTechnicalStaff = useCallback(
    (timeId: string, staffId: string, nome: string, cargo: string) => {
      updateLigaMeta((prev) => ({
        ...prev,
        staffByClubId: {
          ...prev.staffByClubId,
          [timeId]: (prev.staffByClubId[timeId] ?? []).map((s) =>
            s.id === staffId ? { ...s, nome: nome.trim(), cargo: cargo.trim() } : s
          ),
        },
      }));
      showToast('Comissão técnica atualizada!');
    },
    [showToast, updateLigaMeta]
  );

  const deleteTechnicalStaff = useCallback(
    (timeId: string, staffId: string) => {
      updateLigaMeta((prev) => ({
        ...prev,
        staffByClubId: {
          ...prev.staffByClubId,
          [timeId]: (prev.staffByClubId[timeId] ?? []).filter((s) => s.id !== staffId),
        },
      }));
      showToast('Membro da comissão técnica removido.');
    },
    [showToast, updateLigaMeta]
  );

  const activeFanOwnerKey = currentUser?.perfilId ?? activeTorcedor?.id ?? 'guest';

  const activeFanIdolIds = useMemo(
    () => ligaMeta.fanIdolsByUserId?.[activeFanOwnerKey] ?? [],
    [activeFanOwnerKey, ligaMeta.fanIdolsByUserId]
  );

  const toggleFavoriteAthlete = useCallback(
    (atletaId: string) => {
      const athlete = atletas.find((a) => a.id === atletaId);
      const currentList = ligaMeta.fanIdolsByUserId?.[activeFanOwnerKey] ?? [];
      const exists = currentList.includes(atletaId);
      const nextList = exists
        ? currentList.filter((id) => id !== atletaId)
        : [...currentList, atletaId];

      updateLigaMeta((prev) => ({
        ...prev,
        fanIdolsByUserId: {
          ...(prev.fanIdolsByUserId ?? {}),
          [activeFanOwnerKey]: nextList,
        },
      }));

      setCurrentUser((prev) =>
        prev ? { ...prev, favoriteAthleteIds: nextList } : prev
      );

      showToast(
        exists
          ? `Você deixou de ser fã de ${athlete?.nome ?? 'jogador'}.`
          : `Agora você é fã de ${athlete?.nome ?? 'jogador'}!`
      );
    },
    [activeFanOwnerKey, atletas, ligaMeta.fanIdolsByUserId, showToast, updateLigaMeta]
  );

  const isFanOfAthlete = useCallback(
    (atletaId: string) => activeFanIdolIds.includes(atletaId),
    [activeFanIdolIds]
  );

  const getAthleteFanCount = useCallback(
    (atletaId: string) => {
      const map = ligaMeta.fanIdolsByUserId ?? {};
      let count = 0;
      Object.values(map).forEach((ids) => {
        if (ids.includes(atletaId)) count += 1;
      });
      return count;
    },
    [ligaMeta.fanIdolsByUserId]
  );

  const systemAdmin = useMemo(() => {
    if (ligaMeta.systemAdmin) return ligaMeta.systemAdmin;
    if (serverAdminStatus.configured) {
      return {
        id: 'sys-admin-server',
        nome: serverAdminStatus.nome ?? 'Administrador Geral',
        email: serverAdminStatus.emailMasked ?? '',
        passwordHash: '',
        passwordSalt: '',
        installedAt: '',
      };
    }
    return null;
  }, [ligaMeta.systemAdmin, serverAdminStatus]);

  const openInstallerRoute = useCallback(() => {
    setIsInstallerRoute(true);
    setAuthModalOpen(false);
  }, []);

  const exitInstallerRoute = useCallback((openLoginAfter = false) => {
    setIsInstallerRoute(false);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('instalar');
      if (url.pathname.replace(/\/+$/, '').endsWith('/instalar')) {
        url.pathname = url.pathname.replace(/\/+$/, '').slice(0, -'/instalar'.length) || '/';
      }
      window.history.replaceState({}, '', url.toString());
    }
    if (openLoginAfter) {
      setAuthModalMode('login');
      setAuthModalOpen(true);
    }
  }, []);

  const installSystemAdmin = useCallback(
    async ({
      nome,
      email,
      password,
      leagueCity: inputCity,
      leagueName: inputLeagueName,
    }: {
      nome: string;
      email: string;
      password: string;
      leagueCity?: string;
      leagueName?: string;
    }) => {
      if (hasSystemAdmin) {
        throw new Error(
          'O Administrador Geral já foi instalado neste servidor. Use o botão Entrar.'
        );
      }

      const cleanNome = nome.trim();
      const cleanEmail = email.trim().toLowerCase();
      if (cleanNome.length < 2) {
        throw new Error('Informe o nome completo do Administrador Geral.');
      }
      if (!cleanEmail.includes('@')) {
        throw new Error('Informe um e-mail válido para recuperação de senha.');
      }
      if (password.length < 6) {
        throw new Error('A senha do Administrador Geral deve ter pelo menos 6 caracteres.');
      }

      const cleanCity = (inputCity ?? '').trim().slice(0, 50);
      if (inputCity !== undefined && cleanCity.length < 2) {
        throw new Error('Informe o nome da cidade da liga (mínimo 2 caracteres).');
      }
      const cleanLeagueName =
        (inputLeagueName ?? '').trim().slice(0, 80) ||
        (cleanCity
          ? cleanCity.toLowerCase() === 'ubatuba'
            ? 'Liga Ubatubense de Futebol'
            : `Liga de Futebol de ${cleanCity}`
          : '');

      // Passo 1 automático: garante tabelas e bucket no Supabase antes de concluir a instalação
      if (
        !supabaseStatus.schemaReady &&
        (supabaseStatus.dbUrlConfigured || supabaseStatus.serviceRoleConfigured)
      ) {
        setBootstrappingDb(true);
        try {
          const bootRes = await fetch('/api/supabase/bootstrap', { method: 'POST' });
          const bootPayload = (await bootRes.json().catch(() => null)) as
            | (SupabaseStatus & { error?: string; lastError?: string | null })
            | null;
          if (bootPayload) {
            setSupabaseStatus(bootPayload);
          }
          if (!bootRes.ok || !bootPayload?.schemaReady) {
            throw new Error(
              bootPayload?.lastError ||
                bootPayload?.error ||
                'Não foi possível criar a estrutura no Supabase. Clique em "Criar Estrutura no Banco Agora" ou verifique os Secrets.'
            );
          }
        } finally {
          setBootstrappingDb(false);
        }
      }

      // Passo 2: grava cidade e nome da liga escolhidos na instalação
      if (cleanCity) {
        const brandRes = await fetch('/api/league-brand-config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            leagueCity: cleanCity,
            leagueName: cleanLeagueName,
          }),
        });
        if (!brandRes.ok) {
          const brandErr = (await brandRes.json().catch(() => ({}))) as { error?: string };
          throw new Error(brandErr.error || 'Erro ao salvar a cidade e o nome da liga.');
        }
        updateLigaMeta((prev) => ({
          ...prev,
          leagueCity: cleanCity,
          leagueName: cleanLeagueName,
          leaguePixCity: cleanCity.toUpperCase().slice(0, 30),
          leaguePixReceiverName: cleanLeagueName.toUpperCase().slice(0, 60),
        }));
      }

      const srvRes = await fetch('/api/system-admin/install', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          nome: cleanNome,
          email: cleanEmail,
          password,
        }),
      });
      const srvPayload = (await srvRes.json().catch(() => null)) as
        | {
            error?: string;
            user?: { id: string; nome: string; email: string; tipo: 'admin_sistema' };
            token?: string;
          }
        | null;

      if (!srvRes.ok || !srvPayload?.user || !srvPayload?.token) {
        throw new Error(
          srvPayload?.error || 'Não foi possível concluir a instalação no servidor.'
        );
      }

      adminBearerTokenRef.current = srvPayload.token;
      setServerAdminStatus({
        configured: true,
        nome: srvPayload.user.nome,
        emailMasked: maskEmailAddress(srvPayload.user.email),
      });

      let recordId = srvPayload.user.id;
      const { data, error } = await supabase
        .from('perfis')
        .insert({
          nome: cleanNome,
          email: cleanEmail,
          tipo: 'admin',
          avatar_url: null,
          time_favorito_id: null,
        })
        .select()
        .single();

      if (!error && data) {
        const createdPerfil = data as Perfil;
        recordId = createdPerfil.id;
        setPerfis((prev) => [createdPerfil, ...prev]);
      } else if (error && isRlsError(error.message)) {
        setRlsBlockedWrite(true);
      }

      const sysUser: AuthUser = {
        id: srvPayload.user.id,
        perfilId: recordId,
        nome: srvPayload.user.nome,
        email: srvPayload.user.email,
        tipo: 'admin_sistema',
        avatar_url: null,
        favoriteTeamIds: [],
        favoriteAthleteIds: [],
      };
      persistUserSession(sysUser, 'admin_sistema');
      await refreshAllData();
      setActiveTab('admin');
      setAuthModalOpen(false);
      setAuthPromptReason(null);
      exitInstallerRoute(false);
      showToast(
        `LigaPro ${cleanCity || leagueCity} instalado! Administrador Geral "${cleanNome}" configurado.`
      );
    },
    [
      exitInstallerRoute,
      hasSystemAdmin,
      leagueCity,
      persistUserSession,
      refreshAllData,
      showToast,
      supabaseStatus.dbUrlConfigured,
      supabaseStatus.schemaReady,
      supabaseStatus.serviceRoleConfigured,
      updateLigaMeta,
    ]
  );

  const leagueAdmins = useMemo(
    () => ligaMeta.leagueAdmins ?? [],
    [ligaMeta.leagueAdmins]
  );

  const activeLeagueAdmin = useMemo(() => {
    if (leagueAdmins.length === 0) return null;
    if (ligaMeta.activeLeagueAdminId) {
      const matched = leagueAdmins.find(
        (a) => a.id === ligaMeta.activeLeagueAdminId && a.ativo
      );
      if (matched) return matched;
    }
    return leagueAdmins.find((a) => a.ativo) ?? null;
  }, [leagueAdmins, ligaMeta.activeLeagueAdminId]);

  const hasCreatedLeagueAdmin = useMemo(
    () => leagueAdmins.some((a) => a.ativo),
    [leagueAdmins]
  );

  const createLeagueAdmin = useCallback(
    async ({
      nome,
      email,
      whatsapp,
      pin,
    }: {
      nome: string;
      email?: string;
      whatsapp?: string;
      pin?: string;
    }): Promise<LeagueAdminRecord> => {
      const cleanNome = nome.trim();
      if (cleanNome.length < 2) {
        throw new Error('Informe o nome completo do Administrador da Liga.');
      }
      const slug = cleanNome
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '.')
        .replace(/^\.+|\.+$/g, '');
      const cleanEmail =
        email && email.trim().includes('@')
          ? email.trim().toLowerCase()
          : `${slug || 'admin.liga'}.${Date.now().toString(36)}@ligafull.local`;

      let createdPerfil: Perfil | null = null;
      const { data, error } = await supabase
        .from('perfis')
        .insert({
          nome: cleanNome,
          email: cleanEmail,
          tipo: 'admin',
          avatar_url: null,
          time_favorito_id: null,
        })
        .select()
        .single();

      if (!error && data) {
        createdPerfil = data as Perfil;
        setPerfis((prev) => [createdPerfil!, ...prev]);
      } else if (error && isRlsError(error.message)) {
        setRlsBlockedWrite(true);
      }

      const recordId = createdPerfil?.id ?? `local-adm-liga-${Date.now()}`;
      let pinHash: string | undefined;
      let pinSalt: string | undefined;
      if (pin && pin.trim().length > 0) {
        pinSalt = generateSalt();
        pinHash = await hashPasswordInMemory(pin.trim(), pinSalt);
      }

      const newRecord: LeagueAdminRecord = {
        id: recordId,
        nome: cleanNome,
        email: cleanEmail,
        whatsapp: whatsapp?.trim() || undefined,
        ativo: true,
        criadoEm: new Date().toISOString(),
        criadoPor: systemAdmin?.nome ?? 'Administrador Geral',
        pinHash,
        pinSalt,
      };

      updateLigaMeta((prev) => ({
        ...prev,
        leagueAdmins: [newRecord, ...(prev.leagueAdmins ?? [])],
        activeLeagueAdminId: newRecord.id,
      }));

      showToast(`Administrador da Liga "${cleanNome}" criado e liberado!`);
      return newRecord;
    },
    [showToast, systemAdmin?.nome, updateLigaMeta]
  );

  const toggleLeagueAdminStatus = useCallback(
    (adminId: string) => {
      updateLigaMeta((prev) => ({
        ...prev,
        leagueAdmins: (prev.leagueAdmins ?? []).map((a) =>
          a.id === adminId ? { ...a, ativo: !a.ativo } : a
        ),
      }));
      showToast('Status do Administrador da Liga atualizado!');
    },
    [showToast, updateLigaMeta]
  );

  const deleteLeagueAdmin = useCallback(
    async (adminId: string) => {
      const target = leagueAdmins.find((a) => a.id === adminId);
      if (isUuid(adminId)) {
        await supabase.from('perfis').delete().eq('id', adminId);
      }
      setPerfis((prev) => prev.filter((p) => p.id !== adminId));
      updateLigaMeta((prev) => {
        const remaining = (prev.leagueAdmins ?? []).filter((a) => a.id !== adminId);
        return {
          ...prev,
          leagueAdmins: remaining,
          activeLeagueAdminId:
            prev.activeLeagueAdminId === adminId
              ? remaining.find((a) => a.ativo)?.id ?? null
              : prev.activeLeagueAdminId,
        };
      });
      if (role === 'admin_liga' && leagueAdmins.filter((a) => a.ativo && a.id !== adminId).length === 0) {
        setRole('torcedor');
      }
      showToast(`Administrador da Liga "${target?.nome ?? ''}" removido.`);
    },
    [leagueAdmins, role, showToast, updateLigaMeta]
  );

  const enterLeagueAdminSession = useCallback(
    async (adminId: string, pin?: string): Promise<boolean> => {
      const target = leagueAdmins.find((a) => a.id === adminId);
      if (!target || !target.ativo) {
        showToast('Este Administrador da Liga está pausado ou não foi encontrado.');
        return false;
      }
      if (target.pinHash && target.pinSalt) {
        const candidate = await hashPasswordInMemory((pin ?? '').trim(), target.pinSalt);
        if (candidate !== target.pinHash) {
          showToast('Senha/PIN incorreto para este Administrador da Liga.');
          return false;
        }
      }
      updateLigaMeta((prev) => ({
        ...prev,
        activeLeagueAdminId: target.id,
      }));
      const admUser: AuthUser = {
        id: target.id,
        perfilId: target.id,
        nome: target.nome,
        email: target.email,
        tipo: 'admin_liga',
        avatar_url: null,
        favoriteTeamIds: [],
        favoriteAthleteIds: [],
      };
      persistUserSession(admUser, 'admin_liga');
      setActiveTab('admin');
      showToast(`Entrou como Administrador da Liga: ${target.nome}`);
      return true;
    },
    [leagueAdmins, persistUserSession, showToast, updateLigaMeta]
  );

  const value = useMemo<LeagueContextValue>(
    () => ({
      role,
      setRole,
      activeTab,
      setActiveTab,
      inspectedSocialAuthor,
      openUserSocialProfile,
      clearInspectedSocialProfile,
      loading,
      seeding,
      usingSampleFallback,
      rlsBlockedWrite,
      dbError,
      toastMessage,
      showToast,
      perfis,
      campeonatos,
      times,
      atletas,
      partidas,
      eventos,
      posts,
      comentariosByPost,
      hasMorePosts,
      loadingMorePosts,
      likedPostIds,
      selectedCampeonatoId,
      setSelectedCampeonatoId,
      selectedPartidaId,
      setSelectedPartidaId,
      sumulaPartidaId,
      setSumulaPartidaId,
      pixPaymentPartidaId,
      setPixPaymentPartidaId,
      clubPixModalTarget,
      setClubPixModalTarget,
      activeTorcedorId,
      setActiveTorcedorId,
      activeTorcedor,
      currentUser,
      authModalOpen,
      authModalMode,
      authModalRegisterCategory,
      authPromptReason,
      pendingPostComposer,
      clearPendingPostComposer,
      openAuthModal,
      closeAuthModal,
      registerUser,
      loginWithCredentials,
      loginWithDemoFan,
      logoutUser,
      requestPasswordRecovery,
      confirmPasswordRecovery,
      toggleCurrentUserTeam,
      updateCurrentUserAvatar,
      userPostIds,
      activeFanIdolIds,
      toggleFavoriteAthlete,
      isFanOfAthlete,
      getAthleteFanCount,
      systemAdmin,
      hasSystemAdmin,
      serverAdminStatusLoaded,
      isInstallerRoute,
      openInstallerRoute,
      exitInstallerRoute,
      installSystemAdmin,
      leagueAdmins,
      activeLeagueAdmin,
      hasCreatedLeagueAdmin,
      createLeagueAdmin,
      toggleLeagueAdminStatus,
      deleteLeagueAdmin,
      enterLeagueAdminSession,
      getTimeById,
      getAtletaById,
      refreshAllData,
      seedUbatubaSampleData,
      loadMorePosts,
      createPost,
      likePost,
      addComment,
      deletePost,
      deleteComment,
      saveSocialAnnouncement,
      togglePinPost,
      deletePerfilByAdmin,
      updateBusinessProfileExtra,
      toggleBusinessVerified,
      saveFeedAlgorithmSettings,
      startMatch,
      recordMatchEvent,
      finishMatch,
      updateAthletePhoto,
      updateFavoriteTeam,
      createTorcedorProfile,
      createChampionship,
      createTeam,
      updateTeamDetails,
      createAthlete,
      updateAthleteDetails,
      deleteAthlete,
      createMatch,
      updateMatchDetails,
      generateChampionshipSchedule,
      saveSumulaSheet,
      toggleTeamTaxaPaga,
      toggleTeamAprovado,
      toggleAthleteSuspenso,
      deleteChampionship,
      createOfficialPerfil,
      updateOfficialDetails,
      resetOfficialAccessPin,
      assignTableOfficialToMatch,
      deleteOfficialPerfil,
      updateOfficialPixKey,
      setMatchOfficialPixPayment,
      markAllMatchOfficialsPixPaid,
      ligaMeta,
      leagueCity,
      leagueName,
      saveLeagueBrandConfig,
      supabaseStatus,
      bootstrappingDb,
      bootstrapSupabaseNow,
      refreshSupabaseStatus,
      mercadoPagoStatus,
      saveLeaguePixConfig,
      confirmClubPixPayment,
      finalizeVerifiedMercadoPagoPayment,
      notifyClubPixSent,
      saveChampionshipFinancials,
      toggleClubFinePaid,
      toggleClubRoundFinePaid,
      generateClubAccessToken,
      activeClubPortalToken,
      openClubPortal,
      exitClubPortal,
      resolveClubByToken,
      addTechnicalStaff,
      updateTechnicalStaff,
      deleteTechnicalStaff,
    }),
    [
      role,
      activeTab,
      setActiveTab,
      inspectedSocialAuthor,
      openUserSocialProfile,
      clearInspectedSocialProfile,
      loading,
      seeding,
      usingSampleFallback,
      rlsBlockedWrite,
      dbError,
      toastMessage,
      showToast,
      perfis,
      campeonatos,
      times,
      atletas,
      partidas,
      eventos,
      posts,
      comentariosByPost,
      hasMorePosts,
      loadingMorePosts,
      likedPostIds,
      selectedCampeonatoId,
      selectedPartidaId,
      sumulaPartidaId,
      pixPaymentPartidaId,
      clubPixModalTarget,
      activeTorcedorId,
      activeTorcedor,
      currentUser,
      authModalOpen,
      authModalMode,
      authModalRegisterCategory,
      authPromptReason,
      pendingPostComposer,
      clearPendingPostComposer,
      openAuthModal,
      closeAuthModal,
      registerUser,
      loginWithCredentials,
      loginWithDemoFan,
      logoutUser,
      requestPasswordRecovery,
      confirmPasswordRecovery,
      toggleCurrentUserTeam,
      updateCurrentUserAvatar,
      userPostIds,
      activeFanIdolIds,
      toggleFavoriteAthlete,
      isFanOfAthlete,
      getAthleteFanCount,
      systemAdmin,
      hasSystemAdmin,
      serverAdminStatusLoaded,
      isInstallerRoute,
      openInstallerRoute,
      exitInstallerRoute,
      installSystemAdmin,
      leagueAdmins,
      activeLeagueAdmin,
      hasCreatedLeagueAdmin,
      createLeagueAdmin,
      toggleLeagueAdminStatus,
      deleteLeagueAdmin,
      enterLeagueAdminSession,
      getTimeById,
      getAtletaById,
      refreshAllData,
      seedUbatubaSampleData,
      loadMorePosts,
      createPost,
      likePost,
      addComment,
      deletePost,
      deleteComment,
      saveSocialAnnouncement,
      togglePinPost,
      deletePerfilByAdmin,
      updateBusinessProfileExtra,
      toggleBusinessVerified,
      saveFeedAlgorithmSettings,
      startMatch,
      recordMatchEvent,
      finishMatch,
      updateAthletePhoto,
      updateFavoriteTeam,
      createTorcedorProfile,
      createChampionship,
      createTeam,
      updateTeamDetails,
      createAthlete,
      updateAthleteDetails,
      deleteAthlete,
      createMatch,
      updateMatchDetails,
      generateChampionshipSchedule,
      saveSumulaSheet,
      toggleTeamTaxaPaga,
      toggleTeamAprovado,
      toggleAthleteSuspenso,
      deleteChampionship,
      createOfficialPerfil,
      updateOfficialDetails,
      resetOfficialAccessPin,
      assignTableOfficialToMatch,
      deleteOfficialPerfil,
      updateOfficialPixKey,
      setMatchOfficialPixPayment,
      markAllMatchOfficialsPixPaid,
      ligaMeta,
      leagueCity,
      leagueName,
      saveLeagueBrandConfig,
      supabaseStatus,
      bootstrappingDb,
      bootstrapSupabaseNow,
      refreshSupabaseStatus,
      mercadoPagoStatus,
      saveLeaguePixConfig,
      confirmClubPixPayment,
      finalizeVerifiedMercadoPagoPayment,
      notifyClubPixSent,
      saveChampionshipFinancials,
      toggleClubFinePaid,
      toggleClubRoundFinePaid,
      generateClubAccessToken,
      activeClubPortalToken,
      openClubPortal,
      exitClubPortal,
      resolveClubByToken,
      addTechnicalStaff,
      updateTechnicalStaff,
      deleteTechnicalStaff,
    ]
  );

  return <LeagueContext.Provider value={value}>{children}</LeagueContext.Provider>;
}

export function useLeague() {
  const ctx = useContext(LeagueContext);
  if (!ctx) {
    throw new Error('useLeague must be used inside LeagueProvider');
  }
  return ctx;
}
