import React, { useMemo } from 'react';
import {
  Award,
  BadgeCheck,
  Calendar,
  CreditCard,
  FileBadge2,
  ShieldAlert,
  ShieldCheck,
  Star,
  Trophy,
  User,
  Users,
  X,
} from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import {
  formatCPF,
  getPlayerSuspensionStatus,
  getTeamRecentResults,
  sortStandingsTeams,
} from '../lib/ligaFullUtils';
import { ResilientImage } from './ResilientImage';
import { TeamCrest } from './TeamCrest';

function formatBirthDateWithAge(raw?: string): string {
  if (!raw || !raw.trim()) return 'Não informada';
  const trimmed = raw.trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  let year: number;
  let month: number;
  let day: number;

  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else {
    const dt = new Date(trimmed);
    if (Number.isNaN(dt.getTime())) return trimmed;
    year = dt.getFullYear();
    month = dt.getMonth() + 1;
    day = dt.getDate();
  }

  const formatted = `${String(day).padStart(2, '0')}/${String(month).padStart(
    2,
    '0'
  )}/${year}`;

  const now = new Date();
  let age = now.getFullYear() - year;
  const mDiff = now.getMonth() + 1 - month;
  if (mDiff < 0 || (mDiff === 0 && now.getDate() < day)) {
    age -= 1;
  }

  if (age >= 0 && age <= 110) {
    return `${formatted} (${age} anos)`;
  }
  return formatted;
}

interface AthleteDetailModalProps {
  atletaId: string | null;
  onClose: () => void;
  onOpenClub?: (clubId: string) => void;
  showRegistrationDocs?: boolean;
  matchShirtNumber?: string | number | null;
  matchId?: string;
}

export const AthleteDetailModal: React.FC<AthleteDetailModalProps> = ({
  atletaId,
  onClose,
  onOpenClub,
  showRegistrationDocs = false,
  matchShirtNumber,
  matchId,
}) => {
  const {
    campeonatos,
    times,
    partidas,
    eventos,
    ligaMeta,
    getAtletaById,
    getTimeById,
    isFanOfAthlete,
    toggleFavoriteAthlete,
    getAthleteFanCount,
  } = useLeague();

  const atleta = atletaId ? getAtletaById(atletaId) : undefined;
  const club = atleta ? getTimeById(atleta.time_id) : undefined;
  const extra = atleta ? ligaMeta.athleteExtraById[atleta.id] : undefined;

  const champ = useMemo(() => {
    if (matchId) {
      const m = partidas.find((p) => p.id === matchId);
      if (m?.campeonato_id) {
        return campeonatos.find((c) => c.id === m.campeonato_id);
      }
    }
    if (club?.campeonato_id) {
      return campeonatos.find((c) => c.id === club.campeonato_id);
    }
    return campeonatos[0];
  }, [campeonatos, club?.campeonato_id, matchId, partidas]);

  const champMatches = useMemo(
    () =>
      champ
        ? partidas.filter((p) => !p.campeonato_id || p.campeonato_id === champ.id)
        : partidas,
    [champ, partidas]
  );

  const clubStandingPosition = useMemo(() => {
    if (!club) return null;
    const champTeams = champ
      ? times.filter((t) => !t.campeonato_id || t.campeonato_id === champ.id)
      : times;
    const sorted = sortStandingsTeams(champTeams);
    const idx = sorted.findIndex((t) => t.id === club.id);
    return idx >= 0 ? idx + 1 : null;
  }, [champ, club, times]);

  if (!atletaId || !atleta) return null;

  const suspension = getPlayerSuspensionStatus(
    atleta.id,
    champMatches,
    eventos,
    atleta.suspenso
  );
  const isFan = isFanOfAthlete(atleta.id);
  const fanCount = getAthleteFanCount(atleta.id);
  const staffList = club ? ligaMeta.staffByClubId[club.id] ?? [] : [];
  const coach = staffList.find((s) => s.cargo.toLowerCase().includes('técnic'));
  const displayName = extra?.apelido || atleta.nome;
  const normalizedMatchShirt =
    matchShirtNumber !== undefined &&
    matchShirtNumber !== null &&
    String(matchShirtNumber).trim() !== ''
      ? String(matchShirtNumber).trim()
      : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Detalhes do atleta ${displayName}`}
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl bg-[#101713] border border-white/15 rounded-t-3xl sm:rounded-3xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-[#22c55e]">
              {showRegistrationDocs
                ? 'Conferência de Atleta · Dados de Inscrição'
                : 'Ficha do Atleta e Clube'}
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white truncate">
              {displayName}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] min-w-[42px] rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Fechar detalhes do atleta"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto space-y-5">
          {/* Top Identity Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#0B100D] border border-white/10 rounded-2xl p-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-20 h-20 rounded-2xl overflow-hidden bg-[#101713] border border-[#22c55e]/35 flex items-center justify-center shrink-0">
                {atleta.foto_url ? (
                  <ResilientImage
                    src={atleta.foto_url}
                    alt={atleta.nome}
                    className="w-full h-full object-cover"
                    fallbackLabel={displayName}
                  />
                ) : (
                  <span className="font-display text-2xl font-extrabold text-[#22c55e]">
                    {displayName.slice(0, 2).toUpperCase()}
                  </span>
                )}
              </div>

              <div className="min-w-0 space-y-1">
                <h3 className="text-base sm:text-lg font-bold text-white leading-tight">
                  {atleta.nome}
                </h3>
                {extra?.apelido && extra.apelido !== atleta.nome && (
                  <p className="text-xs text-amber-300 font-semibold">
                    Apelido: {extra.apelido}
                  </p>
                )}
                <p className="text-xs text-slate-300 flex flex-wrap items-center gap-1.5">
                  <span>{atleta.posicao}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num text-slate-300">
                    ID: {atleta.id}
                  </span>
                  {normalizedMatchShirt && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#22c55e] font-bold">
                        Camisa Nº {normalizedMatchShirt} (súmula)
                      </span>
                    </>
                  )}
                </p>

                <div className="pt-1">
                  {suspension.isSuspended ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500/20 border border-rose-500/40 text-[11px] font-bold text-rose-300">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {suspension.suspensionRound
                          ? `SUSPENSO (${suspension.suspensionRound}ª Rodada)`
                          : 'SUSPENSO PARA JOGO'}
                      </span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#22c55e]/15 border border-[#22c55e]/35 text-[11px] font-bold text-[#22c55e]">
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>APTO PARA JOGAR</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            {!showRegistrationDocs && (
              <button
                type="button"
                onClick={() => toggleFavoriteAthlete(atleta.id)}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                  isFan
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-white/10 text-white hover:bg-white/15'
                }`}
              >
                <Star className={`w-3.5 h-3.5 ${isFan ? 'fill-slate-950' : ''}`} />
                <span>
                  {isFan ? 'Sou Fã' : 'Virar Fã'} ({fanCount})
                </span>
              </button>
            )}
          </div>

          {/* Registration Data for Mesário / League Admin Verification */}
          {showRegistrationDocs && (
            <section className="bg-[#0B100D] border border-[#22c55e]/35 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#22c55e] flex items-center gap-1.5">
                  <FileBadge2 className="w-4 h-4 shrink-0" />
                  <span>Dados de Inscrição (Conferência do Mesário)</span>
                </h3>
                {club && (
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                      club.aprovado
                        ? 'bg-[#22c55e]/15 text-[#22c55e]'
                        : 'bg-amber-400/15 text-amber-300'
                    }`}
                  >
                    {club.aprovado ? 'Clube Aprovado' : 'Clube Pendente'}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-[#101713] border border-white/10">
                  <p className="text-[11px] text-slate-400 flex items-center gap-1">
                    <User className="w-3 h-3 text-[#22c55e]" />
                    <span>Nome Completo</span>
                  </p>
                  <p className="text-sm font-bold text-white mt-0.5">{atleta.nome}</p>
                </div>

                <div className="p-3 rounded-xl bg-[#101713] border border-white/10">
                  <p className="text-[11px] text-slate-400 flex items-center gap-1">
                    <BadgeCheck className="w-3 h-3 text-[#22c55e]" />
                    <span>ID do Jogador</span>
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-[#22c55e] font-mono-num break-all mt-0.5">
                    {atleta.id}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-[#101713] border border-white/10">
                  <p className="text-[11px] text-slate-400 flex items-center gap-1">
                    <CreditCard className="w-3 h-3 text-[#22c55e]" />
                    <span>CPF</span>
                  </p>
                  <p className="text-sm font-bold text-white font-mono-num mt-0.5">
                    {extra?.cpf ? formatCPF(extra.cpf) : 'Não informado'}
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-[#101713] border border-white/10">
                  <p className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-[#22c55e]" />
                    <span>Data de Nascimento</span>
                  </p>
                  <p className="text-sm font-bold text-white mt-0.5">
                    {formatBirthDateWithAge(extra?.dataNascimento)}
                  </p>
                </div>

                <div className="sm:col-span-2 p-3 rounded-xl bg-[#101713] border border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] text-slate-400">Posição no Cadastro</p>
                    <p className="text-sm font-bold text-white mt-0.5">
                      {atleta.posicao}
                    </p>
                  </div>
                  <div className="sm:text-right">
                    <p className="text-[11px] text-slate-400">Camisa na Súmula (neste jogo)</p>
                    <p className="text-sm font-bold text-white mt-0.5">
                      {normalizedMatchShirt
                        ? `Nº ${normalizedMatchShirt}`
                        : 'Não preenchida na súmula'}
                    </p>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Season Stats */}
          <section className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Estatísticas do Atleta no Campeonato
            </h3>
            <div className="grid grid-cols-4 gap-2 text-center">
              <div className="p-3 rounded-xl bg-[#0B100D] border border-white/10">
                <p className="font-display text-2xl font-extrabold text-[#22c55e] tabular-nums">
                  {atleta.gols}
                </p>
                <p className="text-[11px] text-slate-400">Gols</p>
              </div>
              <div className="p-3 rounded-xl bg-[#0B100D] border border-white/10">
                <p className="font-display text-2xl font-extrabold text-white tabular-nums">
                  {atleta.assistencias}
                </p>
                <p className="text-[11px] text-slate-400">Assist.</p>
              </div>
              <div className="p-3 rounded-xl bg-[#0B100D] border border-white/10">
                <p className="font-display text-2xl font-extrabold text-amber-300 tabular-nums">
                  {atleta.cartoes_amarelos}
                </p>
                <p className="text-[11px] text-slate-400">Amarelos</p>
              </div>
              <div className="p-3 rounded-xl bg-[#0B100D] border border-white/10">
                <p className="font-display text-2xl font-extrabold text-rose-400 tabular-nums">
                  {atleta.cartoes_vermelhos}
                </p>
                <p className="text-[11px] text-slate-400">Vermelhos</p>
              </div>
            </div>

            {suspension.cardHistory.length > 0 && (
              <div className="p-3 rounded-xl bg-[#0B100D] border border-white/10 flex flex-wrap items-center gap-2 text-xs text-slate-300">
                <span className="font-semibold text-slate-400">Histórico de cartões:</span>
                {suspension.cardHistory.map((ch, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#101713] border border-white/10 text-[11px]"
                  >
                    <span
                      className={`w-2 h-3 rounded-[2px] inline-block ${
                        ch.tipo === 'cartao_amarelo' ? 'bg-amber-400' : 'bg-rose-500'
                      }`}
                    />
                    <span>{ch.rodada}ª Rodada</span>
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* Club Information (Both Athlete & Club Details) */}
          {club && (
            <section className="bg-[#0B100D] border border-white/10 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <TeamCrest team={club} size="md" />
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#22c55e]">
                      Clube do Atleta
                    </p>
                    <h3 className="text-base font-bold text-white truncate">
                      {club.nome}{' '}
                      <span className="text-xs font-mono-num text-slate-400">
                        ({club.sigla})
                      </span>
                    </h3>
                    <p className="text-xs text-slate-400 truncate">
                      {champ?.nome ?? 'Campeonato da Liga'}
                      {clubStandingPosition ? ` · ${clubStandingPosition}º lugar` : ''}
                      {coach ? ` · Téc. ${coach.nome}` : ''}
                    </p>
                  </div>
                </div>

                {onOpenClub && (
                  <button
                    type="button"
                    onClick={() => onOpenClub(club.id)}
                    className="min-h-[36px] px-3 rounded-xl bg-[#22c55e]/15 border border-[#22c55e]/40 hover:bg-[#22c55e]/25 text-xs font-bold text-[#22c55e] shrink-0 cursor-pointer"
                  >
                    Ver Clube e Elenco
                  </button>
                )}
              </div>

              <div className="grid grid-cols-5 gap-2 pt-2 border-t border-white/10 text-center text-xs">
                <div className="p-2 rounded-xl bg-[#101713]">
                  <p className="font-display text-lg font-extrabold text-[#22c55e] tabular-nums">
                    {club.pontos}
                  </p>
                  <p className="text-[10px] text-slate-400">Pts</p>
                </div>
                <div className="p-2 rounded-xl bg-[#101713]">
                  <p className="font-display text-lg font-extrabold text-white tabular-nums">
                    {club.jogos}
                  </p>
                  <p className="text-[10px] text-slate-400">Jogos</p>
                </div>
                <div className="p-2 rounded-xl bg-[#101713]">
                  <p className="font-display text-lg font-extrabold text-white tabular-nums">
                    {club.vitorias}
                  </p>
                  <p className="text-[10px] text-slate-400">Vitórias</p>
                </div>
                <div className="p-2 rounded-xl bg-[#101713]">
                  <p className="font-display text-lg font-extrabold text-white tabular-nums">
                    {club.empates}/{club.derrotas}
                  </p>
                  <p className="text-[10px] text-slate-400">E / D</p>
                </div>
                <div className="p-2 rounded-xl bg-[#101713]">
                  <p className="font-display text-lg font-extrabold text-white tabular-nums">
                    {club.gols_pro - club.gols_contra >= 0 ? '+' : ''}
                    {club.gols_pro - club.gols_contra}
                  </p>
                  <p className="text-[10px] text-slate-400">SG</p>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};

interface ClubDetailModalProps {
  clubId: string | null;
  onClose: () => void;
  onSelectAthlete?: (atletaId: string) => void;
  onManageFavorites?: () => void;
}

export const ClubDetailModal: React.FC<ClubDetailModalProps> = ({
  clubId,
  onClose,
  onSelectAthlete,
  onManageFavorites,
}) => {
  const {
    campeonatos,
    times,
    atletas,
    partidas,
    eventos,
    ligaMeta,
    getTimeById,
    isFanOfAthlete,
    getAthleteFanCount,
  } = useLeague();

  const club = clubId ? getTimeById(clubId) : undefined;

  const champ = useMemo(() => {
    if (!club) return undefined;
    return club.campeonato_id
      ? campeonatos.find((c) => c.id === club.campeonato_id) ?? campeonatos[0]
      : campeonatos[0];
  }, [campeonatos, club]);

  const champMatches = useMemo(
    () =>
      champ
        ? partidas.filter((p) => !p.campeonato_id || p.campeonato_id === champ.id)
        : partidas,
    [champ, partidas]
  );

  const standingPosition = useMemo(() => {
    if (!club) return null;
    const champTeams = champ
      ? times.filter((t) => !t.campeonato_id || t.campeonato_id === champ.id)
      : times;
    const sorted = sortStandingsTeams(champTeams);
    const idx = sorted.findIndex((t) => t.id === club.id);
    return idx >= 0 ? idx + 1 : null;
  }, [champ, club, times]);

  const roster = useMemo(
    () =>
      club
        ? atletas
            .filter((a) => a.time_id === club.id)
            .sort((a, b) => b.gols - a.gols || a.nome.localeCompare(b.nome))
        : [],
    [atletas, club]
  );

  if (!clubId || !club) return null;

  const staffList = ligaMeta.staffByClubId[club.id] ?? [];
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

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Detalhes do clube ${club.nome}`}
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl bg-[#101713] border border-white/15 rounded-t-3xl sm:rounded-3xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <TeamCrest team={club} size="md" />
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wider text-[#22c55e]">
                Detalhes do Clube e Elenco
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white truncate">
                {club.nome}{' '}
                <span className="text-sm font-mono-num text-slate-400">
                  ({club.sigla})
                </span>
              </h2>
              <p className="text-xs text-slate-400 truncate">
                {champ?.nome ?? 'Campeonato da Liga'}
                {standingPosition ? ` · ${standingPosition}º lugar` : ''} ·{' '}
                {roster.length} atleta(s)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] min-w-[42px] rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Fechar detalhes do clube"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5">
          {/* Standings & Performance Stats */}
          <section className="space-y-3">
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
              <div className="p-2.5 rounded-xl bg-[#0B100D] border border-white/10">
                <p className="font-display text-xl font-extrabold text-[#22c55e] tabular-nums">
                  {club.pontos}
                </p>
                <p className="text-[11px] text-slate-400">Pontos</p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0B100D] border border-white/10">
                <p className="font-display text-xl font-extrabold text-white tabular-nums">
                  {club.jogos}
                </p>
                <p className="text-[11px] text-slate-400">Jogos</p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0B100D] border border-white/10">
                <p className="font-display text-xl font-extrabold text-white tabular-nums">
                  {club.vitorias}
                </p>
                <p className="text-[11px] text-slate-400">Vitórias</p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0B100D] border border-white/10">
                <p className="font-display text-xl font-extrabold text-white tabular-nums">
                  {club.empates}
                </p>
                <p className="text-[11px] text-slate-400">Empates</p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0B100D] border border-white/10">
                <p className="font-display text-xl font-extrabold text-white tabular-nums">
                  {club.derrotas}
                </p>
                <p className="text-[11px] text-slate-400">Derrotas</p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0B100D] border border-white/10">
                <p className="font-display text-xl font-extrabold text-white tabular-nums">
                  {club.gols_pro}:{club.gols_contra}
                </p>
                <p className="text-[11px] text-slate-400">Gols (GP:GC)</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-[#0B100D] border border-white/10 flex items-center justify-between gap-2">
                <span className="text-slate-400 font-semibold flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5 text-[#22c55e]" />
                  Últimos 5 jogos
                </span>
                <div className="flex items-center gap-1">
                  {recentResults.length === 0 ? (
                    <span className="text-slate-500">Sem jogos encerrados</span>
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

              <div className="p-3 rounded-xl bg-[#0B100D] border border-white/10 flex items-center justify-between gap-2">
                <span className="text-slate-400 font-semibold">
                  {nextMatch ? 'Próximo Jogo' : 'Último Resultado'}
                </span>
                {nextMatch ? (
                  <span className="font-bold text-white truncate">
                    R{nextMatch.rodada} ·{' '}
                    {getTimeById(nextMatch.time_casa_id)?.sigla} vs{' '}
                    {getTimeById(nextMatch.time_fora_id)?.sigla}
                  </span>
                ) : lastMatch ? (
                  <span className="font-bold text-white truncate">
                    {getTimeById(lastMatch.time_casa_id)?.sigla}{' '}
                    <span className="text-[#22c55e]">
                      {lastMatch.gols_casa}x{lastMatch.gols_fora}
                    </span>{' '}
                    {getTimeById(lastMatch.time_fora_id)?.sigla}
                  </span>
                ) : (
                  <span className="text-slate-500">A definir</span>
                )}
              </div>
            </div>
          </section>

          {/* Technical Staff */}
          {staffList.length > 0 && (
            <section className="bg-[#0B100D] border border-white/10 rounded-2xl p-4 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-[#22c55e]" />
                <span>Comissão Técnica</span>
              </h3>
              <div className="flex flex-wrap gap-2">
                {staffList.map((member) => (
                  <span
                    key={member.id}
                    className="px-3 py-1.5 rounded-xl bg-[#101713] border border-white/10 text-xs text-slate-200"
                  >
                    <strong className="text-white">{member.cargo}:</strong> {member.nome}
                  </span>
                ))}
              </div>
            </section>
          )}

          {/* Club Athletes Roster */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#22c55e]" />
                <span>Atletas do Clube ({roster.length})</span>
              </h3>
              {onSelectAthlete && roster.length > 0 && (
                <span className="text-[11px] text-slate-400">
                  Toque em um atleta para ver os detalhes
                </span>
              )}
            </div>

            {roster.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-6 bg-[#0B100D] border border-white/10 rounded-2xl">
                Nenhum atleta cadastrado neste clube ainda.
              </p>
            ) : (
              <div className="divide-y divide-white/5 bg-[#0B100D] border border-white/10 rounded-2xl overflow-hidden">
                {roster.map((a) => {
                  const extra = ligaMeta.athleteExtraById[a.id];
                  const susp = getPlayerSuspensionStatus(
                    a.id,
                    champMatches,
                    eventos,
                    a.suspenso
                  );
                  const fanCount = getAthleteFanCount(a.id);
                  const isFan = isFanOfAthlete(a.id);

                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => onSelectAthlete?.(a.id)}
                      className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/[0.03] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {a.foto_url ? (
                          <ResilientImage
                            src={a.foto_url}
                            alt={a.nome}
                            className="w-10 h-10 rounded-full object-cover shrink-0 border border-white/10"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-white/10 border border-white/10 flex items-center justify-center text-xs font-bold text-slate-200 shrink-0">
                            {(extra?.apelido || a.nome).slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="text-sm font-bold text-white truncate">
                              {extra?.apelido || a.nome}
                            </p>
                            {susp.isSuspended && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px] font-bold">
                                SUSPENSO
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-400 truncate tabular-nums">
                            {a.posicao} · {a.gols} gol(s) · {a.assistencias} assist. ·{' '}
                            {a.cartoes_amarelos} AM / {a.cartoes_vermelhos} VM
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 text-xs">
                        {fanCount > 0 && (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg ${
                              isFan
                                ? 'bg-amber-400/20 text-amber-200'
                                : 'bg-white/5 text-slate-300'
                            }`}
                          >
                            <Star
                              className={`w-3 h-3 ${
                                isFan ? 'fill-amber-300 text-amber-300' : 'text-amber-300'
                              }`}
                            />
                            <span className="tabular-nums font-semibold">{fanCount}</span>
                          </span>
                        )}
                        <span className="text-[11px] font-semibold text-[#22c55e]">
                          Detalhes
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {onManageFavorites && (
          <div className="px-5 py-3.5 border-t border-white/10 bg-[#0B100D] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onManageFavorites}
              className="min-h-[40px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white cursor-pointer"
            >
              Trocar Time do Coração / Gerenciar Ídolos
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
