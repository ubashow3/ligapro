import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Database,
  ExternalLink,
  Flame,
  Heart,
  ImagePlus,
  Loader2,
  LogIn,
  LogOut,
  Megaphone,
  MessageCircle,
  Pin,
  Plus,
  RefreshCw,
  Send,
  Star,
  Store,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useLeague } from '../context/LeagueContext';
import {
  buildFeedWithAlgorithmCallouts,
  buildInstagramHref,
  buildWhatsAppHref,
  rankFeedPosts,
  RegisteredBusinessPartner,
  RESENHA_STARTER_PROMPTS,
} from '../lib/feedAlgorithm';
import { compressImageClientSide } from '../lib/imageCompression';
import {
  DEFAULT_FEED_ALGORITHM_SETTINGS,
  isSystemAdminRole,
} from '../lib/ligaFullUtils';
import { AthleteDetailModal, ClubDetailModal } from './ClubAthleteDetailModal';
import { ResilientImage } from './ResilientImage';
import { TeamCrest } from './TeamCrest';

function formatRelativeDate(iso: string) {
  try {
    const date = new Date(iso);
    return date.toLocaleString('pt-BR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const FeedModule: React.FC = () => {
  const {
    role,
    loading,
    seeding,
    posts,
    comentariosByPost,
    hasMorePosts,
    loadingMorePosts,
    likedPostIds,
    partidas,
    atletas,
    perfis,
    ligaMeta,
    activeTorcedor,
    activeFanIdolIds,
    currentUser,
    pendingPostComposer,
    clearPendingPostComposer,
    openAuthModal,
    logoutUser,
    getTimeById,
    loadMorePosts,
    createPost,
    likePost,
    addComment,
    deletePost,
    deleteComment,
    togglePinPost,
    setSelectedPartidaId,
    setActiveTab,
    openUserSocialProfile,
    seedUbatubaSampleData,
    leagueCity,
    leagueName,
    refreshAllData,
    toggleFavoriteAthlete,
    isFanOfAthlete,
    getAthleteFanCount,
    showToast,
  } = useLeague();

  const resolveAuthorProfile = React.useCallback(
    (autorNome: string) => {
      const clean = autorNome.trim().toLowerCase();
      if (
        currentUser &&
        currentUser.nome.trim().toLowerCase() === clean
      ) {
        return {
          perfilId: currentUser.perfilId,
          avatarUrl: currentUser.avatar_url,
        };
      }
      const matchedPerfil = perfis.find(
        (p) => p.nome.trim().toLowerCase() === clean
      );
      if (matchedPerfil) {
        return {
          perfilId: matchedPerfil.id,
          avatarUrl: matchedPerfil.avatar_url,
        };
      }
      const matchedAtleta = atletas.find(
        (a) =>
          a.nome.trim().toLowerCase() === clean ||
          (ligaMeta.athleteExtraById[a.id]?.apelido?.trim().toLowerCase() ?? '') === clean
      );
      return {
        perfilId: matchedAtleta?.perfil_id ?? undefined,
        avatarUrl: matchedAtleta?.foto_url ?? null,
      };
    },
    [atletas, currentUser, ligaMeta.athleteExtraById, perfis]
  );

  const isSysAdmin = isSystemAdminRole(role);

  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [feedSort, setFeedSort] = useState<'algorithm' | 'recent'>('algorithm');
  const [inspectedClubId, setInspectedClubId] = useState<string | null>(null);
  const [inspectedAthleteId, setInspectedAthleteId] = useState<string | null>(null);

  // Create Post Modal State
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [conteudo, setConteudo] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [compressionInfo, setCompressionInfo] = useState<string | null>(null);
  const [submittingPost, setSubmittingPost] = useState(false);

  useEffect(() => {
    if (currentUser && pendingPostComposer) {
      setIsComposerOpen(true);
      clearPendingPostComposer();
    }
  }, [clearPendingPostComposer, currentUser, pendingPostComposer]);

  const handleOpenComposer = (prefillText?: string) => {
    if (typeof prefillText === 'string' && prefillText.trim()) {
      setConteudo(prefillText);
    }
    if (!currentUser) {
      openAuthModal(
        'login',
        'Para postar no Feed, entre na sua conta ou faça seu cadastro.',
        true
      );
      return;
    }
    setIsComposerOpen(true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    try {
      const result = await compressImageClientSide(file, 1080, 0.7);
      const url = URL.createObjectURL(result.file);
      setPreviewUrl(url);
      const origKb = Math.round(result.originalBytes / 1024);
      const compKb = Math.round(result.compressedBytes / 1024);
      setCompressionInfo(
        `Comprimido via Canvas (${result.width}x${result.height}px): ${origKb} KB → ${compKb} KB`
      );
    } catch (err) {
      setCompressionInfo(null);
      showToast(err instanceof Error ? err.message : 'Erro ao processar imagem.');
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!conteudo.trim() || submittingPost) return;
    setSubmittingPost(true);
    try {
      const ok = await createPost({
        conteudo: conteudo.trim(),
        imagemFile: selectedFile,
      });
      if (ok) {
        setConteudo('');
        setSelectedFile(null);
        setPreviewUrl(null);
        setCompressionInfo(null);
        setIsComposerOpen(false);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao enviar postagem.');
    } finally {
      setSubmittingPost(false);
    }
  };

  const handleSubmitComment = async (postId: string) => {
    if (!currentUser) {
      openAuthModal('login', 'Faça login para comentar nas publicações da liga.');
      return;
    }
    const draft = commentDrafts[postId] ?? '';
    if (!draft.trim()) return;
    const ok = await addComment(postId, draft);
    if (ok) {
      setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
      setExpandedComments((prev) => ({ ...prev, [postId]: true }));
    }
  };

  const liveMatch = partidas.find((p) => p.status === 'ao_vivo');
  const topScorers = [...atletas].sort((a, b) => b.gols - a.gols).slice(0, 4);
  const topFanIdols = React.useMemo(
    () =>
      [...atletas]
        .map((a) => ({ atleta: a, fansCount: getAthleteFanCount(a.id) }))
        .sort(
          (a, b) =>
            b.fansCount - a.fansCount ||
            b.atleta.gols - a.atleta.gols ||
            a.atleta.nome.localeCompare(b.atleta.nome)
        )
        .slice(0, 5),
    [atletas, getAthleteFanCount]
  );

  const fanTeams = React.useMemo(() => {
    const firstId =
      currentUser?.favoriteTeamIds?.[0] ?? activeTorcedor?.time_favorito_id ?? null;
    const team = firstId ? getTimeById(firstId) : undefined;
    return team ? [team] : [];
  }, [activeTorcedor?.time_favorito_id, currentUser?.favoriteTeamIds, getTimeById]);

  const fanIdols = React.useMemo(
    () =>
      activeFanIdolIds
        .map((id) => atletas.find((a) => a.id === id))
        .filter((a): a is NonNullable<typeof a> => Boolean(a)),
    [activeFanIdolIds, atletas]
  );

  const registeredBusinesses = useMemo<RegisteredBusinessPartner[]>(() => {
    const bizMap = ligaMeta.businessExtraByPerfilId ?? {};
    return Object.entries(bizMap).map(([perfilId, extra]) => {
      const matched = perfis.find((p) => p.id === perfilId);
      return {
        perfilId,
        nome: matched?.nome ?? extra.nomeFantasia,
        extra,
      };
    });
  }, [ligaMeta.businessExtraByPerfilId, perfis]);

  const algoSettings =
    ligaMeta.feedAlgorithmSettings ?? DEFAULT_FEED_ALGORITHM_SETTINGS;

  const rankedPosts = useMemo(() => {
    const favTeamName = fanTeams[0]?.nome ?? null;
    const idolNames = fanIdols.map(
      (a) => ligaMeta.athleteExtraById[a.id]?.apelido || a.nome
    );
    const businessAuthorNames = registeredBusinesses.map((b) => b.nome);

    return rankFeedPosts({
      posts,
      comentariosByPost,
      favTeamName,
      idolNames,
      businessAuthorNames,
      pinnedPostId: ligaMeta.pinnedPostId,
      boostResenhas: feedSort === 'algorithm' && algoSettings.boostResenhas,
    });
  }, [
    algoSettings.boostResenhas,
    comentariosByPost,
    fanIdols,
    fanTeams,
    feedSort,
    ligaMeta.athleteExtraById,
    ligaMeta.pinnedPostId,
    posts,
    registeredBusinesses,
  ]);

  const feedStream = useMemo(
    () =>
      buildFeedWithAlgorithmCallouts({
        rankedPosts,
        adFrequencyPosts: algoSettings.adFrequencyPosts,
        businesses: registeredBusinesses,
        customHeadline: algoSettings.businessCalloutHeadline,
      }),
    [
      algoSettings.adFrequencyPosts,
      algoSettings.businessCalloutHeadline,
      rankedPosts,
      registeredBusinesses,
    ]
  );

  const isCurrentUserBusiness = Boolean(
    currentUser && ligaMeta.businessExtraByPerfilId?.[currentUser.perfilId]
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-24 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-white tracking-tight">
            Feed da {leagueName}
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Resenha, fotos dos jogos e comunicados da torcida e dos clubes
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {currentUser ? (
            <>
              <button
                type="button"
                onClick={() => setActiveTab('perfil')}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#101713] border border-[#22c55e]/40 text-xs font-semibold text-white hover:border-[#22c55e] flex items-center gap-2 cursor-pointer"
              >
                <span className="w-6 h-6 rounded-full bg-[#22c55e]/20 text-[#22c55e] font-bold flex items-center justify-center text-[11px]">
                  {currentUser.nome.slice(0, 2).toUpperCase()}
                </span>
                <span className="truncate max-w-[140px]">{currentUser.nome}</span>
              </button>
              <button
                type="button"
                onClick={() => void logoutUser()}
                className="min-h-[44px] min-w-[44px] px-3 rounded-xl bg-[#101713] border border-white/10 text-xs font-semibold text-slate-300 hover:text-white flex items-center justify-center gap-1.5 cursor-pointer"
                aria-label="Sair da conta"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => openAuthModal('login')}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#101713] border border-white/15 text-xs font-semibold text-white hover:border-[#22c55e]/50 flex items-center gap-1.5 cursor-pointer"
              >
                <LogIn className="w-4 h-4 text-[#22c55e]" />
                <span>Entrar</span>
              </button>
              <button
                type="button"
                onClick={() => openAuthModal('register')}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#22c55e] text-slate-950 text-xs font-bold hover:bg-emerald-400 flex items-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>Cadastrar</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => void refreshAllData()}
            className="min-h-[44px] px-3.5 rounded-xl bg-[#101713] border border-white/10 text-xs font-semibold text-slate-200 hover:bg-white/5 flex items-center gap-2 shrink-0 cursor-pointer"
            aria-label="Atualizar feed"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Main Responsive Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Feed Column */}
        <div className="lg:col-span-7 space-y-5">
          {ligaMeta.socialAnnouncement?.trim() && (
            <div className="bg-[#0F1B14] border border-[#22c55e]/45 rounded-2xl p-4 flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#22c55e]/20 text-[#22c55e] flex items-center justify-center shrink-0">
                <Megaphone className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[#22c55e] uppercase tracking-wide">
                  Comunicado Oficial da Rede
                </p>
                <p className="text-sm text-white mt-0.5 leading-relaxed">
                  {ligaMeta.socialAnnouncement}
                </p>
              </div>
            </div>
          )}

          {/* Feed Algorithm Mode + Quick Resenha Prompt Bar */}
          <div className="bg-[#101713] border border-white/10 rounded-2xl p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0B100D] border border-white/10">
                <button
                  type="button"
                  onClick={() => setFeedSort('algorithm')}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                    feedSort === 'algorithm'
                      ? 'bg-[#22c55e] text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span>Resenhas em Alta</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFeedSort('recent')}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                    feedSort === 'recent'
                      ? 'bg-[#22c55e] text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Mais Recentes</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  currentUser && isCurrentUserBusiness
                    ? handleOpenComposer(
                        `Oferta especial para os atletas e clubes da ${leagueName}: `
                      )
                    : openAuthModal(
                        'register',
                        'Cadastre sua loja de materiais esportivos para aparecer nas chamadas do Feed e divulgar para os clubes.',
                        false,
                        'empresa'
                      )
                }
                className="min-h-[36px] px-3 rounded-xl bg-amber-400/15 border border-amber-400/40 hover:bg-amber-400/25 text-xs font-bold text-amber-200 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <Store className="w-3.5 h-3.5 text-amber-300" />
                <span>
                  {isCurrentUserBusiness ? 'Divulgar Oferta' : 'Sou Loja Esportiva'}
                </span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/5">
              <span className="text-[11px] font-medium text-slate-400">
                Puxar resenha:
              </span>
              {RESENHA_STARTER_PROMPTS.map((starter) => (
                <button
                  key={starter.id}
                  type="button"
                  onClick={() => handleOpenComposer(starter.template)}
                  className="min-h-[32px] px-2.5 rounded-lg bg-[#0B100D] border border-white/10 hover:border-[#22c55e]/50 text-[11px] font-semibold text-slate-200 hover:text-[#22c55e] whitespace-nowrap cursor-pointer transition-colors"
                >
                  + {starter.label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="space-y-4">
              {[1, 2].map((n) => (
                <div
                  key={n}
                  className="bg-[#101713] border border-white/10 rounded-2xl p-5 space-y-3 animate-pulse"
                >
                  <div className="h-4 w-40 bg-white/10 rounded" />
                  <div className="h-48 w-full bg-white/5 rounded-xl" />
                  <div className="h-4 w-3/4 bg-white/10 rounded" />
                </div>
              ))}
            </div>
          ) : rankedPosts.length === 0 ? (
            <div className="bg-[#101713] border border-white/10 rounded-2xl p-8 text-center space-y-4">
              <Database className="w-9 h-9 text-[#22c55e] mx-auto" />
              <div className="space-y-1">
                <h2 className="font-display text-2xl font-bold text-white">
                  Nenhuma publicação no Supabase ainda
                </h2>
                <p className="text-sm text-slate-400 max-w-md mx-auto">
                  Popule os dados iniciais da {leagueName} para visualizar campeonato, times, atletas e feed social imediatamente.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={seeding}
                  onClick={() => void seedUbatubaSampleData()}
                  className="min-h-[44px] px-5 rounded-xl bg-[#22c55e] text-slate-950 text-sm font-bold hover:bg-emerald-400 disabled:opacity-50 cursor-pointer flex items-center gap-2"
                >
                  {seeding && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Popular Dados de Exemplo ({leagueCity})</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenComposer()}
                  className="min-h-[44px] px-4 rounded-xl bg-white/5 border border-white/10 text-sm font-semibold text-white hover:bg-white/10 cursor-pointer"
                >
                  Criar Primeiro Post
                </button>
              </div>
            </div>
          ) : (
            <>
              {feedStream.map((entry, idx) => {
                if (entry.kind === 'algorithm_callout') {
                  const partner = entry.partnerBusiness;
                  const waHref = partner
                    ? buildWhatsAppHref(
                        partner.extra.whatsapp,
                        `Olá ${partner.extra.nomeFantasia}, vi seu perfil na LigaPro ${leagueCity}!`
                      )
                    : null;
                  const igHref = partner
                    ? buildInstagramHref(partner.extra.instagram)
                    : null;

                  return (
                    <section
                      key={entry.id}
                      aria-label={entry.kicker}
                      className={`rounded-2xl p-5 space-y-3.5 border ${
                        entry.variant === 'resenha_prompt'
                          ? 'bg-[#0E1813] border-[#22c55e]/35'
                          : 'bg-[#141710] border-amber-400/35'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span
                          className={`font-bold flex items-center gap-1.5 ${
                            entry.variant === 'resenha_prompt'
                              ? 'text-[#22c55e]'
                              : 'text-amber-300'
                          }`}
                        >
                          {entry.variant === 'resenha_prompt' ? (
                            <Flame className="w-4 h-4 shrink-0" />
                          ) : (
                            <Store className="w-4 h-4 shrink-0" />
                          )}
                          <span>{entry.kicker}</span>
                        </span>
                        {partner?.extra.verificado && (
                          <span className="text-[11px] font-semibold text-[#22c55e] inline-flex items-center gap-1 shrink-0">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Parceiro Verificado</span>
                          </span>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <h3 className="font-display text-xl font-bold text-white leading-snug">
                          {entry.headline}
                        </h3>
                        <p className="text-sm text-slate-300 leading-relaxed">
                          {entry.body}
                        </p>
                        {partner?.extra.cidade && (
                          <p className="text-xs text-slate-400">
                            Atendimento em {partner.extra.cidade}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 pt-1">
                        {entry.variant === 'merchant_invite' && (
                          <button
                            type="button"
                            onClick={() =>
                              isCurrentUserBusiness
                                ? handleOpenComposer(
                                    'Novidade na loja para os atletas da liga: '
                                  )
                                : openAuthModal(
                                    'register',
                                    'Crie o perfil oficial da sua loja de materiais esportivos para aparecer no Feed da Liga.',
                                    false,
                                    'empresa'
                                  )
                            }
                            className="min-h-[42px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-colors"
                          >
                            <Store className="w-4 h-4" />
                            <span>
                              {isCurrentUserBusiness
                                ? 'Publicar Oferta no Feed'
                                : entry.ctaLabel}
                            </span>
                          </button>
                        )}

                        {entry.variant === 'merchant_spotlight' && partner && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                openUserSocialProfile({
                                  nome: partner.nome,
                                  tipo: `Loja Parceira · ${partner.extra.segmento}`,
                                  perfilId: partner.perfilId,
                                })
                              }
                              className="min-h-[42px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Store className="w-4 h-4" />
                              <span>{entry.ctaLabel}</span>
                            </button>

                            {waHref && (
                              <a
                                href={waHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="min-h-[42px] px-3.5 rounded-xl bg-[#22c55e]/15 border border-[#22c55e]/40 text-xs font-semibold text-[#22c55e] inline-flex items-center gap-1.5 hover:bg-[#22c55e]/25"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>WhatsApp</span>
                              </a>
                            )}

                            {igHref && (
                              <a
                                href={igHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="min-h-[42px] px-3.5 rounded-xl bg-white/5 border border-white/10 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 hover:bg-white/10"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>Instagram</span>
                              </a>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                openAuthModal(
                                  'register',
                                  'Cadastre sua empresa de materiais esportivos e apareça no Feed.',
                                  false,
                                  'empresa'
                                )
                              }
                              className="min-h-[42px] px-3 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-300 cursor-pointer"
                            >
                              {entry.secondaryLabel}
                            </button>
                          </>
                        )}

                        {entry.variant === 'resenha_prompt' && (
                          <button
                            type="button"
                            onClick={() =>
                              handleOpenComposer(RESENHA_STARTER_PROMPTS[0].template)
                            }
                            className="min-h-[42px] px-4 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                            <span>{entry.ctaLabel}</span>
                          </button>
                        )}
                      </div>
                    </section>
                  );
                }

                const { post, isHotResenha, isBusinessPartner, reasonTag } = entry.item;
                const comments = comentariosByPost[post.id] ?? [];
                const isCommentsOpen = !!expandedComments[post.id];
                const isLiked = !!likedPostIds[post.id];
                const isPinned = ligaMeta.pinnedPostId === post.id;

                return (
                  <motion.article
                    key={post.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.16, delay: Math.min(idx * 0.03, 0.15) }}
                    className={`bg-[#101713] rounded-2xl overflow-hidden border ${
                      isPinned
                        ? 'border-[#22c55e]/55'
                        : isBusinessPartner
                        ? 'border-amber-400/35'
                        : 'border-white/10'
                    }`}
                  >
                    {isPinned && (
                      <div className="px-4 py-1.5 bg-[#22c55e]/15 border-b border-[#22c55e]/25 flex items-center gap-1.5 text-[11px] font-bold text-[#22c55e]">
                        <Pin className="w-3.5 h-3.5" />
                        <span>Publicação Fixada no Topo</span>
                      </div>
                    )}

                    {/* Author Header */}
                    {(() => {
                      const authorInfo = resolveAuthorProfile(post.autor_nome);
                      return (
                        <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              openUserSocialProfile({
                                nome: post.autor_nome,
                                tipo: post.autor_tipo,
                                perfilId: authorInfo.perfilId,
                              })
                            }
                            title={`Ver perfil social de ${post.autor_nome}`}
                            className="group flex items-center gap-3 min-w-0 text-left rounded-xl p-1 -m-1 hover:bg-white/5 transition-colors cursor-pointer"
                          >
                            {authorInfo.avatarUrl ? (
                              <div className="w-10 h-10 rounded-full overflow-hidden border border-[#22c55e]/45 group-hover:border-[#22c55e] bg-[#0B100D] shrink-0 transition-colors">
                                <ResilientImage
                                  src={authorInfo.avatarUrl}
                                  alt={post.autor_nome}
                                  className="w-full h-full object-cover"
                                  fallbackLabel={post.autor_nome}
                                />
                              </div>
                            ) : (
                              <div className="w-10 h-10 rounded-full bg-[#22c55e]/15 border border-[#22c55e]/35 group-hover:border-[#22c55e] flex items-center justify-center text-[#22c55e] font-display font-bold text-base shrink-0 transition-colors">
                                {post.autor_nome.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-white group-hover:text-[#22c55e] truncate transition-colors">
                                {post.autor_nome}
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                                <span>{post.autor_tipo}</span>
                                <span aria-hidden="true">·</span>
                                <span>{formatRelativeDate(post.criado_em)}</span>
                                {reasonTag && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span
                                      className={`font-semibold ${
                                        isBusinessPartner
                                          ? 'text-amber-300'
                                          : isHotResenha
                                          ? 'text-[#22c55e]'
                                          : 'text-slate-300'
                                      }`}
                                    >
                                      {reasonTag}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                          </button>

                      {isSysAdmin && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => togglePinPost(post.id)}
                            className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl cursor-pointer ${
                              isPinned
                                ? 'bg-[#22c55e]/20 text-[#22c55e]'
                                : 'text-slate-400 hover:bg-white/5 hover:text-white'
                            }`}
                            aria-label={isPinned ? 'Desafixar publicação' : 'Fixar publicação'}
                            title={isPinned ? 'Desafixar do topo' : 'Fixar no topo'}
                          >
                            <Pin className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void deletePost(post.id)}
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                            aria-label="Excluir publicação"
                            title="Moderar e excluir publicação"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                      );
                    })()}

                    {/* Image */}
                    {post.imagem_url && (
                      <div className="relative aspect-[4/3] bg-[#0B100D] border-y border-white/5 overflow-hidden">
                        <ResilientImage
                          src={post.imagem_url}
                          alt={post.conteudo.slice(0, 60)}
                          className="w-full h-full object-cover"
                          fallbackLabel={post.autor_nome}
                        />
                      </div>
                    )}

                    {/* Content */}
                    <div className="px-4 pt-3.5 pb-2">
                      <p className="text-[15px] leading-relaxed text-slate-200 whitespace-pre-line">
                        {post.conteudo}
                      </p>
                    </div>

                    {/* Actions */}
                    <div className="px-2 py-1.5 border-t border-white/5 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void likePost(post.id)}
                        className={`min-h-[44px] px-3 rounded-xl flex items-center gap-2 text-sm font-medium transition-colors cursor-pointer ${
                          isLiked
                            ? 'text-rose-400 bg-rose-500/10'
                            : 'text-slate-300 hover:bg-white/5 hover:text-white'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                        <span className="tabular-nums">{post.curtidas}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedComments((prev) => ({
                            ...prev,
                            [post.id]: !prev[post.id],
                          }))
                        }
                        className="min-h-[44px] px-3 rounded-xl flex items-center gap-2 text-sm font-medium text-slate-300 hover:bg-white/5 hover:text-white transition-colors cursor-pointer"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span className="tabular-nums">{comments.length}</span>
                      </button>
                    </div>

                    {/* Comments Section */}
                    {isCommentsOpen && (
                      <div className="px-4 py-3 bg-[#0C120F] border-t border-white/10 space-y-3">
                        {comments.length === 0 ? (
                          <p className="text-xs text-slate-400">
                            Nenhum comentário ainda. Seja o primeiro!
                          </p>
                        ) : (
                          <div className="space-y-2.5">
                            {comments.map((c) => (
                              <div
                                key={c.id}
                                className="text-sm flex items-start justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openUserSocialProfile({ nome: c.autor_nome })
                                      }
                                      className="font-semibold text-slate-200 hover:text-[#22c55e] transition-colors cursor-pointer"
                                    >
                                      {c.autor_nome}
                                    </button>
                                    <span aria-hidden="true">·</span>
                                    <span>{formatRelativeDate(c.criado_em)}</span>
                                  </div>
                                  <p className="text-slate-300 text-sm mt-0.5">{c.texto}</p>
                                </div>
                                {isSysAdmin && (
                                  <button
                                    type="button"
                                    onClick={() => void deleteComment(post.id, c.id)}
                                    className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10 shrink-0 cursor-pointer"
                                    aria-label="Remover comentário"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="flex items-center gap-2 pt-1">
                          <input
                            type="text"
                            value={commentDrafts[post.id] ?? ''}
                            onChange={(e) =>
                              setCommentDrafts((prev) => ({
                                ...prev,
                                [post.id]: e.target.value,
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                void handleSubmitComment(post.id);
                              }
                            }}
                            placeholder="Escreva um comentário..."
                            className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#141D18] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22c55e]"
                          />
                          <button
                            type="button"
                            onClick={() => void handleSubmitComment(post.id)}
                            className="min-h-[44px] min-w-[44px] px-3 rounded-xl bg-[#22c55e] text-slate-950 font-semibold flex items-center justify-center hover:bg-emerald-400 cursor-pointer"
                            aria-label="Enviar comentário"
                          >
                            <Send className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </motion.article>
                );
              })}

              {/* Paginação de 10 em 10 */}
              {hasMorePosts && (
                <div className="pt-2 flex justify-center">
                  <button
                    type="button"
                    disabled={loadingMorePosts}
                    onClick={() => void loadMorePosts()}
                    className="min-h-[44px] px-6 rounded-xl bg-[#101713] border border-white/15 text-sm font-semibold text-white hover:border-[#22c55e]/50 flex items-center gap-2 cursor-pointer"
                  >
                    {loadingMorePosts && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Carregar mais 10 publicações</span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Desktop Sidebar */}
        <aside className="lg:col-span-5 space-y-5 lg:sticky lg:top-18">
          <div className="bg-[#101713] border border-white/10 rounded-2xl p-5 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                {currentUser ? 'Nova Publicação' : 'Entre para Publicar'}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {currentUser
                  ? `Publicando como ${currentUser.nome}. Fotos comprimidas automaticamente.`
                  : 'Faça login ou cadastre-se como torcedor para postar fotos e resenhas.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleOpenComposer()}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#22c55e] text-slate-950 text-sm font-bold flex items-center gap-2 hover:bg-emerald-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {currentUser ? <Plus className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
              <span>{currentUser ? 'Publicar' : 'Entrar / Postar'}</span>
            </button>
          </div>

          {/* Torcedor: Seu Time (1 clube) & Seus Ídolos (quantos quiser) */}
          <div className="bg-[#101713] border border-white/10 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <Star className="w-4 h-4 text-amber-300 fill-amber-300" />
                <span>Meu Time e Ídolos</span>
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('perfil')}
                className="text-xs font-semibold text-[#22c55e] hover:text-emerald-300 cursor-pointer"
              >
                Escolher / Editar
              </button>
            </div>

            {fanTeams.length === 0 && fanIdols.length === 0 ? (
              <p className="text-xs text-slate-400">
                Escolha 1 clube do coração e vire fã de quantos jogadores quiser no seu Perfil.
              </p>
            ) : (
              <div className="space-y-2.5">
                {fanTeams.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {fanTeams.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setInspectedClubId(t.id)}
                        title="Ver detalhes do clube e elenco"
                        className="px-2.5 py-1 rounded-lg bg-[#0B100D] border border-white/10 hover:border-[#22c55e]/60 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <TeamCrest team={t} size="xs" />
                        <span>{t.nome}</span>
                      </button>
                    ))}
                  </div>
                )}

                {fanIdols.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {fanIdols.map((idol) => (
                      <button
                        key={idol.id}
                        type="button"
                        onClick={() => setInspectedAthleteId(idol.id)}
                        title="Ver detalhes do atleta e do clube"
                        className="px-2.5 py-1 rounded-lg bg-amber-400/10 border border-amber-400/35 hover:border-amber-300 text-xs font-semibold text-amber-200 inline-flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Star className="w-3 h-3 fill-amber-300 text-amber-300" />
                        <span>{ligaMeta.athleteExtraById[idol.id]?.apelido || idol.nome}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Ranking: Jogadores com Mais Fãs */}
          {topFanIdols.length > 0 && (
            <div className="bg-[#101713] border border-white/10 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                  <Star className="w-4 h-4 text-amber-300" />
                  <span>Ranking: Jogadores com Mais Fãs</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('perfil')}
                  className="text-xs font-semibold text-[#22c55e] hover:text-emerald-300 cursor-pointer"
                >
                  Ver ranking
                </button>
              </div>
              <div className="divide-y divide-white/5">
                {topFanIdols.map(({ atleta, fansCount }, idx) => {
                  const t = getTimeById(atleta.time_id);
                  const isFan = isFanOfAthlete(atleta.id);
                  return (
                    <div
                      key={atleta.id}
                      className="py-2.5 flex items-center justify-between gap-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => setInspectedAthleteId(atleta.id)}
                        title="Ver detalhes do atleta e do clube"
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left group cursor-pointer"
                      >
                        <span className="font-mono-num text-xs font-bold text-amber-300 w-5 shrink-0">
                          0{idx + 1}
                        </span>
                        <TeamCrest team={t} size="xs" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white group-hover:text-[#22c55e] truncate transition-colors">
                            {ligaMeta.athleteExtraById[atleta.id]?.apelido || atleta.nome}
                          </p>
                          <p className="text-[11px] text-slate-400 truncate tabular-nums">
                            {t?.sigla ?? 'LIGA'} · {fansCount} fã(s)
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleFavoriteAthlete(atleta.id)}
                        className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors ${
                          isFan
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-white/10 text-slate-200 hover:bg-white/15'
                        }`}
                      >
                        <Star className={`w-3 h-3 ${isFan ? 'fill-slate-950' : ''}`} />
                        <span>{isFan ? 'Sou Fã' : 'Virar Fã'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {liveMatch && (
            <div className="bg-[#101713] border border-[#22c55e]/35 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#22c55e] flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#22c55e] animate-pulse" />
                  <span>Jogo Ao Vivo · Rodada {liveMatch.rodada}</span>
                </span>
                <span className="text-slate-400 truncate">
                  {liveMatch.local_campo ?? leagueCity}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 py-1">
                <div className="flex flex-col items-center gap-1.5 flex-1 min-w-0">
                  <TeamCrest team={getTimeById(liveMatch.time_casa_id)} size="lg" />
                  <span className="text-sm font-semibold text-white text-center truncate w-full">
                    {getTimeById(liveMatch.time_casa_id)?.nome}
                  </span>
                </div>

                <div className="font-display text-4xl font-extrabold text-white tabular-nums px-2 shrink-0">
                  {liveMatch.gols_casa} <span className="text-slate-500">:</span>{' '}
                  {liveMatch.gols_fora}
                </div>

                <div className="flex flex-col items-center gap-1.5 flex-1 min-w-0">
                  <TeamCrest team={getTimeById(liveMatch.time_fora_id)} size="lg" />
                  <span className="text-sm font-semibold text-white text-center truncate w-full">
                    {getTimeById(liveMatch.time_fora_id)?.nome}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedPartidaId(liveMatch.id)}
                  className="min-h-[44px] px-3 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-white cursor-pointer"
                >
                  Ver Lances
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('sumula')}
                  className="min-h-[44px] px-3 rounded-xl bg-[#22c55e]/15 border border-[#22c55e]/35 hover:bg-[#22c55e]/25 text-xs font-semibold text-[#22c55e] cursor-pointer"
                >
                  Abrir Súmula
                </button>
              </div>
            </div>
          )}

          {topScorers.length > 0 && (
            <div className="bg-[#101713] border border-white/10 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-white">
                  Artilharia · {leagueCity}
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('campeonatos')}
                  className="text-xs font-semibold text-[#22c55e] hover:text-emerald-300 cursor-pointer"
                >
                  Ver tudo
                </button>
              </div>
              <div className="divide-y divide-white/5">
                {topScorers.map((a, idx) => {
                  const t = getTimeById(a.time_id);
                  return (
                    <div
                      key={a.id}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-mono-num text-xs font-bold text-slate-400 w-5">
                          0{idx + 1}
                        </span>
                        <TeamCrest team={t} size="xs" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">
                            {a.nome}
                          </p>
                          <p className="text-xs text-slate-400 truncate">
                            {t?.nome ?? 'Sem clube'} · {a.posicao}
                          </p>
                        </div>
                      </div>
                      <span className="font-display text-xl font-bold text-[#22c55e] tabular-nums shrink-0">
                        {a.gols} <span className="text-xs font-sans text-slate-400">gols</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Floating Action Button (+) */}
      <button
        type="button"
        onClick={() => handleOpenComposer()}
        aria-label={currentUser ? 'Criar nova publicação' : 'Entrar para publicar'}
        className="fixed bottom-20 right-4 sm:right-8 z-30 w-14 h-14 rounded-full bg-[#22c55e] text-slate-950 shadow-xl flex items-center justify-center hover:bg-emerald-400 active:scale-95 transition-transform cursor-pointer"
      >
        <Plus className="w-7 h-7 stroke-[2.5]" />
      </button>

      {/* New Post Modal */}
      {isComposerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Criar nova publicação"
        >
          <form
            onSubmit={(e) => void handleCreatePost(e)}
            className="w-full sm:max-w-lg bg-[#101713] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-white">
                Nova Publicação
              </h2>
              <button
                type="button"
                onClick={() => setIsComposerOpen(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <span className="block text-[11px] font-medium text-slate-400">
                Sugestões rápidas para movimentar a resenha:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {RESENHA_STARTER_PROMPTS.map((starter) => (
                  <button
                    key={starter.id}
                    type="button"
                    onClick={() => setConteudo(starter.template)}
                    className="min-h-[32px] px-2.5 rounded-lg bg-[#0B100D] border border-white/10 hover:border-[#22c55e]/50 text-[11px] font-semibold text-slate-200 cursor-pointer"
                  >
                    {starter.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="post-content"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                Texto da Publicação
              </label>
              <textarea
                id="post-content"
                required
                rows={4}
                value={conteudo}
                onChange={(e) => setConteudo(e.target.value)}
                placeholder="Compartilhe resultados, bastidores, resenhas da rodada ou ofertas esportivas..."
                className="w-full p-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22c55e]"
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="post-image-input"
                className="min-h-[48px] px-4 py-3 rounded-xl bg-[#0B100D] border border-dashed border-white/20 hover:border-[#22c55e]/60 flex items-center justify-center gap-2 text-sm font-medium text-slate-300 cursor-pointer"
              >
                <ImagePlus className="w-5 h-5 text-[#22c55e]" />
                <span>
                  {selectedFile
                    ? `Trocar foto (${selectedFile.name})`
                    : 'Anexar foto (compressão automática até 1080px)'}
                </span>
                <input
                  id="post-image-input"
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleFileChange(e)}
                  className="hidden"
                />
              </label>

              {compressionInfo && (
                <p className="text-xs font-medium text-[#22c55e]">{compressionInfo}</p>
              )}

              {previewUrl && (
                <div className="relative rounded-xl overflow-hidden border border-white/10 max-h-52">
                  <img
                    src={previewUrl}
                    alt="Prévia comprimida"
                    className="w-full h-48 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFile(null);
                      setPreviewUrl(null);
                      setCompressionInfo(null);
                    }}
                    className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                    aria-label="Remover imagem"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsComposerOpen(false)}
                className="min-h-[44px] px-4 rounded-xl bg-white/5 text-sm font-semibold text-slate-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submittingPost || !conteudo.trim()}
                className="min-h-[44px] px-5 rounded-xl bg-[#22c55e] text-slate-950 text-sm font-bold hover:bg-emerald-400 disabled:opacity-50 flex items-center gap-2 cursor-pointer"
              >
                {submittingPost && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Publicar no Feed</span>
              </button>
            </div>
          </form>
        </div>
      )}
      <ClubDetailModal
        clubId={inspectedClubId}
        onClose={() => setInspectedClubId(null)}
        onSelectAthlete={(id) => {
          setInspectedClubId(null);
          setInspectedAthleteId(id);
        }}
        onManageFavorites={() => {
          setInspectedClubId(null);
          setActiveTab('perfil');
        }}
      />
      <AthleteDetailModal
        atletaId={inspectedAthleteId}
        onClose={() => setInspectedAthleteId(null)}
        onOpenClub={(clubId) => {
          setInspectedAthleteId(null);
          setInspectedClubId(clubId);
        }}
      />
    </div>
  );
};
