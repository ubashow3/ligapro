import React, { useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  KeyRound,
  Loader2,
  MessageCircle,
  QrCode,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { ClubPixPaymentMode, useLeague } from '../context/LeagueContext';
import {
  DEFAULT_FINANCIALS,
  formatCurrencyBRL,
  isLeagueAdminRole,
} from '../lib/ligaFullUtils';
import {
  buildClubFinancialBreakdown,
  buildPixBrCodePayload,
} from '../lib/pixUtils';
import { PixQrSvg } from './PixQrSvg';

interface MpChargeState {
  chargeKey: string;
  paymentId: string;
  qrCode: string;
  qrCodeBase64: string;
  ticketUrl: string;
}

export const ClubPixPaymentModal: React.FC = () => {
  const {
    role,
    campeonatos,
    times,
    partidas,
    atletas,
    eventos,
    ligaMeta,
    leagueCity: defaultLeagueCity,
    leagueName: defaultLeagueName,
    mercadoPagoStatus,
    clubPixModalTarget,
    setClubPixModalTarget,
    saveLeaguePixConfig,
    confirmClubPixPayment,
    finalizeVerifiedMercadoPagoPayment,
    notifyClubPixSent,
    showToast,
  } = useLeague();

  const [mode, setMode] = useState<ClubPixPaymentMode>('all');
  const [selectedRound, setSelectedRound] = useState<number | undefined>(undefined);
  const [copiedId, setCopiedId] = useState<'code' | 'key' | null>(null);
  const [quickPixKey, setQuickPixKey] = useState('');
  const [quickReceiver, setQuickReceiver] = useState(defaultLeagueName.toUpperCase());
  const [quickCity, setQuickCity] = useState(defaultLeagueCity.toUpperCase());
  const [confirming, setConfirming] = useState(false);

  const [mpCharge, setMpCharge] = useState<MpChargeState | null>(null);
  const [mpLoading, setMpLoading] = useState(false);
  const [mpError, setMpError] = useState<string | null>(null);
  const [mpCheckingNow, setMpCheckingNow] = useState(false);
  const [mpReloadTick, setMpReloadTick] = useState(0);

  const isAdmin = isLeagueAdminRole(role);
  // Cobranças dos clubes (inscrições e multas de cartões) usam Mercado Pago automático quando ativo;
  // repasses da Liga para arbitragem (MatchPixPaymentModal) permanecem manuais.
  const useAutoMercadoPago = mercadoPagoStatus.configured;

  useEffect(() => {
    if (!clubPixModalTarget) return;
    setMode(clubPixModalTarget.initialMode ?? 'all');
    setSelectedRound(clubPixModalTarget.initialRound);
    setCopiedId(null);
    setQuickPixKey(ligaMeta.leaguePixKey ?? '');
    setQuickReceiver(ligaMeta.leaguePixReceiverName || defaultLeagueName.toUpperCase());
    setQuickCity(ligaMeta.leaguePixCity || defaultLeagueCity.toUpperCase());
    setMpCharge(null);
    setMpError(null);
  }, [
    clubPixModalTarget,
    defaultLeagueCity,
    defaultLeagueName,
    ligaMeta.leaguePixCity,
    ligaMeta.leaguePixKey,
    ligaMeta.leaguePixReceiverName,
  ]);

  const club = useMemo(
    () =>
      clubPixModalTarget
        ? times.find((t) => t.id === clubPixModalTarget.clubId)
        : undefined,
    [clubPixModalTarget, times]
  );

  const champ = useMemo(() => {
    if (!clubPixModalTarget) return undefined;
    return (
      campeonatos.find((c) => c.id === clubPixModalTarget.campeonatoId) ??
      campeonatos.find((c) => c.id === club?.campeonato_id) ??
      campeonatos[0]
    );
  }, [campeonatos, club?.campeonato_id, clubPixModalTarget]);

  const breakdown = useMemo(() => {
    if (!club || !champ) return null;
    const champTeams = times.filter(
      (t) => !t.campeonato_id || t.campeonato_id === champ.id
    );
    const champMatches = partidas.filter(
      (p) => !p.campeonato_id || p.campeonato_id === champ.id
    );
    const financials = ligaMeta.financialsByChamp[champ.id] ?? DEFAULT_FINANCIALS;
    const perGame =
      financials.refereeFee +
      financials.assistantFee * 2 +
      financials.tableOfficialFee +
      financials.fieldFee;
    const registrationFeePerClub =
      champTeams.length > 0 ? (perGame * champMatches.length) / champTeams.length : 0;

    return buildClubFinancialBreakdown({
      club,
      campeonatoId: champ.id,
      champMatches,
      roster: atletas.filter((a) => a.time_id === club.id),
      eventos,
      financials,
      registrationFeePerClub,
      finePaidByClubChamp: ligaMeta.finePaidByClubChamp ?? {},
      finePaidByClubRound: ligaMeta.finePaidByClubRound ?? {},
    });
  }, [
    atletas,
    champ,
    club,
    eventos,
    ligaMeta.financialsByChamp,
    ligaMeta.finePaidByClubChamp,
    ligaMeta.finePaidByClubRound,
    partidas,
    times,
  ]);

  const selectedRoundSummary = useMemo(() => {
    if (!breakdown || typeof selectedRound !== 'number') return undefined;
    return breakdown.roundFines.find((r) => r.round === selectedRound);
  }, [breakdown, selectedRound]);

  const chargeMeta = useMemo(() => {
    if (!breakdown || !champ) {
      return {
        chargeAmount: 0,
        chargeTitle: '',
        isAlreadyPaid: false,
      };
    }

    if (mode === 'taxa') {
      return {
        chargeAmount: breakdown.registrationFee,
        chargeTitle: `Taxa de Inscrição (${champ.nome})`,
        isAlreadyPaid: breakdown.registrationPaid,
      };
    }
    if (mode === 'multas') {
      if (selectedRoundSummary) {
        return {
          chargeAmount: selectedRoundSummary.totalFine,
          chargeTitle: `Multas de Cartões · ${selectedRoundSummary.round}ª Rodada`,
          isAlreadyPaid: selectedRoundSummary.paid,
        };
      }
      return {
        chargeAmount:
          breakdown.pendingFines > 0 ? breakdown.pendingFines : breakdown.totalFines,
        chargeTitle: `Multas por Cartões (${breakdown.yellows} CA / ${breakdown.reds} CV)`,
        isAlreadyPaid: breakdown.totalFines > 0 && breakdown.pendingFines <= 0.01,
      };
    }
    return {
      chargeAmount:
        breakdown.totalPending > 0 ? breakdown.totalPending : breakdown.totalExpected,
      chargeTitle: 'Total em Aberto (Inscrição + Cartões)',
      isAlreadyPaid: breakdown.totalPending <= 0.01,
    };
  }, [breakdown, champ, mode, selectedRoundSummary]);

  const { chargeAmount, chargeTitle, isAlreadyPaid } = chargeMeta;

  const mpChargeKey =
    champ && club && chargeAmount > 0 && !isAlreadyPaid
      ? `${champ.id}:${club.id}:${mode}:${selectedRoundSummary?.round ?? 'all'}:${chargeAmount.toFixed(
          2
        )}:${mpReloadTick}`
      : '';

  // Create dynamic Mercado Pago PIX QR Code ONLY for clubs / non-admin users when configured
  useEffect(() => {
    if (
      !useAutoMercadoPago ||
      !clubPixModalTarget ||
      !champ ||
      !club ||
      !mpChargeKey ||
      chargeAmount <= 0 ||
      isAlreadyPaid
    ) {
      return;
    }
    if (mpCharge?.chargeKey === mpChargeKey) return;

    let cancelled = false;
    setMpLoading(true);
    setMpError(null);

    fetch('/api/payments/mercadopago/pix', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        campeonatoId: champ.id,
        clubId: club.id,
        clubName: club.nome,
        mode,
        round: mode === 'multas' ? selectedRoundSummary?.round : undefined,
        amount: chargeAmount,
        description: `${champ.nome} - ${club.nome} (${chargeTitle})`,
      }),
    })
      .then(async (res) => {
        const data = (await res.json()) as {
          paymentId?: string;
          qrCode?: string;
          qrCodeBase64?: string;
          ticketUrl?: string;
          approved?: boolean;
          error?: string;
        };
        if (!res.ok || !data.paymentId) {
          throw new Error(
            data.error || 'Não foi possível gerar o QR Code do Mercado Pago.'
          );
        }
        return data;
      })
      .then((data) => {
        if (cancelled || !data.paymentId) return;
        setMpCharge({
          chargeKey: mpChargeKey,
          paymentId: data.paymentId,
          qrCode: data.qrCode ?? '',
          qrCodeBase64: data.qrCodeBase64 ?? '',
          ticketUrl: data.ticketUrl ?? '',
        });
        if (data.approved) {
          void finalizeVerifiedMercadoPagoPayment(data.paymentId);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setMpError(
          err instanceof Error
            ? err.message
            : 'Erro ao gerar QR Code dinâmico no Mercado Pago.'
        );
      })
      .finally(() => {
        if (!cancelled) setMpLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    champ,
    chargeAmount,
    chargeTitle,
    club,
    clubPixModalTarget,
    finalizeVerifiedMercadoPagoPayment,
    isAlreadyPaid,
    useAutoMercadoPago,
    mode,
    mpCharge?.chargeKey,
    mpChargeKey,
    selectedRoundSummary?.round,
  ]);

  // Automatic 3-second polling while awaiting Mercado Pago confirmation (clubs / non-admins only)
  const activeMpCharge =
    useAutoMercadoPago && mpCharge && mpCharge.chargeKey === mpChargeKey
      ? mpCharge
      : null;

  useEffect(() => {
    if (!activeMpCharge || isAlreadyPaid || !clubPixModalTarget) return;

    let active = true;
    const poll = async () => {
      if (!active) return;
      await finalizeVerifiedMercadoPagoPayment(activeMpCharge.paymentId);
    };

    const intervalId = window.setInterval(() => {
      void poll();
    }, 3000);

    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [
    activeMpCharge,
    clubPixModalTarget,
    finalizeVerifiedMercadoPagoPayment,
    isAlreadyPaid,
  ]);

  if (!clubPixModalTarget || !club || !champ || !breakdown) return null;

  const leaguePixKey = (ligaMeta.leaguePixKey ?? '').trim();
  const leagueReceiver =
    (ligaMeta.leaguePixReceiverName ?? '').trim() || defaultLeagueName.toUpperCase();
  const leagueCity = (ligaMeta.leaguePixCity ?? '').trim() || defaultLeagueCity.toUpperCase();

  const txidSeed = `CLUBE${club.sigla}${mode.toUpperCase()}${
    selectedRoundSummary ? `R${selectedRoundSummary.round}` : ''
  }${champ.id.slice(0, 6)}`;

  const staticPixPayload =
    leaguePixKey && chargeAmount > 0
      ? buildPixBrCodePayload({
          pixKey: leaguePixKey,
          receiverName: leagueReceiver,
          city: leagueCity,
          amount: chargeAmount,
          txid: txidSeed,
          description: `${club.sigla} ${
            mode === 'taxa' ? 'INSCR' : mode === 'multas' ? 'CARTOES' : 'LIGA'
          }`,
        })
      : null;

  const effectivePixCopyPaste = activeMpCharge?.qrCode || staticPixPayload || '';

  const claimKey = `${champ.id}:${club.id}`;
  const pendingClaim = ligaMeta.clubPixClaimsByKey?.[claimKey];
  const clubWhatsappDigits = (ligaMeta.clubExtraById[club.id]?.whatsapp ?? '').replace(
    /\D/g,
    ''
  );
  const waDigits =
    clubWhatsappDigits.length === 10 || clubWhatsappDigits.length === 11
      ? `55${clubWhatsappDigits}`
      : clubWhatsappDigits;

  const handleCopy = async (text: string, type: 'code' | 'key') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(type);
      showToast(
        type === 'code'
          ? activeMpCharge
            ? 'PIX Copia e Cola do Mercado Pago copiado! Ao pagar no banco, a confirmação é automática.'
            : 'PIX Copia e Cola copiado! Após pagar no banco, confirme o recebimento.'
          : 'Chave PIX da Liga copiada!'
      );
    } catch {
      showToast('Copie o código exibido na caixa.');
    }
  };

  const handleSaveQuickPix = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickPixKey.trim()) {
      showToast('Informe a Chave PIX oficial da Liga.');
      return;
    }
    saveLeaguePixConfig({
      pixKey: quickPixKey,
      receiverName: quickReceiver,
      city: quickCity,
    });
  };

  const handleConfirmPaid = async () => {
    if (!isAdmin || confirming) return;
    setConfirming(true);
    try {
      await confirmClubPixPayment({
        campeonatoId: champ.id,
        clubId: club.id,
        mode,
        round: mode === 'multas' ? selectedRoundSummary?.round : undefined,
      });
    } finally {
      setConfirming(false);
    }
  };

  const handleCheckMpNow = async () => {
    if (!activeMpCharge || mpCheckingNow) return;
    setMpCheckingNow(true);
    try {
      const ok = await finalizeVerifiedMercadoPagoPayment(activeMpCharge.paymentId);
      if (!ok) {
        showToast(
          'Pagamento ainda pendente no banco. Assim que compensar, confirmaremos automaticamente.'
        );
      }
    } finally {
      setMpCheckingNow(false);
    }
  };

  const whatsappChargeText = effectivePixCopyPaste
    ? `Olá ${club.nome}! Cobrança PIX da ${leagueReceiver} (${champ.nome}):\n• Referência: ${chargeTitle}\n• Valor: ${formatCurrencyBRL(
        chargeAmount
      )}${leaguePixKey ? `\n• Chave PIX da Liga: ${leaguePixKey}` : ''}\n\nPIX Copia e Cola:\n${effectivePixCopyPaste}`
    : `Olá ${club.nome}! Resumo financeiro na ${leagueReceiver} (${champ.nome}):\n• ${chargeTitle}: ${formatCurrencyBRL(
        chargeAmount
      )}${leaguePixKey ? `\n• Chave PIX da Liga: ${leaguePixKey}` : ''}`;

  const canRenderPaymentBox =
    useAutoMercadoPago || Boolean(leaguePixKey);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Pagamento PIX de ${club.nome} para a Liga`}
    >
      <div className="bg-[#101713] border border-white/15 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl my-auto">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-start justify-between gap-3 bg-[#0B100D]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[#22c55e] text-xs font-bold uppercase tracking-wider">
              <QrCode className="w-4 h-4 shrink-0" />
              <span>
                {useAutoMercadoPago
                  ? 'PIX Mercado Pago · Confirmação Automática'
                  : 'PIX Direto para a Conta da Liga'}
              </span>
            </div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-white mt-0.5 truncate">
              {club.nome} ({club.sigla})
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 truncate">
              {champ.nome} · {leagueReceiver}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setClubPixModalTarget(null)}
            className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 flex items-center justify-center shrink-0 cursor-pointer"
            aria-label="Fechar modal PIX do clube"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          {/* Seletor de Lançamento */}
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                {
                  id: 'all' as const,
                  label: 'Total em Aberto',
                  amount:
                    breakdown.totalPending > 0
                      ? breakdown.totalPending
                      : breakdown.totalExpected,
                  paid: breakdown.totalPending <= 0.01,
                },
                {
                  id: 'taxa' as const,
                  label: 'Taxa de Inscrição',
                  amount: breakdown.registrationFee,
                  paid: breakdown.registrationPaid,
                },
                {
                  id: 'multas' as const,
                  label: 'Multas Cartões',
                  amount:
                    breakdown.pendingFines > 0
                      ? breakdown.pendingFines
                      : breakdown.totalFines,
                  paid: breakdown.totalFines > 0 && breakdown.pendingFines <= 0.01,
                },
              ]
            ).map((tabItem) => {
              const active = mode === tabItem.id;
              return (
                <button
                  key={tabItem.id}
                  type="button"
                  onClick={() => {
                    setMode(tabItem.id);
                    if (tabItem.id !== 'multas') setSelectedRound(undefined);
                  }}
                  className={`p-2.5 rounded-2xl border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#22c55e]/15 border-[#22c55e]/50'
                      : 'bg-[#0B100D] border-white/10 hover:border-white/25'
                  }`}
                >
                  <p className="text-[11px] font-bold text-slate-300 truncate">
                    {tabItem.label}
                  </p>
                  <p className="font-display text-sm sm:text-base font-extrabold text-white tabular-nums mt-0.5">
                    {formatCurrencyBRL(tabItem.amount)}
                  </p>
                  <p
                    className={`text-[10px] font-bold mt-0.5 ${
                      tabItem.paid ? 'text-[#22c55e]' : 'text-amber-300'
                    }`}
                  >
                    {tabItem.paid ? 'Pago' : 'A pagar'}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Filtro por Rodada quando modo === multas */}
          {mode === 'multas' && breakdown.roundFines.length > 0 && (
            <div className="bg-[#0B100D] border border-white/10 rounded-2xl p-3 space-y-2">
              <p className="text-[11px] font-semibold text-slate-400">
                Selecione todas as multas em aberto ou uma rodada específica:
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedRound(undefined)}
                  className={`min-h-[34px] px-3 rounded-xl text-xs font-bold cursor-pointer ${
                    selectedRound === undefined
                      ? 'bg-[#22c55e] text-slate-950'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  Todas em Aberto ({formatCurrencyBRL(breakdown.pendingFines)})
                </button>
                {breakdown.roundFines.map((rf) => (
                  <button
                    key={rf.round}
                    type="button"
                    onClick={() => setSelectedRound(rf.round)}
                    className={`min-h-[34px] px-3 rounded-xl text-xs font-bold cursor-pointer ${
                      selectedRound === rf.round
                        ? 'bg-[#22c55e] text-slate-950'
                        : rf.paid
                        ? 'bg-emerald-500/10 border border-emerald-500/25 text-emerald-300'
                        : 'bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {rf.round}ª Rodada · {formatCurrencyBRL(rf.totalFine)}
                    {rf.paid ? ' ✓' : ''}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Banner de Aviso de Pagamento Enviado pelo Clube */}
          {pendingClaim && !isAlreadyPaid && (
            <div className="rounded-2xl bg-sky-500/10 border border-sky-500/35 px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5 text-xs text-sky-200">
                <BellRing className="w-4 h-4 text-sky-300 shrink-0" />
                <span>
                  O clube informou pagamento PIX de{' '}
                  <strong>{formatCurrencyBRL(pendingClaim.amount)}</strong> aguardando
                  conferência na conta da Liga.
                </span>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  disabled={confirming}
                  onClick={() => void handleConfirmPaid()}
                  className="min-h-[36px] px-3 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  Confirmar Recebimento
                </button>
              )}
            </div>
          )}

          {/* Status Pago */}
          {isAlreadyPaid ? (
            <div className="rounded-2xl bg-[#22c55e]/15 border border-[#22c55e]/45 p-5 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-[#22c55e] mx-auto" />
              <p className="font-display text-lg font-extrabold text-[#22c55e]">
                Pagamento efetuado com sucesso!
              </p>
              <p className="text-xs text-emerald-200/90">
                {chargeTitle} quitado na contabilidade da Liga ({formatCurrencyBRL(chargeAmount)}).
              </p>
            </div>
          ) : chargeAmount <= 0 ? (
            <div className="rounded-2xl bg-[#0B100D] border border-white/10 p-5 text-center space-y-1">
              <p className="text-sm font-bold text-white">Nenhum valor pendente</p>
              <p className="text-xs text-slate-400">
                {mode === 'multas'
                  ? 'Este clube não possui multas por cartões registradas até o momento.'
                  : 'Não há valor em aberto para esta seleção.'}
              </p>
            </div>
          ) : !canRenderPaymentBox ? (
            <div className="rounded-2xl bg-amber-500/10 border border-amber-500/35 p-4 space-y-3">
              <div className="flex items-start gap-2.5 text-xs text-amber-200">
                <KeyRound className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-amber-200">
                    Chave PIX oficial da Liga ainda não cadastrada
                  </p>
                  <p className="text-amber-200/80 mt-0.5">
                    {isAdmin
                      ? 'Cadastre abaixo a Chave PIX da Liga (ou na aba PIX e Mercado Pago do Painel da Liga) para gerar QR Code imediatamente.'
                      : 'Solicite ao Administrador da Liga o cadastro da Chave PIX oficial na aba PIX e Mercado Pago.'}
                  </p>
                </div>
              </div>

              {isAdmin && (
                <form onSubmit={handleSaveQuickPix} className="space-y-2.5 pt-1">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={quickPixKey}
                      onChange={(e) => setQuickPixKey(e.target.value)}
                      placeholder="Chave PIX da Liga (CNPJ, e-mail, celular ou aleatória)"
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B100D] border border-white/15 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={quickReceiver}
                      onChange={(e) => setQuickReceiver(e.target.value)}
                      placeholder="Nome do titular / Liga"
                      className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B100D] border border-white/15 text-xs text-white"
                    />
                  </div>
                  <button
                    type="submit"
                    className="min-h-[40px] px-4 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
                  >
                    Salvar Chave PIX da Liga e Gerar QR Code
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div className="bg-[#0B100D] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-4">
              {mpError && (
                <div className="rounded-xl bg-amber-500/10 border border-amber-500/35 px-3 py-2 text-xs text-amber-200 flex items-center justify-between gap-2 flex-wrap">
                  <span>{mpError}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setMpError(null);
                      setMpReloadTick((v) => v + 1);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-amber-400/20 text-amber-100 font-bold cursor-pointer"
                  >
                    Tentar Mercado Pago novamente
                  </button>
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-center gap-5">
                <div className="shrink-0">
                  {mpLoading ? (
                    <div className="w-[180px] h-[180px] rounded-2xl bg-white/5 border border-white/10 flex flex-col items-center justify-center gap-2 text-xs text-slate-300">
                      <Loader2 className="w-6 h-6 text-[#22c55e] animate-spin" />
                      <span>Gerando QR Code PIX...</span>
                    </div>
                  ) : activeMpCharge?.qrCodeBase64 ? (
                    <div className="bg-white p-3 rounded-2xl inline-flex flex-col items-center shadow-lg">
                      <img
                        src={`data:image/png;base64,${activeMpCharge.qrCodeBase64}`}
                        alt={`QR Code PIX Mercado Pago - ${club.sigla}`}
                        className="w-[164px] h-[164px] object-contain"
                      />
                      <span className="mt-1.5 text-[10px] font-bold text-slate-700 text-center max-w-[164px] truncate">
                        Mercado Pago · {club.sigla}
                      </span>
                    </div>
                  ) : activeMpCharge?.qrCode ? (
                    <PixQrSvg
                      payload={activeMpCharge.qrCode}
                      label={`Mercado Pago - ${club.sigla}`}
                    />
                  ) : staticPixPayload ? (
                    <PixQrSvg
                      payload={staticPixPayload}
                      label={`${leagueReceiver} - ${club.sigla}`}
                    />
                  ) : null}
                </div>

                <div className="flex-1 min-w-0 w-full space-y-2.5 text-center sm:text-left">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider font-bold text-[#22c55e]">
                      {chargeTitle}
                    </p>
                    <p className="font-display text-3xl font-extrabold text-white tabular-nums mt-0.5">
                      {formatCurrencyBRL(chargeAmount)}
                    </p>
                  </div>

                  {activeMpCharge && (
                    <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-center gap-2">
                      <Loader2 className="w-3.5 h-3.5 text-[#22c55e] animate-spin shrink-0" />
                      <span>
                        Aguardando confirmação automática do banco via Mercado Pago...
                      </span>
                    </div>
                  )}

                  {leaguePixKey && (
                    <div className="p-2.5 rounded-xl bg-[#101713] border border-white/10 text-xs space-y-1">
                      <p className="text-slate-400">
                        Recebedor:{' '}
                        <strong className="text-white">{leagueReceiver}</strong> ({leagueCity})
                      </p>
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-slate-300 truncate">
                          Chave PIX:{' '}
                          <strong className="text-emerald-300 font-mono-num">
                            {leaguePixKey}
                          </strong>
                        </p>
                        <button
                          type="button"
                          onClick={() => void handleCopy(leaguePixKey, 'key')}
                          className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] font-bold text-slate-200 shrink-0 cursor-pointer inline-flex items-center gap-1"
                        >
                          {copiedId === 'key' ? (
                            <Check className="w-3 h-3 text-[#22c55e]" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>Copiar Chave</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {effectivePixCopyPaste && (
                    <button
                      type="button"
                      onClick={() => void handleCopy(effectivePixCopyPaste, 'code')}
                      className="w-full min-h-[42px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {copiedId === 'code' ? (
                        <Check className="w-4 h-4 text-[#22c55e]" />
                      ) : (
                        <Copy className="w-4 h-4 text-[#22c55e]" />
                      )}
                      <span>
                        {copiedId === 'code'
                          ? 'PIX Copia e Cola Copiado!'
                          : activeMpCharge
                          ? 'Copiar PIX Copia e Cola (Mercado Pago)'
                          : 'Copiar PIX Copia e Cola'}
                      </span>
                    </button>
                  )}

                  {activeMpCharge?.ticketUrl && (
                    <a
                      href={activeMpCharge.ticketUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full min-h-[36px] px-3 rounded-xl bg-white/5 hover:bg-white/10 text-[11px] font-bold text-sky-300 inline-flex items-center justify-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Abrir cobrança no Mercado Pago</span>
                    </a>
                  )}
                </div>
              </div>

              {effectivePixCopyPaste && (
                <div className="space-y-1">
                  <p className="text-[11px] text-slate-400">
                    Código PIX Copia e Cola (EMV):
                  </p>
                  <p className="text-[10px] font-mono-num text-slate-300 bg-[#101713] border border-white/10 rounded-xl p-2.5 break-all select-all">
                    {effectivePixCopyPaste}
                  </p>
                </div>
              )}

              {/* Ações finais */}
              <div className="flex flex-wrap gap-2 pt-1">
                {activeMpCharge && (
                  <button
                    type="button"
                    disabled={mpCheckingNow}
                    onClick={() => void handleCheckMpNow()}
                    className="min-h-[44px] px-4 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-4 h-4 ${mpCheckingNow ? 'animate-spin' : ''}`}
                    />
                    <span>
                      {mpCheckingNow ? 'Consultando...' : 'Verificar Pagamento Agora'}
                    </span>
                  </button>
                )}

                {isAdmin ? (
                  <button
                    type="button"
                    disabled={confirming}
                    onClick={() => void handleConfirmPaid()}
                    className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      {confirming
                        ? 'Confirmando...'
                        : 'Confirmar Pagamento Recebido na Conta da Liga'}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      notifyClubPixSent({
                        campeonatoId: champ.id,
                        clubId: club.id,
                        mode,
                        amount: chargeAmount,
                      })
                    }
                    className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Já fiz o PIX — Avisar a Liga</span>
                  </button>
                )}

                {isAdmin && waDigits.length >= 12 && (
                  <a
                    href={`https://wa.me/${waDigits}?text=${encodeURIComponent(
                      whatsappChargeText
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[#22c55e] text-xs font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>Cobrar via WhatsApp</span>
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
