import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  MapPin,
  QrCode,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import {
  canUserEditMatchSumula,
  DEFAULT_FINANCIALS,
  formatCurrencyBRL,
  getPlayerSuspensionStatus,
  isMatchOfficialRole,
} from '../lib/ligaFullUtils';
import { buildMatchPaymentBreakdown } from '../lib/pixUtils';
import { TeamCrest } from './TeamCrest';

function formatDateTimeLine(iso: string | null): string {
  if (!iso) return 'Data e horário a definir';
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return 'Data a definir';
    return dt.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Data a definir';
  }
}

export const MatchDetailModal: React.FC = () => {
  const {
    role,
    currentUser,
    selectedPartidaId,
    setSelectedPartidaId,
    setSumulaPartidaId,
    setPixPaymentPartidaId,
    setActiveTab,
    partidas,
    atletas,
    eventos,
    perfis,
    ligaMeta,
    getTimeById,
    getAtletaById,
  } = useLeague();

  const [tab, setTab] = useState<'timeline' | 'lineups'>('timeline');

  const partida = partidas.find((p) => p.id === selectedPartidaId);

  const champMatches = useMemo(
    () =>
      partida?.campeonato_id
        ? partidas.filter((p) => p.campeonato_id === partida.campeonato_id)
        : partidas,
    [partida?.campeonato_id, partidas]
  );

  if (!selectedPartidaId || !partida) return null;

  const homeTeam = getTimeById(partida.time_casa_id);
  const awayTeam = getTimeById(partida.time_fora_id);
  const homeRoster = atletas.filter((a) => a.time_id === partida.time_casa_id);
  const awayRoster = atletas.filter((a) => a.time_id === partida.time_fora_id);
  const matchEvents = eventos
    .filter((ev) => ev.partida_id === partida.id)
    .sort((a, b) => a.minuto - b.minuto);

  const matchExtra = ligaMeta.matchExtraById[partida.id];
  const lineupNumbers = matchExtra?.lineupNumbers ?? {};
  const resolveOfficialName = (id?: string) =>
    id ? perfis.find((p) => p.id === id)?.nome : undefined;

  const refereeName = resolveOfficialName(matchExtra?.refereeId);
  const assistant1Name = resolveOfficialName(matchExtra?.assistant1Id);
  const assistant2Name = resolveOfficialName(matchExtra?.assistant2Id);
  const tableOfficialName = resolveOfficialName(matchExtra?.tableOfficialId);
  const hasAnyOfficial = Boolean(
    refereeName || assistant1Name || assistant2Name || tableOfficialName
  );

  const statusLabel =
    partida.status === 'ao_vivo'
      ? 'Ao Vivo'
      : partida.status === 'encerrado'
      ? 'Súmula Fechada'
      : 'Agendado';

  const canEditThisSumula = canUserEditMatchSumula(
    role,
    currentUser?.perfilId,
    partida.id,
    ligaMeta.matchExtraById
  );
  const canOpenSumula = canEditThisSumula || role === 'mesario';
  const showPixLink =
    partida.status === 'encerrado' && isMatchOfficialRole(role);
  const matchFinancials =
    (partida.campeonato_id
      ? ligaMeta.financialsByChamp[partida.campeonato_id]
      : undefined) ?? DEFAULT_FINANCIALS;
  const pixSummary = showPixLink
    ? buildMatchPaymentBreakdown({
        partida,
        matchExtra,
        financials: matchFinancials,
        perfis,
        officialExtraByPerfilId: ligaMeta.officialExtraByPerfilId,
        paymentsMap: ligaMeta.matchOfficialPaymentsByMatchId?.[partida.id],
      })
    : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Detalhes da Partida"
    >
      <div className="w-full sm:max-w-2xl bg-[#101713] border border-white/15 rounded-t-3xl sm:rounded-3xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <p
              className={`text-xs font-bold ${
                partida.status === 'ao_vivo'
                  ? 'text-amber-300'
                  : partida.status === 'encerrado'
                  ? 'text-[#22c55e]'
                  : 'text-slate-400'
              }`}
            >
              {statusLabel} · Rodada {partida.rodada}
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#22c55e] shrink-0" />
                <span className="truncate">{partida.local_campo ?? 'A definir'}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#22c55e] shrink-0" />
                <span>{formatDateTimeLine(partida.data_hora)}</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canOpenSumula && (
              <button
                type="button"
                onClick={() => {
                  setSumulaPartidaId(partida.id);
                  setSelectedPartidaId(null);
                  setActiveTab('sumula');
                }}
                className={`min-h-[40px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  canEditThisSumula
                    ? 'bg-[#22c55e]/15 border border-[#22c55e]/35 text-[#22c55e] hover:bg-[#22c55e]/25'
                    : 'bg-white/5 border border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                <ClipboardList className="w-3.5 h-3.5" />
                <span>
                  {canEditThisSumula ? 'Editar Súmula' : 'Ver Súmula (Leitura)'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setSelectedPartidaId(null)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white cursor-pointer"
              aria-label="Fechar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="px-5 py-5 bg-[#0C120F] border-b border-white/10 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex flex-col items-center gap-2 flex-1 min-w-0">
              <TeamCrest team={homeTeam} size="lg" />
              <span className="text-sm font-bold text-white text-center truncate w-full">
                {homeTeam?.nome}
              </span>
            </div>

            <div className="font-display text-5xl font-extrabold text-white tabular-nums px-2 shrink-0">
              {partida.gols_casa} <span className="text-slate-600">:</span>{' '}
              {partida.gols_fora}
            </div>

            <div className="flex flex-col items-center gap-2 flex-1 min-w-0">
              <TeamCrest team={awayTeam} size="lg" />
              <span className="text-sm font-bold text-white text-center truncate w-full">
                {awayTeam?.nome}
              </span>
            </div>
          </div>

          {hasAnyOfficial && (
            <div className="pt-3 border-t border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
              <div className="bg-[#101713] rounded-lg px-2.5 py-1.5">
                <span className="text-slate-500 block">Árbitro</span>
                <span className="text-slate-200 font-semibold truncate block">
                  {refereeName ?? '—'}
                </span>
              </div>
              <div className="bg-[#101713] rounded-lg px-2.5 py-1.5">
                <span className="text-slate-500 block">Assistente 1</span>
                <span className="text-slate-200 font-semibold truncate block">
                  {assistant1Name ?? '—'}
                </span>
              </div>
              <div className="bg-[#101713] rounded-lg px-2.5 py-1.5">
                <span className="text-slate-500 block">Assistente 2</span>
                <span className="text-slate-200 font-semibold truncate block">
                  {assistant2Name ?? '—'}
                </span>
              </div>
              <div className="bg-[#101713] rounded-lg px-2.5 py-1.5">
                <span className="text-slate-500 block">Mesário</span>
                <span className="text-slate-200 font-semibold truncate block">
                  {tableOfficialName ?? '—'}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 pt-2 border-b border-white/10 flex items-center gap-3">
          <button
            type="button"
            onClick={() => setTab('timeline')}
            className={`min-h-[44px] px-2 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              tab === 'timeline'
                ? 'border-[#22c55e] text-[#22c55e]'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            Linha do Tempo ({matchEvents.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('lineups')}
            className={`min-h-[44px] px-2 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              tab === 'lineups'
                ? 'border-[#22c55e] text-[#22c55e]'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            Elencos
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-3">
          {tab === 'timeline' ? (
            <>
              {pixSummary && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPartidaId(null);
                    setPixPaymentPartidaId(partida.id);
                  }}
                  className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                    pixSummary.status === 'paid'
                      ? 'bg-[#112218] border-[#22c55e]/45 hover:border-[#22c55e]'
                      : 'bg-[#0B100D] border-sky-400/35 hover:border-sky-400/70'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {pixSummary.status === 'paid' ? (
                      <CheckCircle2 className="w-4 h-4 text-[#22c55e] shrink-0" />
                    ) : (
                      <QrCode className="w-4 h-4 text-sky-300 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white underline decoration-[#22c55e]/60 underline-offset-2 truncate">
                        Link de Pagamento PIX (Arbitragem e Mesário)
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">
                        Valor no Financeiro: {formatCurrencyBRL(pixSummary.totalAmount)}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 inline-flex items-center gap-1 ${
                      pixSummary.status === 'paid'
                        ? 'bg-[#22c55e] text-slate-950'
                        : pixSummary.status === 'partial'
                        ? 'bg-amber-400/20 text-amber-200'
                        : 'bg-sky-500/20 text-sky-200'
                    }`}
                  >
                    {pixSummary.status === 'paid' && (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>
                      {pixSummary.status === 'paid'
                        ? 'Pago · Pagamento efetuado com sucesso'
                        : pixSummary.status === 'partial'
                        ? pixSummary.statusLabel
                        : 'Gerar QR Code'}
                    </span>
                  </span>
                </button>
              )}

              {matchEvents.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <Clock className="w-8 h-8 text-slate-500 mx-auto" />
                  <p className="text-sm text-slate-400">
                    Nenhum evento registrado na súmula desta partida ainda.
                  </p>
                </div>
              ) : (
              matchEvents.map((ev) => {
                const atleta = getAtletaById(ev.atleta_id);
                const apelido = atleta
                  ? ligaMeta.athleteExtraById[atleta.id]?.apelido
                  : undefined;
                const team = getTimeById(ev.time_id);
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
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#0B100D] border border-white/10"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono-num text-sm font-bold text-[#22c55e] w-9 shrink-0">
                        {ev.minuto}&apos;
                      </span>
                      <TeamCrest team={team} size="xs" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          {matchShirt !== undefined && (
                            <span className="font-mono-num text-xs text-[#22c55e] mr-1.5">
                              Nº {matchShirt}
                            </span>
                          )}
                          {apelido || atleta?.nome || 'Atleta'}{' '}
                          <span className="font-normal text-slate-400">· {label}</span>
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-slate-400 shrink-0">
                      {team?.sigla}
                    </span>
                  </div>
                );
              })
              )}
            </>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { team: homeTeam, roster: homeRoster },
                { team: awayTeam, roster: awayRoster },
              ].map(({ team, roster }) => (
                <div
                  key={team?.id}
                  className="bg-[#0B100D] border border-white/10 rounded-2xl p-4 space-y-2.5"
                >
                  <div className="flex items-center gap-2 pb-2 border-b border-white/10">
                    <TeamCrest team={team} size="sm" />
                    <span className="text-sm font-bold text-white truncate">
                      {team?.nome}
                    </span>
                  </div>
                  {roster.length === 0 ? (
                    <p className="text-xs text-slate-500">Sem atletas vinculados.</p>
                  ) : (
                    roster.map((a) => {
                      const apelido = ligaMeta.athleteExtraById[a.id]?.apelido;
                      const shirt = lineupNumbers[a.id];
                      const suspension = getPlayerSuspensionStatus(
                        a.id,
                        champMatches,
                        eventos,
                        a.suspenso
                      );
                      return (
                        <div
                          key={a.id}
                          className="flex items-center justify-between text-sm py-1 gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              title="Nº da camisa nesta partida"
                              className={`font-mono-num text-xs font-bold w-7 shrink-0 ${
                                shirt !== undefined ? 'text-[#22c55e]' : 'text-slate-500'
                              }`}
                            >
                              {shirt !== undefined ? `#${shirt}` : '—'}
                            </span>
                            <span className="text-slate-200 truncate">
                              {apelido || a.nome}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-slate-400 shrink-0">
                            {suspension.isSuspended && (
                              <span
                                title="Suspenso"
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-500/20 text-[10px] font-bold text-rose-300"
                              >
                                <ShieldAlert className="w-3 h-3" />
                                SUSP
                              </span>
                            )}
                            <span>{a.posicao}</span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
