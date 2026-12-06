import {
  BusinessProfileExtra,
  Comentario,
  Post,
} from '../types/league';

export const BUSINESS_SEGMENTS = [
  'Materiais Esportivos',
  'Uniformes e Chuteiras',
  'Bolas, Redes e Acessórios',
  'Troféus, Medalhas e Premiação',
  'Suplementos e Academia',
  'Fisioterapia e Saúde Esportiva',
  'Comércio Parceiro da Liga',
] as const;

export const RESENHA_STARTER_PROMPTS = [
  {
    id: 'resenha-rodada',
    label: 'Resenha da Rodada',
    template:
      'Resenha da rodada: quem jogou muito hoje e qual foi o lance mais falado do campo? Comenta aí!',
  },
  {
    id: 'craque-jogo',
    label: 'Craque do Jogo',
    template:
      'Pra você, quem merece o prêmio de Craque do Jogo nesta rodada em Ubatuba?',
  },
  {
    id: 'golaco',
    label: 'Golaço / Lance',
    template:
      'Bastidores da beira do campo! Confira esse registro com a torcida e deixe sua opinião nos comentários.',
  },
] as const;

const DANGEROUS_SCHEME_RE = /^\s*(javascript|data|vbscript|file):/i;

export function sanitizeExternalUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || DANGEROUS_SCHEME_RE.test(trimmed)) return null;

  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : trimmed.startsWith('//')
    ? `https:${trimmed}`
    : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function buildWhatsAppHref(
  rawPhone?: string | null,
  prefillMessage?: string
): string | null {
  if (!rawPhone) return null;
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 13) return null;
  const withCountry =
    digits.length <= 11 && !digits.startsWith('55') ? `55${digits}` : digits;
  const base = `https://wa.me/${withCountry}`;
  if (prefillMessage && prefillMessage.trim()) {
    return `${base}?text=${encodeURIComponent(prefillMessage.trim())}`;
  }
  return base;
}

export function buildInstagramHref(rawHandleOrUrl?: string | null): string | null {
  if (!rawHandleOrUrl) return null;
  const trimmed = rawHandleOrUrl.trim();
  if (!trimmed || DANGEROUS_SCHEME_RE.test(trimmed)) return null;

  if (/^https?:\/\//i.test(trimmed) || trimmed.toLowerCase().includes('instagram.com')) {
    return sanitizeExternalUrl(trimmed);
  }
  const handle = trimmed.replace(/^@+/, '').replace(/[^a-zA-Z0-9._]/g, '');
  if (!handle) return null;
  return `https://instagram.com/${handle}`;
}

export interface RankedFeedPost {
  post: Post;
  score: number;
  commentsCount: number;
  isHotResenha: boolean;
  isBusinessPartner: boolean;
  reasonTag: string | null;
}

const RESENHA_KEYWORDS = [
  'resenha',
  'rodada',
  'gol',
  'golaço',
  'clássico',
  'torcida',
  'jogo',
  'campeonato',
  'vitória',
  'empate',
  'craque',
  'chuteira',
  'uniforme',
  'bola',
  'camisa',
  'arquibancada',
];

export function rankFeedPosts({
  posts,
  comentariosByPost,
  favTeamName,
  idolNames = [],
  businessAuthorNames = [],
  pinnedPostId,
  boostResenhas = true,
  nowMs = Date.now(),
}: {
  posts: Post[];
  comentariosByPost: Record<string, Comentario[]>;
  favTeamName?: string | null;
  idolNames?: string[];
  businessAuthorNames?: string[];
  pinnedPostId?: string | null;
  boostResenhas?: boolean;
  nowMs?: number;
}): RankedFeedPost[] {
  const businessSet = new Set(
    businessAuthorNames.map((n) => n.trim().toLowerCase()).filter(Boolean)
  );
  const cleanFavTeam = favTeamName?.trim().toLowerCase() ?? '';
  const cleanIdols = idolNames.map((n) => n.trim().toLowerCase()).filter(Boolean);

  const enriched: RankedFeedPost[] = posts.map((post) => {
    const commentsCount = (comentariosByPost[post.id] ?? []).length;
    const textLower = post.conteudo.toLowerCase();
    const authorLower = post.autor_nome.trim().toLowerCase();
    const isBusinessPartner =
      businessSet.has(authorLower) ||
      post.autor_tipo.toLowerCase().includes('empresa') ||
      post.autor_tipo.toLowerCase().includes('loja') ||
      post.autor_tipo.toLowerCase().includes('parceiro');

    const likesScore = post.curtidas * 2.5;
    const discussionScore = commentsCount * 4.0;
    const mediaBonus = post.imagem_url ? 4 : 0;
    const hasResenhaKeywords = RESENHA_KEYWORDS.some((kw) => textLower.includes(kw));
    const richnessBonus =
      (post.conteudo.trim().length >= 55 ? 2 : 0) + (hasResenhaKeywords ? 3 : 0);

    const matchesFavTeam = cleanFavTeam ? textLower.includes(cleanFavTeam) : false;
    const matchesIdol = cleanIdols.some((idol) => textLower.includes(idol));
    const affinityBonus = (matchesFavTeam ? 6 : 0) + (matchesIdol ? 4 : 0);
    const businessBonus = isBusinessPartner ? 3.5 : 0;

    const createdMs = new Date(post.criado_em).getTime();
    const ageHours = Number.isNaN(createdMs)
      ? 12
      : Math.max(0, (nowMs - createdMs) / 3_600_000);
    const recencyFactor = 1 / Math.pow(1 + ageHours / 24, 0.85);

    const rawEngagement =
      10 +
      likesScore +
      discussionScore +
      mediaBonus +
      richnessBonus +
      affinityBonus +
      businessBonus;
    const score = Number((rawEngagement * recencyFactor).toFixed(2));

    const isHotResenha = commentsCount >= 2 || post.curtidas >= 5 || commentsCount + post.curtidas >= 6;
    const reasonTag = isBusinessPartner
      ? 'Loja Parceira'
      : isHotResenha
      ? 'Resenha em Alta'
      : matchesFavTeam
      ? 'Seu Clube'
      : null;

    return {
      post,
      score,
      commentsCount,
      isHotResenha,
      isBusinessPartner,
      reasonTag,
    };
  });

  enriched.sort((a, b) => {
    if (pinnedPostId) {
      if (a.post.id === pinnedPostId && b.post.id !== pinnedPostId) return -1;
      if (b.post.id === pinnedPostId && a.post.id !== pinnedPostId) return 1;
    }

    if (boostResenhas) {
      if (b.score !== a.score) return b.score - a.score;
    }

    const aTime = new Date(a.post.criado_em).getTime() || 0;
    const bTime = new Date(b.post.criado_em).getTime() || 0;
    return bTime - aTime;
  });

  return enriched;
}

export interface RegisteredBusinessPartner {
  perfilId: string;
  nome: string;
  extra: BusinessProfileExtra;
}

export type FeedStreamEntry =
  | {
      kind: 'post';
      item: RankedFeedPost;
    }
  | {
      kind: 'algorithm_callout';
      id: string;
      variant: 'merchant_invite' | 'merchant_spotlight' | 'resenha_prompt';
      kicker: string;
      headline: string;
      body: string;
      ctaLabel: string;
      secondaryLabel?: string;
      partnerBusiness?: RegisteredBusinessPartner;
    };

export function buildFeedWithAlgorithmCallouts({
  rankedPosts,
  adFrequencyPosts = 3,
  businesses = [],
  customHeadline,
}: {
  rankedPosts: RankedFeedPost[];
  adFrequencyPosts?: number;
  businesses?: RegisteredBusinessPartner[];
  customHeadline?: string;
}): FeedStreamEntry[] {
  const freq = Math.max(2, Math.min(8, Math.round(adFrequencyPosts) || 3));
  const stream: FeedStreamEntry[] = [];

  let calloutCounter = 0;
  let businessCursor = 0;

  const makeCallout = (slotIdx: number): FeedStreamEntry => {
    const id = `algo-callout-${slotIdx}`;
    // Alternate: merchant_invite -> merchant_spotlight (if partners exist) / resenha_prompt -> merchant_invite
    const cycle = slotIdx % 3;

    if (cycle === 1 && businesses.length > 0) {
      const partner = businesses[businessCursor % businesses.length];
      businessCursor += 1;
      return {
        kind: 'algorithm_callout',
        id,
        variant: 'merchant_spotlight',
        kicker: `Comércio Esportivo Parceiro · ${partner.extra.segmento}`,
        headline: partner.extra.nomeFantasia || partner.nome,
        body:
          partner.extra.promocaoDestaque?.trim() ||
          `Equipamentos, uniformes e suporte completo para os clubes e atletas da Liga Ubatubense.`,
        ctaLabel: 'Ver Perfil da Loja',
        secondaryLabel: 'Cadastrar Minha Empresa',
        partnerBusiness: partner,
      };
    }

    if (cycle === 2) {
      return {
        kind: 'algorithm_callout',
        id,
        variant: 'resenha_prompt',
        kicker: 'Algoritmo de Resenhas · Movimente o Feed',
        headline: 'Qual foi o grande momento da rodada em Ubatuba?',
        body: 'Publicações com comentários e fotos ganham destaque automático no Feed da Liga. Puxe a resenha do seu time ou marque um golaço!',
        ctaLabel: 'Puxar Resenha Agora',
      };
    }

    const defaultHeadline =
      customHeadline?.trim() ||
      'Sua loja de materiais esportivos na vitrine da Liga Ubatubense';

    return {
      kind: 'algorithm_callout',
      id,
      variant: 'merchant_invite',
      kicker: 'Chamada do Algoritmo · Empresas & Materiais Esportivos',
      headline: defaultHeadline,
      body: 'Vende chuteiras, uniformes, bolas, luvas, troféus ou suplementos? Crie o perfil oficial da sua empresa agora e apareça diretamente para centenas de atletas, dirigentes e torcedores.',
      ctaLabel: 'Criar Perfil da Minha Loja',
    };
  };

  rankedPosts.forEach((item, index) => {
    stream.push({ kind: 'post', item });
    const count = index + 1;
    if (count % freq === 0) {
      stream.push(makeCallout(calloutCounter));
      calloutCounter += 1;
    }
  });

  // Ensure the merchant recruitment callout always appears even when the feed has 1–2 posts
  if (rankedPosts.length > 0 && rankedPosts.length < freq) {
    stream.push(makeCallout(0));
  }

  return stream;
}
