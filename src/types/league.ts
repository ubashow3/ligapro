export type UserRole =
  | 'torcedor'
  | 'mesario'
  | 'admin_liga'
  | 'admin_sistema';

export type ActiveTab = 'feed' | 'campeonatos' | 'sumula' | 'perfil' | 'admin';

export type MatchStatus = 'agendado' | 'ao_vivo' | 'encerrado';

export type MatchEventType =
  | 'gol'
  | 'assistencia'
  | 'cartao_amarelo'
  | 'cartao_vermelho';

export interface Perfil {
  id: string;
  nome: string;
  email: string;
  tipo: string;
  avatar_url: string | null;
  time_favorito_id: string | null;
}

export interface AuthUser {
  id: string;
  perfilId: string;
  nome: string;
  email: string;
  tipo: UserRole;
  avatar_url: string | null;
  favoriteTeamIds: string[];
  favoriteAthleteIds: string[];
}

export interface Campeonato {
  id: string;
  nome: string;
  temporada: string;
  formato: string;
  status: string;
}

export interface Time {
  id: string;
  campeonato_id: string | null;
  nome: string;
  sigla: string;
  escudo_url: string | null;
  aprovado: boolean;
  taxa_paga: boolean;
  pontos: number;
  jogos: number;
  vitorias: number;
  empates: number;
  derrotas: number;
  gols_pro: number;
  gols_contra: number;
}

export interface Atleta {
  id: string;
  perfil_id: string | null;
  time_id: string | null;
  nome: string;
  numero_camisa: number;
  posicao: string;
  foto_url: string | null;
  gols: number;
  assistencias: number;
  cartoes_amarelos: number;
  cartoes_vermelhos: number;
  suspenso: boolean;
  craque_jogo: number;
}

export interface Partida {
  id: string;
  campeonato_id: string | null;
  rodada: number;
  time_casa_id: string;
  time_fora_id: string;
  gols_casa: number;
  gols_fora: number;
  data_hora: string | null;
  local_campo: string | null;
  status: MatchStatus | string;
}

export interface EventoPartida {
  id: string;
  partida_id: string;
  atleta_id: string | null;
  time_id: string | null;
  tipo: MatchEventType | string;
  minuto: number;
}

export interface Post {
  id: string;
  autor_nome: string;
  autor_tipo: string;
  conteudo: string;
  imagem_url: string | null;
  curtidas: number;
  criado_em: string;
}

export interface Comentario {
  id: string;
  post_id: string;
  autor_nome: string;
  texto: string;
  criado_em: string;
}

export interface ChampionshipFinancials {
  refereeFee: number;
  assistantFee: number;
  tableOfficialFee: number;
  fieldFee: number;
  yellowCardFine: number;
  redCardFine: number;
  playerRegistrationDeadline: string;
}

export interface TechnicalStaffMember {
  id: string;
  timeId: string;
  nome: string;
  cargo: string;
}

export interface ClubExtra {
  whatsapp?: string;
}

export interface AthleteExtra {
  apelido?: string;
  cpf?: string;
  dataNascimento?: string;
}

export interface OfficialExtra {
  apelido?: string;
  cpf?: string;
  contaBancaria?: string;
  funcao?: 'Árbitro' | 'Assistente' | 'Mesário';
  loginEmail?: string;
  pinHash?: string;
  pinSalt?: string;
}

export interface MatchExtra {
  refereeId?: string;
  assistant1Id?: string;
  assistant2Id?: string;
  tableOfficialId?: string;
  lineupNumbers?: Record<string, number>;
}

export type MatchOfficialSlot =
  | 'referee'
  | 'assistant1'
  | 'assistant2'
  | 'tableOfficial';

export interface MatchOfficialPaymentRecord {
  paid: boolean;
  paidAt?: string;
  paidBy?: string;
  amount?: number;
  pixKeySnapshot?: string;
}

export type MatchPaymentsMap = Partial<
  Record<MatchOfficialSlot, MatchOfficialPaymentRecord>
>;

export interface SystemAdminRecord {
  id: string;
  nome: string;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  installedAt: string;
}

export interface LeagueAdminRecord {
  id: string;
  nome: string;
  email: string;
  whatsapp?: string;
  ativo: boolean;
  criadoEm: string;
  criadoPor: string;
  pinHash?: string;
  pinSalt?: string;
}

export interface ChampGroupStructure {
  numGroups: number;
  groupPlayType: FixtureConfig['groupPlayType'];
  playoffs: boolean;
  playoffTeamsPerGroup: number;
  groupNames: string[];
  groupByTeamId: Record<string, string>;
}

export interface BusinessProfileExtra {
  nomeFantasia: string;
  segmento: string;
  cidade?: string;
  whatsapp?: string;
  instagram?: string;
  siteUrl?: string;
  promocaoDestaque?: string;
  verificado?: boolean;
  criadoEm?: string;
}

export interface FeedAlgorithmSettings {
  boostResenhas: boolean;
  adFrequencyPosts: number;
  businessCalloutHeadline?: string;
}

export interface LigaFullMetadata {
  financialsByChamp: Record<string, ChampionshipFinancials>;
  clubExtraById: Record<string, ClubExtra>;
  athleteExtraById: Record<string, AthleteExtra>;
  staffByClubId: Record<string, TechnicalStaffMember[]>;
  officialExtraByPerfilId: Record<string, OfficialExtra>;
  matchExtraById: Record<string, MatchExtra>;
  matchOfficialPaymentsByMatchId?: Record<string, MatchPaymentsMap>;
  finePaidByClubChamp: Record<string, boolean>;
  finePaidByClubRound?: Record<string, boolean>;
  clubPixClaimsByKey?: Record<
    string,
    { claimedAt: string; mode: 'all' | 'taxa' | 'multas'; amount: number }
  >;
  leaguePixKey?: string;
  leaguePixReceiverName?: string;
  leaguePixCity?: string;
  leagueCity?: string;
  leagueName?: string;
  clubAdminTokens?: Record<string, string>;
  systemAdmin?: SystemAdminRecord | null;
  leagueAdmins?: LeagueAdminRecord[];
  activeLeagueAdminId?: string | null;
  fanIdolsByUserId?: Record<string, string[]>;
  businessExtraByPerfilId?: Record<string, BusinessProfileExtra>;
  feedAlgorithmSettings?: FeedAlgorithmSettings;
  socialAnnouncement?: string;
  pinnedPostId?: string | null;
  groupsByChampId?: Record<string, ChampGroupStructure>;
}

export interface FixtureConfig {
  format: 'ROUND_ROBIN' | 'GROUP_STAGE';
  turns: 1 | 2;
  numGroups: number;
  groupPlayType: 'WITHIN_GROUP' | 'CROSS_GROUP_SEQUENTIAL' | 'CROSS_GROUP_REVERSE';
  playoffs: boolean;
  playoffTeamsPerGroup: number;
  startDate?: string;
}
