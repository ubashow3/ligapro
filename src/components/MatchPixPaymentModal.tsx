import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Link2,
  QrCode,
  RotateCcw,
  Users,
  X,
} from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import {
  DEFAULT_FINANCIALS,
  formatCurrencyBRL,
  isLeagueAdminRole,
  isMatchOfficialRole,
} from '../lib/ligaFullUtils';
import {
  buildMatchPaymentBreakdown,
  MatchOfficialPaymentItem,
} from '../lib/pixUtils';
import { MatchOfficialSlot } from '../types/league';
import { PixQrSvg } from './PixQrSvg';

function formatPaidAt(iso?: string): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const MatchPixPaymentModal: React.FC = () => {
  const {
    role,
    partidas,
    perfis,
    ligaMeta,
    pixPaymentPartidaId,
    setPixPaymentPartidaId,
    setSumulaPartidaId,
    setActiveTab,
    getTimeById,
    updateOfficialPixKey,
    setMatchOfficialPixPayment,
    markAllMatchOfficialsPixPaid,
    showToast,
  } = useLeague();

  const [selectedSlot, setSelectedSlot] = useState<MatchOfficialSlot | null>(null);
  const [editingPixForId, setEditingPixForId] = useState<string | null>(null);
  const [draftPixKey, setDraftPixKey] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedForConfirmSlot, setCopiedForConfirmSlot] =
    useState<MatchOfficialSlot | null>(null);

  useEffect(() => {
    setSelectedSlot(null);
    setEditingPixForId(null);
    setDraftPixKey('');
    setCopiedId(null);
    setCopiedForConfirmSlot(null);
  }, [pixPaymentPartidaId]);

  const partida = partidas.find((p) => p.id === pixPaymentPartidaId);
  const isAdmin = isLeagueAdminRole(role);

  const summary = useMemo(() => {
    if (!partida) return null;
    const financials =
      (partida.campeonato_id
        ? ligaMeta.financialsByChamp[partida.campeonato_id]
        : undefined) ?? DEFAULT_FINANCIALS;

    return buildMatchPaymentBreakdown({
      partida,
      matchExtra: ligaMeta.matchExtraById[partida.id],
      financials,
      perfis,
      officialExtraByPerfilId: ligaMeta.officialExtraByPerfilId,
      paymentsMap: ligaMeta.matchOfficialPaymentsByMatchId?.[partida.id],
    });
  }, [
    ligaMeta.financialsByChamp,
    ligaMeta.matchExtraById,
    ligaMeta.matchOfficialPaymentsByMatchId,
    ligaMeta.officialExtraByPerfilId,
    partida,
    perfis,
  ]);

  if (!pixPaymentPartidaId || !partida || !summary) return null;
  if (!isMatchOfficialRole(role) || partida.status !== 'encerrado') return null;

  const homeTeam = getTimeById(partida.time_casa_id);
  const awayTeam = getTimeById(partida.time_fora_id);

  const activeItem: MatchOfficialPaymentItem | undefined =
    summary.items.find((it) => it.slot === selectedSlot) ?? summary.items[0];

  const handleCopyText = async (
    key: string,
    text: string,
    successMessage: string,
    slotForConfirm?: MatchOfficialSlot
  ) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      if (slotForConfirm) setCopiedForConfirmSlot(slotForConfirm);
      showToast(successMessage);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === key ? null : prev));
      }, 2500);
    } catch {
      if (slotForConfirm) setCopiedForConfirmSlot(slotForConfirm);
      showToast('Copie o código exibido na tela.');
    }
  };

  const handleCopyShareLink = () => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.set('match', partida.id);
    url.searchParams.set('pix', '1');
    void handleCopyText(
      'share-link',
      url.toString(),
      'Link de pagamento PIX da partida copiado!'
    );
  };

  const handleStartEditPix = (perfilId: string, currentKey: string) => {
    setEditingPixForId(perfilId);
    setDraftPixKey(currentKey);
  };

  const handleSaveInlinePix = (perfilId: string) => {
    updateOfficialPixKey(perfilId, draftPixKey);
    setEditingPixForId(null);
    setDraftPixKey('');
  };

  const statusBadgeClass =
    summary.status === 'paid'
      ? 'bg-[#22c55e]/20 border-[#22c55e]/45 text-[#22c55e]'
      : summary.status === 'partial'
      ? 'bg-amber-400/20 border-amber-400/45 text-amber-200'
      : summary.status === 'pending'
      ? 'bg-sky-500/20 border-sky-400/45 text-sky-200'
      : 'bg-white/5 border-white/15 text-slate-300';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Pagamento PIX da Arbitragem e Mesário"
    >
      <div className="w-full sm:max-w-2xl bg-[#101713] border border-white/15 rounded-t-3xl sm:rounded-3xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#22c55e]">
                <QrCode className="w-4 h-4" />
                <span>Pagamento PIX pós-Súmula</span>
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${statusBadgeClass}`}
              >
                {summary.status === 'paid' && <CheckCircle2 className="w-3 h-3" />}
                <span>Status: {summary.statusLabel}</span>
              </span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white truncate">
              {homeTeam?.sigla ?? 'CASA'} {partida.gols_casa} x {partida.gols_fora}{' '}
              {awayTeam?.sigla ?? 'FORA'} · Rodada {partida.rodada}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setPixPaymentPartidaId(null)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white cursor-pointer shrink-0"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {/* Financial Totals & Quick Actions */}
          <div className="bg-[#0B100D] border border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="grid grid-cols-3 gap-3 text-xs flex-1">
              <div>
                <span className="text-slate-400 block">Total (Financeiro)</span>
                <span className="font-mono-num text-sm sm:text-base font-bold text-white">
                  {formatCurrencyBRL(summary.totalAmount)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Pago</span>
                <span className="font-mono-num text-sm sm:text-base font-bold text-[#22c55e]">
                  {formatCurrencyBRL(summary.paidAmount)}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Pendente</span>
                <span className="font-mono-num text-sm sm:text-base font-bold text-amber-300">
                  {formatCurrencyBRL(summary.pendingAmount)}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="min-h-[38px] px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedId === 'share-link' ? (
                  <Check className="w-3.5 h-3.5 text-[#22c55e]" />
                ) : (
                  <Link2 className="w-3.5 h-3.5 text-[#22c55e]" />
                )}
                <span>{copiedId === 'share-link' ? 'Link Copiado' : 'Copiar Link'}</span>
              </button>

              {isAdmin &&
                summary.totalOfficials > 0 &&
                summary.status !== 'paid' && (
                  <button
                    type="button"
                    onClick={() => markAllMatchOfficialsPixPaid(partida.id)}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Confirmar Todos como Pago</span>
                  </button>
                )}
            </div>
          </div>

          {summary.status === 'paid' && summary.totalOfficials > 0 && (
            <div className="bg-[#112619] border border-[#22c55e]/55 rounded-2xl p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[#22c55e] text-slate-950 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-extrabold text-[#22c55e]">
                  Pagamento efetuado com sucesso!
                </p>
                <p className="text-xs text-emerald-100/90">
                  Todos os {summary.totalOfficials} profissional(is) escalados nesta partida foram quitados ({formatCurrencyBRL(summary.paidAmount)}).
                </p>
              </div>
            </div>
          )}

          {summary.items.length === 0 ? (
            <div className="bg-[#0B100D] border border-dashed border-white/15 rounded-2xl p-6 text-center space-y-3">
              <Users className="w-8 h-8 text-slate-500 mx-auto" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-white">
                  Nenhum árbitro, bandeira ou mesário escalado nesta partida
                </p>
                <p className="text-xs text-slate-400">
                  Escale os profissionais na edição da partida para gerar os QR Codes PIX com os valores definidos no Financeiro.
                </p>
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setSumulaPartidaId(partida.id);
                    setActiveTab('sumula');
                    setPixPaymentPartidaId(null);
                  }}
                  className="min-h-[40px] px-4 rounded-xl bg-[#22c55e] text-slate-950 text-xs font-bold cursor-pointer"
                >
                  Ir para Súmula da Partida
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Official Selector Pills */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {summary.items.map((item) => {
                  const isSelected = activeItem?.slot === item.slot;
                  return (
                    <button
                      key={item.slot}
                      type="button"
                      onClick={() => setSelectedSlot(item.slot)}
                      className={`p-3 rounded-2xl border text-left transition-colors cursor-pointer space-y-1 ${
                        isSelected
                          ? 'bg-[#14231B] border-[#22c55e]'
                          : 'bg-[#0B100D] border-white/10 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-bold text-[#22c55e] truncate">
                          {item.roleLabel}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold inline-flex items-center gap-0.5 shrink-0 ${
                            item.paid
                              ? 'bg-[#22c55e]/20 text-[#22c55e]'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {item.paid && <CheckCircle2 className="w-2.5 h-2.5" />}
                          <span>{item.paid ? 'Pago' : 'Pendente'}</span>
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-white truncate">
                        {item.nome}
                      </p>
                      <p className="font-mono-num text-xs font-bold text-slate-300">
                        {formatCurrencyBRL(item.amount)}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Active Official QR Code & Payment Card */}
              {activeItem && (
                <div className="bg-[#0B100D] border border-white/15 rounded-2xl p-4 sm:p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
                    <div className="min-w-0 space-y-0.5">
                      <span className="text-xs font-bold text-[#22c55e]">
                        {activeItem.roleLabel}
                      </span>
                      <h3 className="text-lg font-bold text-white truncate">
                        {activeItem.nome}
                      </h3>
                      <p className="text-xs text-slate-400">
                        Valor definido no Financeiro:{' '}
                        <strong className="text-white font-mono-num">
                          {formatCurrencyBRL(activeItem.amount)}
                        </strong>
                      </p>
                    </div>

                    <div className="shrink-0">
                      {activeItem.paid ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#22c55e] text-slate-950 text-xs font-extrabold">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>
                            Pago
                            {activeItem.paidAt
                              ? ` · ${formatPaidAt(activeItem.paidAt)}`
                              : ''}
                          </span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs font-bold text-amber-200">
                          Aguardando Pagamento PIX
                        </span>
                      )}
                    </div>
                  </div>

                  {activeItem.paid && (
                    <div className="px-4 py-3 rounded-xl bg-[#112619] border border-[#22c55e]/50 flex items-center gap-3">
                      <CheckCircle2 className="w-5 h-5 text-[#22c55e] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-extrabold text-[#22c55e]">
                          Pagamento efetuado com sucesso!
                        </p>
                        <p className="text-[11px] text-emerald-100/80">
                          {activeItem.roleLabel} {activeItem.nome} ·{' '}
                          {formatCurrencyBRL(activeItem.amount)}
                          {activeItem.paidAt
                            ? ` confirmado em ${formatPaidAt(activeItem.paidAt)}`
                            : ''}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* PIX Key & Inline Edit (Admin) */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                        <KeyRound className="w-3.5 h-3.5 text-[#22c55e]" />
                        <span>Chave PIX cadastrada</span>
                      </span>
                      {isAdmin && editingPixForId !== activeItem.perfilId && (
                        <button
                          type="button"
                          onClick={() =>
                            handleStartEditPix(activeItem.perfilId, activeItem.pixKey)
                          }
                          className="text-xs font-semibold text-sky-400 hover:text-sky-300 cursor-pointer"
                        >
                          {activeItem.pixKey ? 'Alterar Chave PIX' : 'Cadastrar Chave PIX'}
                        </button>
                      )}
                    </div>

                    {editingPixForId === activeItem.perfilId ? (
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={draftPixKey}
                          onChange={(e) => setDraftPixKey(e.target.value)}
                          placeholder="CPF, E-mail, Celular ou Chave Aleatória"
                          className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#101713] border border-white/15 text-xs sm:text-sm text-white"
                        />
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setEditingPixForId(null)}
                            className="min-h-[40px] px-3 rounded-xl bg-white/5 text-xs text-slate-300 cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveInlinePix(activeItem.perfilId)}
                            className="min-h-[40px] px-4 rounded-xl bg-[#22c55e] text-slate-950 text-xs font-bold cursor-pointer"
                          >
                            Salvar Chave
                          </button>
                        </div>
                      </div>
                    ) : activeItem.pixKey ? (
                      <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#101713] border border-white/10">
                        <span className="font-mono-num text-xs sm:text-sm text-white break-all">
                          {activeItem.pixKey}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyText(
                              `key-${activeItem.slot}`,
                              activeItem.pixKey,
                              'Chave PIX copiada!',
                              activeItem.slot
                            )
                          }
                          className="min-h-[34px] px-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          {copiedId === `key-${activeItem.slot}` ? (
                            <Check className="w-3.5 h-3.5 text-[#22c55e]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>Copiar Chave</span>
                        </button>
                      </div>
                    ) : (
                      <div className="px-3 py-3 rounded-xl bg-amber-500/10 border border-amber-500/35 text-xs text-amber-200">
                        Este profissional ainda não possui chave PIX cadastrada no campo Conta Bancária / Chave PIX.
                      </div>
                    )}
                  </div>

                  {/* QR Code Display */}
                  {activeItem.pixPayload && (
                    <div className="flex flex-col sm:flex-row items-center gap-5 pt-2">
                      <PixQrSvg
                        payload={activeItem.pixPayload}
                        label={`${activeItem.roleLabel} ${activeItem.nome}`}
                      />

                      <div className="flex-1 min-w-0 space-y-3 w-full">
                        <div className="space-y-1">
                          <p className="text-xs font-bold text-white">
                            Escaneie o QR Code no aplicativo do banco ou use o PIX Copia e Cola
                          </p>
                          <p className="text-[11px] font-mono-num text-slate-400 break-all bg-[#101713] border border-white/10 rounded-xl p-2.5 line-clamp-3">
                            {activeItem.pixPayload}
                          </p>
                        </div>

                        {!activeItem.paid &&
                          isAdmin &&
                          copiedForConfirmSlot === activeItem.slot && (
                            <div className="px-3 py-2 rounded-xl bg-sky-500/15 border border-sky-400/40 text-[11px] text-sky-100">
                              PIX copiado! Após finalizar a transferência no app do seu banco, clique em{' '}
                              <strong className="text-[#22c55e]">
                                Já paguei — Confirmar Pagamento Efetuado
                              </strong>{' '}
                              para registrar o comprovante como pago.
                            </div>
                          )}

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void handleCopyText(
                                `payload-${activeItem.slot}`,
                                activeItem.pixPayload!,
                                'Código PIX Copia e Cola copiado!',
                                activeItem.slot
                              )
                            }
                            className="min-h-[42px] px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            {copiedId === `payload-${activeItem.slot}` ? (
                              <Check className="w-4 h-4 text-[#22c55e]" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                            <span>
                              {copiedId === `payload-${activeItem.slot}`
                                ? 'PIX Copiado'
                                : 'Copiar PIX Copia e Cola'}
                            </span>
                          </button>

                          {isAdmin && (
                            activeItem.paid ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setMatchOfficialPixPayment({
                                    partidaId: partida.id,
                                    slot: activeItem.slot,
                                    paid: false,
                                  })
                                }
                                className="min-h-[42px] px-3.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-300 inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>Reabrir Pagamento</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setMatchOfficialPixPayment({
                                    partidaId: partida.id,
                                    slot: activeItem.slot,
                                    paid: true,
                                    amount: activeItem.amount,
                                    pixKeySnapshot: activeItem.pixKey,
                                  });
                                  setCopiedForConfirmSlot(null);
                                }}
                                className="min-h-[42px] px-4 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                                <span>Já paguei — Confirmar Pagamento Efetuado</span>
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Fallback confirm button when PIX key isn't entered yet but Admin paid externally */}
                  {!activeItem.pixPayload && isAdmin && (
                    <div className="flex justify-end pt-1">
                      {activeItem.paid ? (
                        <button
                          type="button"
                          onClick={() =>
                            setMatchOfficialPixPayment({
                              partidaId: partida.id,
                              slot: activeItem.slot,
                              paid: false,
                            })
                          }
                          className="min-h-[40px] px-3.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-300 inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Reabrir Pagamento</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setMatchOfficialPixPayment({
                              partidaId: partida.id,
                              slot: activeItem.slot,
                              paid: true,
                              amount: activeItem.amount,
                            })
                          }
                          className="min-h-[40px] px-4 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Já paguei — Confirmar Pagamento Efetuado</span>
                        </button>
                      )}
                    </div>
                  )}

                  {!isAdmin && (
                    <p className="text-[11px] text-slate-400 border-t border-white/10 pt-2.5">
                      {activeItem.paid
                        ? 'Pagamento efetuado com sucesso e confirmado pelo Administrador da Liga.'
                        : 'Após o pagamento via banco, o Administrador da Liga confirma o recebimento aqui e o sinal verde de Pago aparece automaticamente.'}
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
