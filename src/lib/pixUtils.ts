import {
  Atleta,
  ChampionshipFinancials,
  EventoPartida,
  MatchExtra,
  MatchOfficialSlot,
  MatchPaymentsMap,
  OfficialExtra,
  Partida,
  Perfil,
  Time,
} from '../types/league';

function formatEmvField(tag: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${tag}${len}${value}`;
}

export function sanitizePixAscii(input: string, maxLength: number): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase()
    .slice(0, maxLength);
}

export function normalizePixKey(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // Email key
  if (trimmed.includes('@')) {
    return trimmed.toLowerCase();
  }

  // Random EVP UUID key
  if (
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      trimmed
    )
  ) {
    return trimmed.toLowerCase();
  }

  // E.164 phone key (+55...)
  if (trimmed.startsWith('+')) {
    const cleaned = `+${trimmed.slice(1).replace(/\D/g, '')}`;
    return cleaned.length >= 11 ? cleaned : trimmed;
  }

  // Formatted Brazilian phone like (12) 99999-9999
  if (/[()\s]/.test(trimmed) && !/[a-zA-Z]/.test(trimmed)) {
    const digits = trimmed.replace(/\D/g, '');
    if (digits.length === 10 || digits.length === 11) {
      return `+55${digits}`;
    }
  }

  // Formatted CPF (000.000.000-00) or CNPJ (00.000.000/0000-00)
  if (
    /^\d{3}\.\d{3}\.\d{3}-\d{2}$/.test(trimmed) ||
    /^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/.test(trimmed)
  ) {
    return trimmed.replace(/\D/g, '');
  }

  return trimmed;
}

export function computeCrc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i += 1) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function buildPixBrCodePayload(input: {
  pixKey: string;
  receiverName: string;
  city?: string;
  amount: number;
  txid?: string;
  description?: string;
}): string | null {
  const key = normalizePixKey(input.pixKey);
  if (!key) return null;

  const merchantAccountSubfields = [
    formatEmvField('00', 'br.gov.bcb.pix'),
    formatEmvField('01', key.slice(0, 77)),
  ];
  const cleanDesc = input.description
    ? sanitizePixAscii(input.description, 25)
    : '';
  if (cleanDesc) {
    merchantAccountSubfields.push(formatEmvField('02', cleanDesc));
  }

  const txidClean =
    (input.txid ?? 'LIGAPRO')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]/g, '')
      .slice(0, 25) || '***';

  const merchantName =
    sanitizePixAscii(input.receiverName, 25) || 'OFICIAL ARBITRAGEM';
  const merchantCity = sanitizePixAscii(input.city || 'UBATUBA', 15) || 'UBATUBA';

  const fields: string[] = [
    formatEmvField('00', '01'),
    formatEmvField('26', merchantAccountSubfields.join('')),
    formatEmvField('52', '0000'),
    formatEmvField('53', '986'),
  ];

  if (Number.isFinite(input.amount) && input.amount > 0) {
    fields.push(formatEmvField('54', input.amount.toFixed(2)));
  }

  fields.push(formatEmvField('58', 'BR'));
  fields.push(formatEmvField('59', merchantName));
  fields.push(formatEmvField('60', merchantCity));
  fields.push(formatEmvField('62', formatEmvField('05', txidClean)));

  const basePayload = `${fields.join('')}6304`;
  const crc = computeCrc16Ccitt(basePayload);
  return `${basePayload}${crc}`;
}

export interface MatchOfficialPaymentItem {
  slot: MatchOfficialSlot;
  roleLabel: string;
  perfilId: string;
  nome: string;
  pixKey: string;
  amount: number;
  paid: boolean;
  paidAt?: string;
  paidBy?: string;
  pixPayload: string | null;
}

export interface MatchPaymentSummary {
  items: MatchOfficialPaymentItem[];
  totalAmount: number;
  paidAmount: number;
  pendingAmount: number;
  totalOfficials: number;
  paidOfficials: number;
  status: 'unassigned' | 'pending' | 'partial' | 'paid';
  statusLabel: string;
}

export function buildMatchPaymentBreakdown(input: {
  partida: Partida;
  matchExtra: MatchExtra | undefined;
  financials: ChampionshipFinancials;
  perfis: Perfil[];
  officialExtraByPerfilId: Record<string, OfficialExtra>;
  paymentsMap: MatchPaymentsMap | undefined;
}): MatchPaymentSummary {
  const {
    partida,
    matchExtra,
    financials,
    perfis,
    officialExtraByPerfilId,
    paymentsMap,
  } = input;

  const slotDefs: Array<{
    slot: MatchOfficialSlot;
    perfilId?: string;
    roleLabel: string;
    amount: number;
  }> = [
    {
      slot: 'referee',
      perfilId: matchExtra?.refereeId,
      roleLabel: 'Árbitro',
      amount: financials.refereeFee,
    },
    {
      slot: 'assistant1',
      perfilId: matchExtra?.assistant1Id,
      roleLabel: 'Bandeira 1',
      amount: financials.assistantFee,
    },
    {
      slot: 'assistant2',
      perfilId: matchExtra?.assistant2Id,
      roleLabel: 'Bandeira 2',
      amount: financials.assistantFee,
    },
    {
      slot: 'tableOfficial',
      perfilId: matchExtra?.tableOfficialId,
      roleLabel: 'Mesário',
      amount: financials.tableOfficialFee,
    },
  ];

  const items: MatchOfficialPaymentItem[] = [];

  slotDefs.forEach((def) => {
    if (!def.perfilId) return;
    const perfil = perfis.find((p) => p.id === def.perfilId);
    const extra = officialExtraByPerfilId[def.perfilId];
    const payment = paymentsMap?.[def.slot];
    const pixKey = (extra?.contaBancaria ?? '').trim();
    const nome = perfil?.nome ?? def.roleLabel;
    const txid = `JOGO${partida.rodada}${def.slot.slice(0, 4)}${partida.id.slice(0, 8)}`;
    const pixPayload = pixKey
      ? buildPixBrCodePayload({
          pixKey,
          receiverName: nome,
          city: 'UBATUBA',
          amount: def.amount,
          txid,
          description: `${def.roleLabel} R${partida.rodada}`,
        })
      : null;

    items.push({
      slot: def.slot,
      roleLabel: def.roleLabel,
      perfilId: def.perfilId,
      nome,
      pixKey,
      amount: def.amount,
      paid: Boolean(payment?.paid),
      paidAt: payment?.paidAt,
      paidBy: payment?.paidBy,
      pixPayload,
    });
  });

  const totalAmount = items.reduce((sum, item) => sum + item.amount, 0);
  const paidAmount = items.reduce(
    (sum, item) => sum + (item.paid ? item.amount : 0),
    0
  );
  const pendingAmount = Math.max(0, totalAmount - paidAmount);
  const totalOfficials = items.length;
  const paidOfficials = items.filter((item) => item.paid).length;

  let status: MatchPaymentSummary['status'] = 'pending';
  let statusLabel = 'Pendente';

  if (totalOfficials === 0) {
    status = 'unassigned';
    statusLabel = 'Sem escala definida';
  } else if (paidOfficials === totalOfficials) {
    status = 'paid';
    statusLabel = 'Pago';
  } else if (paidOfficials > 0) {
    status = 'partial';
    statusLabel = `Parcial (${paidOfficials}/${totalOfficials} Pago)`;
  }

  return {
    items,
    totalAmount,
    paidAmount,
    pendingAmount,
    totalOfficials,
    paidOfficials,
    status,
    statusLabel,
  };
}

export interface ClubRoundFineSummary {
  round: number;
  yellows: number;
  reds: number;
  totalFine: number;
  paid: boolean;
}

export interface ClubFinancialBreakdown {
  clubId: string;
  clubName: string;
  clubSigla: string;
  registrationFee: number;
  registrationPaid: boolean;
  roundFines: ClubRoundFineSummary[];
  totalFines: number;
  paidFines: number;
  pendingFines: number;
  yellows: number;
  reds: number;
  totalExpected: number;
  totalPaid: number;
  totalPending: number;
  status: 'paid' | 'partial' | 'pending';
}

export function buildClubFinancialBreakdown(input: {
  club: Time;
  campeonatoId: string;
  champMatches: Partida[];
  roster: Atleta[];
  eventos: EventoPartida[];
  financials: ChampionshipFinancials;
  registrationFeePerClub: number;
  finePaidByClubChamp: Record<string, boolean>;
  finePaidByClubRound: Record<string, boolean>;
}): ClubFinancialBreakdown {
  const {
    club,
    campeonatoId,
    champMatches,
    roster,
    eventos,
    financials,
    registrationFeePerClub,
    finePaidByClubChamp,
    finePaidByClubRound,
  } = input;

  const matchById = new Map(champMatches.map((m) => [m.id, m]));
  const rosterIds = new Set(roster.map((a) => a.id));
  const byRound = new Map<
    number,
    { round: number; yellows: number; reds: number; totalFine: number }
  >();

  let totalYellows = 0;
  let totalReds = 0;

  eventos.forEach((ev) => {
    if (ev.tipo !== 'cartao_amarelo' && ev.tipo !== 'cartao_vermelho') return;
    const m = matchById.get(ev.partida_id);
    if (!m) return;
    const belongs =
      ev.time_id === club.id || (ev.atleta_id && rosterIds.has(ev.atleta_id));
    if (!belongs) return;

    const fine =
      ev.tipo === 'cartao_amarelo'
        ? financials.yellowCardFine
        : financials.redCardFine;
    const entry = byRound.get(m.rodada) ?? {
      round: m.rodada,
      yellows: 0,
      reds: 0,
      totalFine: 0,
    };
    if (ev.tipo === 'cartao_amarelo') {
      entry.yellows += 1;
      totalYellows += 1;
    } else {
      entry.reds += 1;
      totalReds += 1;
    }
    entry.totalFine += fine;
    byRound.set(m.rodada, entry);
  });

  if (byRound.size === 0) {
    const rosterYellows = roster.reduce(
      (sum, a) => sum + Math.max(0, Number(a.cartoes_amarelos) || 0),
      0
    );
    const rosterReds = roster.reduce(
      (sum, a) => sum + Math.max(0, Number(a.cartoes_vermelhos) || 0),
      0
    );
    if (rosterYellows > 0 || rosterReds > 0) {
      totalYellows = rosterYellows;
      totalReds = rosterReds;
      byRound.set(1, {
        round: 1,
        yellows: rosterYellows,
        reds: rosterReds,
        totalFine:
          rosterYellows * financials.yellowCardFine +
          rosterReds * financials.redCardFine,
      });
    }
  }

  const champFinePaid = Boolean(finePaidByClubChamp[`${campeonatoId}:${club.id}`]);
  const roundFines: ClubRoundFineSummary[] = Array.from(byRound.values())
    .sort((a, b) => a.round - b.round)
    .map((entry) => {
      const roundKey = `${campeonatoId}:${club.id}:${entry.round}`;
      const roundPaid =
        finePaidByClubRound[roundKey] !== undefined
          ? Boolean(finePaidByClubRound[roundKey])
          : champFinePaid;
      return {
        ...entry,
        paid: roundPaid,
      };
    });

  const totalFines = roundFines.reduce((sum, r) => sum + r.totalFine, 0);
  const paidFines = roundFines.reduce(
    (sum, r) => sum + (r.paid ? r.totalFine : 0),
    0
  );
  const pendingFines = Math.max(0, totalFines - paidFines);

  const registrationFee = Number(registrationFeePerClub.toFixed(2));
  const registrationPaid = Boolean(club.taxa_paga);
  const regPaidAmount = registrationPaid ? registrationFee : 0;
  const regPendingAmount = registrationPaid ? 0 : registrationFee;

  const totalExpected = Number((registrationFee + totalFines).toFixed(2));
  const totalPaid = Number((regPaidAmount + paidFines).toFixed(2));
  const totalPending = Number((regPendingAmount + pendingFines).toFixed(2));

  const status: ClubFinancialBreakdown['status'] =
    totalPending <= 0.01 ? 'paid' : totalPaid > 0 ? 'partial' : 'pending';

  return {
    clubId: club.id,
    clubName: club.nome,
    clubSigla: club.sigla,
    registrationFee,
    registrationPaid,
    roundFines,
    totalFines,
    paidFines,
    pendingFines,
    yellows: totalYellows,
    reds: totalReds,
    totalExpected,
    totalPaid,
    totalPending,
    status,
  };
}

export interface ChampionshipAccountingSummary {
  gameCost: number;
  registrationFeePerClub: number;
  totalClubesCount: number;
  clubesTaxaPagaCount: number;
  entradasTaxasPrevistas: number;
  entradasTaxasRecebidas: number;
  entradasTaxasPendentes: number;
  totalAmarelos: number;
  totalVermelhos: number;
  entradasMultasPrevistas: number;
  entradasMultasRecebidas: number;
  entradasMultasPendentes: number;
  totalEntradasPrevistas: number;
  totalEntradasRecebidas: number;
  totalEntradasPendentes: number;
  saidasArbitragemPrevistas: number;
  saidasArbitragemPagas: number;
  saidasArbitragemPendentes: number;
  saidasArbitragemLiberadasPendentes: number;
  saidasCampoEstimado: number;
  saldoCaixaAtual: number;
  saldoProjetadoFinal: number;
  clubRows: ClubFinancialBreakdown[];
  pendingOfficialMatches: Array<{
    partida: Partida;
    summary: MatchPaymentSummary;
  }>;
  paidOfficialMatchesCount: number;
  finishedMatchesCount: number;
}

export function computeChampionshipAccounting(input: {
  campeonatoId: string;
  champTeams: Time[];
  champMatches: Partida[];
  atletas: Atleta[];
  eventos: EventoPartida[];
  perfis: Perfil[];
  financials: ChampionshipFinancials;
  officialExtraByPerfilId: Record<string, OfficialExtra>;
  matchExtraById: Record<string, MatchExtra>;
  matchOfficialPaymentsByMatchId: Record<string, MatchPaymentsMap>;
  finePaidByClubChamp: Record<string, boolean>;
  finePaidByClubRound: Record<string, boolean>;
}): ChampionshipAccountingSummary {
  const {
    campeonatoId,
    champTeams,
    champMatches,
    atletas,
    eventos,
    perfis,
    financials,
    officialExtraByPerfilId,
    matchExtraById,
    matchOfficialPaymentsByMatchId,
    finePaidByClubChamp,
    finePaidByClubRound,
  } = input;

  const gameCost =
    financials.refereeFee +
    financials.assistantFee * 2 +
    financials.tableOfficialFee +
    financials.fieldFee;

  const totalCost = gameCost * champMatches.length;
  const registrationFeePerClub =
    champTeams.length > 0 ? totalCost / champTeams.length : 0;

  const clubRows = champTeams.map((club) =>
    buildClubFinancialBreakdown({
      club,
      campeonatoId,
      champMatches,
      roster: atletas.filter((a) => a.time_id === club.id),
      eventos,
      financials,
      registrationFeePerClub,
      finePaidByClubChamp,
      finePaidByClubRound,
    })
  );

  const clubesTaxaPagaCount = clubRows.filter((c) => c.registrationPaid).length;
  const entradasTaxasPrevistas = clubRows.reduce(
    (s, c) => s + c.registrationFee,
    0
  );
  const entradasTaxasRecebidas = clubRows.reduce(
    (s, c) => s + (c.registrationPaid ? c.registrationFee : 0),
    0
  );
  const entradasTaxasPendentes = Math.max(
    0,
    entradasTaxasPrevistas - entradasTaxasRecebidas
  );

  const totalAmarelos = clubRows.reduce((s, c) => s + c.yellows, 0);
  const totalVermelhos = clubRows.reduce((s, c) => s + c.reds, 0);
  const entradasMultasPrevistas = clubRows.reduce((s, c) => s + c.totalFines, 0);
  const entradasMultasRecebidas = clubRows.reduce((s, c) => s + c.paidFines, 0);
  const entradasMultasPendentes = Math.max(
    0,
    entradasMultasPrevistas - entradasMultasRecebidas
  );

  const totalEntradasPrevistas = Number(
    (entradasTaxasPrevistas + entradasMultasPrevistas).toFixed(2)
  );
  const totalEntradasRecebidas = Number(
    (entradasTaxasRecebidas + entradasMultasRecebidas).toFixed(2)
  );
  const totalEntradasPendentes = Number(
    (entradasTaxasPendentes + entradasMultasPendentes).toFixed(2)
  );

  const officiatingPerGame =
    financials.refereeFee +
    financials.assistantFee * 2 +
    financials.tableOfficialFee;

  let saidasArbitragemPagas = 0;
  let saidasArbitragemLiberadasPendentes = 0;
  let paidOfficialMatchesCount = 0;
  let finishedMatchesCount = 0;
  const pendingOfficialMatches: Array<{
    partida: Partida;
    summary: MatchPaymentSummary;
  }> = [];

  champMatches.forEach((partida) => {
    const summary = buildMatchPaymentBreakdown({
      partida,
      matchExtra: matchExtraById[partida.id],
      financials,
      perfis,
      officialExtraByPerfilId,
      paymentsMap: matchOfficialPaymentsByMatchId[partida.id],
    });
    saidasArbitragemPagas += summary.paidAmount;

    if (partida.status === 'encerrado') {
      finishedMatchesCount += 1;
      if (summary.status === 'paid') {
        paidOfficialMatchesCount += 1;
      } else if (summary.totalOfficials > 0) {
        saidasArbitragemLiberadasPendentes += summary.pendingAmount;
        pendingOfficialMatches.push({ partida, summary });
      }
    }
  });

  const saidasArbitragemPrevistas = officiatingPerGame * champMatches.length;
  const saidasArbitragemPendentes = Math.max(
    0,
    saidasArbitragemPrevistas - saidasArbitragemPagas
  );
  const saidasCampoEstimado = financials.fieldFee * champMatches.length;

  const saldoCaixaAtual = Number(
    (totalEntradasRecebidas - saidasArbitragemPagas).toFixed(2)
  );
  const saldoProjetadoFinal = Number(
    (
      totalEntradasPrevistas -
      (saidasArbitragemPrevistas + saidasCampoEstimado)
    ).toFixed(2)
  );

  return {
    gameCost,
    registrationFeePerClub,
    totalClubesCount: champTeams.length,
    clubesTaxaPagaCount,
    entradasTaxasPrevistas,
    entradasTaxasRecebidas,
    entradasTaxasPendentes,
    totalAmarelos,
    totalVermelhos,
    entradasMultasPrevistas,
    entradasMultasRecebidas,
    entradasMultasPendentes,
    totalEntradasPrevistas,
    totalEntradasRecebidas,
    totalEntradasPendentes,
    saidasArbitragemPrevistas,
    saidasArbitragemPagas,
    saidasArbitragemPendentes,
    saidasArbitragemLiberadasPendentes,
    saidasCampoEstimado,
    saldoCaixaAtual,
    saldoProjetadoFinal,
    clubRows,
    pendingOfficialMatches,
    paidOfficialMatchesCount,
    finishedMatchesCount,
  };
}

