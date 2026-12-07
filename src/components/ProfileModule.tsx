import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Camera,
  Check,
  CheckCircle2,
  ExternalLink,
  Heart,
  ImagePlus,
  Loader2,
  LogIn,
  LogOut,
  MessageCircle,
  Plus,
  Search,
  Send,
  Star,
  Store,
  Trash2,
  UserCircle2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import {
  BUSINESS_SEGMENTS,
  buildInstagramHref,
  buildWhatsAppHref,
} from '../lib/feedAlgorithm';
import { compressImageClientSide } from '../lib/imageCompression';
import { formatPhoneBR } from '../lib/ligaFullUtils';
import { ClubDetailModal, AthleteDetailModal } from './ClubAthleteDetailModal';
import { ResilientImage } from './ResilientImage';
import { TeamCrest } from './TeamCrest';

type ProfileSubTab = 'posts' | 'teams' | 'ranking' | 'community';

function formatRelativeDate(iso: string) {
  try {
    return new Date(iso).toLocaleString('pt-BR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const ProfileModule: React.FC = () => {
  const {
    atletas,
    times,
    perfis,
    posts,
    comentariosByPost,
    likedPostIds,
    ligaMeta,
    leagueCity,
    leagueName,
    activeTorcedor,
    activeFanIdolIds,
    currentUser,
    inspectedSocialAuthor,
    openUserSocialProfile,
    clearInspectedSocialProfile,
    setActiveTab,
    userPostIds,
    openAuthModal,
    logoutUser,
    toggleCurrentUserTeam,
    updateCurrentUserAvatar,
    toggleFavoriteAthlete,
    isFanOfAthlete,
    getAthleteFanCount,
    updateFavoriteTeam,
    createPost,
    likePost,
    addComment,
    deletePost,
    getTimeById,
    loginWithDemoFan,
    updateBusinessProfileExtra,
    showToast,
  } = useLeague();

  const [subTab, setSubTab] = useState<ProfileSubTab>('posts');
  const [idolSearch, setIdolSearch] = useState('');
  const [idolTeamFilter, setIdolTeamFilter] = useState<string>('all');
  const [uploadingUserAvatar, setUploadingUserAvatar] = useState(false);
  const [inspectedClubId, setInspectedClubId] = useState<string | null>(null);
  const [inspectedAthleteId, setInspectedAthleteId] = useState<string | null>(null);

  const myBusinessExtra = currentUser
    ? ligaMeta.businessExtraByPerfilId?.[currentUser.perfilId]
    : undefined;
  const [editingBiz, setEditingBiz] = useState(false);
  const [bizNome, setBizNome] = useState('');
  const [bizSegmento, setBizSegmento] = useState<string>(BUSINESS_SEGMENTS[0]);
  const [bizCidade, setBizCidade] = useState(leagueCity);
  const [bizWhatsapp, setBizWhatsapp] = useState('');
  const [bizInstagram, setBizInstagram] = useState('');
  const [bizPromo, setBizPromo] = useState('');

  useEffect(() => {
    if (!currentUser) return;
    setBizNome(myBusinessExtra?.nomeFantasia ?? currentUser.nome);
    setBizSegmento(myBusinessExtra?.segmento ?? BUSINESS_SEGMENTS[0]);
    setBizCidade(myBusinessExtra?.cidade ?? leagueCity);
    setBizWhatsapp(myBusinessExtra?.whatsapp ?? '');
    setBizInstagram(myBusinessExtra?.instagram ?? '');
    setBizPromo(myBusinessExtra?.promocaoDestaque ?? '');
    setEditingBiz(false);
  }, [currentUser, leagueCity, myBusinessExtra]);

  // Inline Post Composer inside Profile
  const [postText, setPostText] = useState('');
  const [postFile, setPostFile] = useState<File | null>(null);
  const [postPreview, setPostPreview] = useState<string | null>(null);
  const [postCompressionInfo, setPostCompressionInfo] = useState<string | null>(null);
  const [submittingPost, setSubmittingPost] = useState(false);

  // Comments inside Profile posts
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  const torcedores = perfis.filter((p) => p.tipo === 'torcedor');

  const myPosts = useMemo(() => {
    if (!currentUser) return [];
    const normalizedName = currentUser.nome.trim().toLowerCase();
    return posts.filter(
      (p) =>
        !!userPostIds[p.id] ||
        p.autor_nome.trim().toLowerCase() === normalizedName
    );
  }, [currentUser, posts, userPostIds]);

  const totalLikesReceived = useMemo(
    () => myPosts.reduce((sum, p) => sum + p.curtidas, 0),
    [myPosts]
  );

  const myTeam = useMemo(() => {
    if (!currentUser || !currentUser.favoriteTeamIds[0]) return null;
    return getTimeById(currentUser.favoriteTeamIds[0]) ?? null;
  }, [currentUser, getTimeById]);

  const myIdols = useMemo(
    () =>
      activeFanIdolIds
        .map((id) => atletas.find((a) => a.id === id))
        .filter((a): a is NonNullable<typeof a> => Boolean(a)),
    [activeFanIdolIds, atletas]
  );

  const filteredIdolCandidates = useMemo(() => {
    const q = idolSearch.trim().toLowerCase();
    return atletas.filter((a) => {
      if (idolTeamFilter !== 'all' && a.time_id !== idolTeamFilter) return false;
      if (!q) return true;
      const apelido = ligaMeta.athleteExtraById[a.id]?.apelido?.toLowerCase() ?? '';
      return a.nome.toLowerCase().includes(q) || apelido.includes(q);
    });
  }, [atletas, idolSearch, idolTeamFilter, ligaMeta.athleteExtraById]);

  const fanRanking = useMemo(() => {
    return [...atletas]
      .map((a) => ({ atleta: a, fansCount: getAthleteFanCount(a.id) }))
      .sort(
        (a, b) =>
          b.fansCount - a.fansCount ||
          b.atleta.gols - a.atleta.gols ||
          a.atleta.nome.localeCompare(b.atleta.nome)
      );
  }, [atletas, getAthleteFanCount]);

  const handleUserAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentUser) return;
    setUploadingUserAvatar(true);
    try {
      await updateCurrentUserAvatar(file);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao atualizar avatar.');
    } finally {
      setUploadingUserAvatar(false);
    }
  };

  const handlePostFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPostFile(file);
    try {
      const result = await compressImageClientSide(file, 1080, 0.7);
      setPostPreview(URL.createObjectURL(result.file));
      setPostCompressionInfo(
        `Comprimido (${result.width}x${result.height}px): ${Math.round(
          result.originalBytes / 1024
        )} KB → ${Math.round(result.compressedBytes / 1024)} KB`
      );
    } catch (err) {
      setPostCompressionInfo(null);
      showToast(err instanceof Error ? err.message : 'Erro ao processar imagem.');
    }
  };

  const handleCreateProfilePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postText.trim() || submittingPost) return;
    setSubmittingPost(true);
    try {
      const ok = await createPost({
        conteudo: postText.trim(),
        imagemFile: postFile,
      });
      if (ok) {
        setPostText('');
        setPostFile(null);
        setPostPreview(null);
        setPostCompressionInfo(null);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao publicar.');
    } finally {
      setSubmittingPost(false);
    }
  };

  const handleSendComment = async (postId: string) => {
    const draft = commentDrafts[postId] ?? '';
    if (!draft.trim()) return;
    const ok = await addComment(postId, draft);
    if (ok) {
      setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
      setExpandedComments((prev) => ({ ...prev, [postId]: true }));
    }
  };

  const inspectedDetails = useMemo(() => {
    if (!inspectedSocialAuthor) return null;
    const cleanName = inspectedSocialAuthor.nome.trim().toLowerCase();
    const matchedPerfil =
      (inspectedSocialAuthor.perfilId
        ? perfis.find((p) => p.id === inspectedSocialAuthor.perfilId)
        : undefined) ??
      perfis.find((p) => p.nome.trim().toLowerCase() === cleanName);

    const matchedAtleta =
      atletas.find(
        (a) =>
          (matchedPerfil && a.perfil_id === matchedPerfil.id) ||
          a.nome.trim().toLowerCase() === cleanName ||
          (ligaMeta.athleteExtraById[a.id]?.apelido?.trim().toLowerCase() ?? '') ===
            cleanName
      ) ?? null;

    const userPosts = posts.filter(
      (p) => p.autor_nome.trim().toLowerCase() === cleanName
    );
    const likesCount = userPosts.reduce((sum, p) => sum + p.curtidas, 0);
    const favTeam = matchedPerfil?.time_favorito_id
      ? getTimeById(matchedPerfil.time_favorito_id) ?? null
      : matchedAtleta?.time_id
      ? getTimeById(matchedAtleta.time_id) ?? null
      : null;

    const idolIds = matchedPerfil
      ? ligaMeta.fanIdolsByUserId?.[matchedPerfil.id] ?? []
      : [];
    const idols = idolIds
      .map((id) => atletas.find((a) => a.id === id))
      .filter((a): a is NonNullable<typeof a> => Boolean(a));

    const businessExtra = matchedPerfil
      ? ligaMeta.businessExtraByPerfilId?.[matchedPerfil.id] ?? null
      : null;

    const avatarUrl =
      matchedPerfil?.avatar_url ?? matchedAtleta?.foto_url ?? null;
    const displayRole = businessExtra
      ? `Loja Parceira · ${businessExtra.segmento}`
      : inspectedSocialAuthor.tipo ??
        (matchedPerfil?.tipo === 'admin'
          ? 'Administrador'
          : matchedPerfil?.tipo === 'arbitro'
          ? 'Mesário / Árbitro'
          : matchedAtleta
          ? 'Atleta & Torcedor'
          : 'Torcedor');

    return {
      nome: matchedPerfil?.nome ?? inspectedSocialAuthor.nome,
      displayRole,
      avatarUrl,
      matchedPerfil,
      matchedAtleta,
      businessExtra,
      favTeam,
      idols,
      userPosts,
      likesCount,
    };
  }, [
    atletas,
    getTimeById,
    inspectedSocialAuthor,
    ligaMeta.athleteExtraById,
    ligaMeta.businessExtraByPerfilId,
    ligaMeta.fanIdolsByUserId,
    perfis,
    posts,
  ]);

  if (inspectedDetails) {
    const athleteClub = inspectedDetails.matchedAtleta
      ? getTimeById(inspectedDetails.matchedAtleta.time_id)
      : undefined;

    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-4 pb-24 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('feed')}
            className="min-h-[42px] px-4 rounded-xl bg-[#101713] border border-white/15 hover:border-[#22c55e]/50 text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#22c55e]" />
            <span>Voltar para o Feed</span>
          </button>

          {currentUser && (
            <button
              type="button"
              onClick={clearInspectedSocialProfile}
              className="min-h-[42px] px-4 rounded-xl bg-[#22c55e]/15 border border-[#22c55e]/40 hover:bg-[#22c55e]/25 text-xs sm:text-sm font-semibold text-[#22c55e] inline-flex items-center gap-2 cursor-pointer"
            >
              <UserCircle2 className="w-4 h-4" />
              <span>Ver Meu Perfil Social</span>
            </button>
          )}
        </div>

        {/* Public Social Profile Header Card */}
        <section className="bg-[#101713] border border-white/15 rounded-3xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-20 h-20 rounded-2xl overflow-hidden bg-[#0B100D] border border-[#22c55e]/40 flex items-center justify-center shrink-0">
                {inspectedDetails.avatarUrl ? (
                  <ResilientImage
                    src={inspectedDetails.avatarUrl}
                    alt={inspectedDetails.nome}
                    className="w-full h-full object-cover"
                    fallbackLabel={inspectedDetails.nome}
                  />
                ) : (
                  <span className="font-display text-3xl font-extrabold text-[#22c55e]">
                    {inspectedDetails.nome.slice(0, 2).toUpperCase()}
                  </span>
                )}
              </div>

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#22c55e] font-semibold">
                  <span>Perfil Social</span>
                  <span aria-hidden="true">·</span>
                  <span>{inspectedDetails.displayRole}</span>
                </div>
                <h1 className="font-display text-3xl font-bold text-white tracking-tight truncate">
                  {inspectedDetails.nome}
                </h1>
                {inspectedDetails.matchedPerfil?.email && (
                  <p className="text-xs text-slate-400 truncate">
                    {inspectedDetails.matchedPerfil.email}
                  </p>
                )}
              </div>
            </div>

            {inspectedDetails.favTeam && (
              <button
                type="button"
                onClick={() => setInspectedClubId(inspectedDetails.favTeam!.id)}
                className="px-3.5 py-2.5 rounded-2xl bg-[#0B100D] border border-white/10 hover:border-[#22c55e]/50 flex items-center gap-2.5 self-start sm:self-auto shrink-0 text-left cursor-pointer transition-colors"
                title="Ver detalhes do clube e atletas"
              >
                <TeamCrest team={inspectedDetails.favTeam} size="sm" />
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wide text-slate-400">
                    Time do Coração
                  </p>
                  <p className="text-xs font-bold text-white truncate">
                    {inspectedDetails.favTeam.nome}
                  </p>
                </div>
              </button>
            )}
          </div>

          {/* Stats Strip */}
          <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-6">
              <div>
                <p className="font-display text-2xl font-extrabold text-white tabular-nums">
                  {inspectedDetails.userPosts.length}
                </p>
                <p className="text-xs text-slate-400">Publicações</p>
              </div>
              <div>
                <p className="font-display text-2xl font-extrabold text-[#22c55e] tabular-nums">
                  {inspectedDetails.likesCount}
                </p>
                <p className="text-xs text-slate-400">Curtidas</p>
              </div>
              <div>
                <p className="font-display text-2xl font-extrabold text-amber-300 tabular-nums">
                  {inspectedDetails.idols.length}
                </p>
                <p className="text-xs text-slate-400">Ídolos (fã)</p>
              </div>
            </div>

            {inspectedDetails.idols.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {inspectedDetails.idols.map((idol) => {
                  const isFan = isFanOfAthlete(idol.id);
                  return (
                    <button
                      key={idol.id}
                      type="button"
                      onClick={() => setInspectedAthleteId(idol.id)}
                      className={`min-h-[34px] px-3 py-1 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        isFan
                          ? 'bg-amber-400/15 border-amber-400/50 text-amber-200 hover:border-amber-300'
                          : 'bg-[#0B100D] border-white/10 text-slate-300 hover:border-amber-400/40'
                      }`}
                      title="Ver detalhes do atleta e do clube"
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${
                          isFan ? 'fill-amber-300 text-amber-300' : 'text-amber-300'
                        }`}
                      />
                      <span>
                        {ligaMeta.athleteExtraById[idol.id]?.apelido || idol.nome}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Business Showcase Card when author is a registered Sports Store */}
        {inspectedDetails.businessExtra && (() => {
          const biz = inspectedDetails.businessExtra;
          const waHref = buildWhatsAppHref(
            biz.whatsapp,
            `Olá ${biz.nomeFantasia}, vi sua loja na LigaPro ${leagueCity}!`
          );
          const igHref = buildInstagramHref(biz.instagram);
          return (
            <section className="bg-[#141710] border border-amber-400/35 rounded-2xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                  <Store className="w-4 h-4 shrink-0" />
                  <span>{biz.segmento}</span>
                  {biz.cidade && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-300 font-normal">{biz.cidade}</span>
                    </>
                  )}
                </div>
                {biz.verificado && (
                  <span className="text-xs font-semibold text-[#22c55e] inline-flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Parceiro Verificado</span>
                  </span>
                )}
              </div>

              {biz.promocaoDestaque && (
                <p className="text-sm text-white leading-relaxed">
                  {biz.promocaoDestaque}
                </p>
              )}

              {(waHref || igHref) && (
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  {waHref && (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-4 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Falar no WhatsApp</span>
                    </a>
                  )}
                  {igHref && (
                    <a
                      href={igHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-4 rounded-xl bg-white/5 border border-white/15 hover:bg-white/10 text-xs font-semibold text-white inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Abrir Instagram</span>
                    </a>
                  )}
                </div>
              )}
            </section>
          );
        })()}

        {/* Athlete stats card if user is also an athlete in the league */}
        {inspectedDetails.matchedAtleta && (
          <section className="bg-[#101713] border border-[#22c55e]/30 rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <TeamCrest team={athleteClub} size="sm" />
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-[#22c55e]">
                    Ficha na Liga
                  </p>
                  <p className="text-sm font-bold text-white">
                    {athleteClub?.nome ?? 'Clube da Liga'} · Camisa{' '}
                    {inspectedDetails.matchedAtleta.numero_camisa} ·{' '}
                    {inspectedDetails.matchedAtleta.posicao}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  toggleFavoriteAthlete(inspectedDetails.matchedAtleta!.id)
                }
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  isFanOfAthlete(inspectedDetails.matchedAtleta.id)
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-white/10 text-white hover:bg-white/15'
                }`}
              >
                <Star
                  className={`w-3.5 h-3.5 ${
                    isFanOfAthlete(inspectedDetails.matchedAtleta.id)
                      ? 'fill-slate-950'
                      : ''
                  }`}
                />
                <span>
                  {isFanOfAthlete(inspectedDetails.matchedAtleta.id)
                    ? 'Sou Fã'
                    : 'Virar Fã'}{' '}
                  ({getAthleteFanCount(inspectedDetails.matchedAtleta.id)})
                </span>
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2 pt-2 border-t border-white/10 text-center">
              <div className="p-2.5 rounded-xl bg-[#0B100D]">
                <p className="font-display text-xl font-extrabold text-[#22c55e] tabular-nums">
                  {inspectedDetails.matchedAtleta.gols}
                </p>
                <p className="text-[11px] text-slate-400">Gols</p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0B100D]">
                <p className="font-display text-xl font-extrabold text-white tabular-nums">
                  {inspectedDetails.matchedAtleta.assistencias}
                </p>
                <p className="text-[11px] text-slate-400">Assistências</p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0B100D]">
                <p className="font-display text-xl font-extrabold text-amber-300 tabular-nums">
                  {inspectedDetails.matchedAtleta.cartoes_amarelos}
                </p>
                <p className="text-[11px] text-slate-400">Amarelos</p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0B100D]">
                <p className="font-display text-xl font-extrabold text-rose-400 tabular-nums">
                  {inspectedDetails.matchedAtleta.cartoes_vermelhos}
                </p>
                <p className="text-[11px] text-slate-400">Vermelhos</p>
              </div>
            </div>
          </section>
        )}

        {/* User Posts */}
        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-white">
            Publicações de {inspectedDetails.nome} ({inspectedDetails.userPosts.length})
          </h2>

          {inspectedDetails.userPosts.length === 0 ? (
            <div className="bg-[#101713] border border-white/10 rounded-2xl p-8 text-center space-y-2">
              <MessageCircle className="w-8 h-8 text-[#22c55e] mx-auto" />
              <p className="text-sm text-slate-300 font-semibold">
                Nenhuma publicação encontrada para este usuário ainda.
              </p>
            </div>
          ) : (
            inspectedDetails.userPosts.map((post) => {
              const comments = comentariosByPost[post.id] ?? [];
              const isCommentsOpen = !!expandedComments[post.id];
              const isLiked = !!likedPostIds[post.id];

              return (
                <article
                  key={post.id}
                  className="bg-[#101713] border border-white/10 rounded-2xl overflow-hidden"
                >
                  <div className="px-4 py-3.5 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full overflow-hidden bg-[#22c55e]/15 border border-[#22c55e]/35 flex items-center justify-center text-[#22c55e] font-display font-bold text-base shrink-0">
                      {inspectedDetails.avatarUrl ? (
                        <ResilientImage
                          src={inspectedDetails.avatarUrl}
                          alt={post.autor_nome}
                          className="w-full h-full object-cover"
                          fallbackLabel={post.autor_nome}
                        />
                      ) : (
                        post.autor_nome.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">
                        {post.autor_nome}
                      </p>
                      <div className="flex items-center gap-1.5 text-xs text-slate-400">
                        <span>{post.autor_tipo}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatRelativeDate(post.criado_em)}</span>
                      </div>
                    </div>
                  </div>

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

                  <div className="px-4 pt-3.5 pb-2">
                    <p className="text-[15px] leading-relaxed text-slate-200 whitespace-pre-line">
                      {post.conteudo}
                    </p>
                  </div>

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

                  {isCommentsOpen && (
                    <div className="px-4 py-3 bg-[#0C120F] border-t border-white/10 space-y-3">
                      {comments.length === 0 ? (
                        <p className="text-xs text-slate-400">Nenhum comentário ainda.</p>
                      ) : (
                        <div className="space-y-2">
                          {comments.map((c) => (
                            <div key={c.id} className="text-sm">
                              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                                <button
                                  type="button"
                                  onClick={() =>
                                    openUserSocialProfile({ nome: c.autor_nome })
                                  }
                                  className="font-semibold text-slate-200 hover:text-[#22c55e] cursor-pointer"
                                >
                                  {c.autor_nome}
                                </button>
                                <span aria-hidden="true">·</span>
                                <span>{formatRelativeDate(c.criado_em)}</span>
                              </div>
                              <p className="text-slate-300 text-sm mt-0.5">{c.texto}</p>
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
                              void handleSendComment(post.id);
                            }
                          }}
                          placeholder="Escreva um comentário..."
                          className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#141D18] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22c55e]"
                        />
                        <button
                          type="button"
                          onClick={() => void handleSendComment(post.id)}
                          className="min-h-[44px] min-w-[44px] px-3 rounded-xl bg-[#22c55e] text-slate-950 font-semibold flex items-center justify-center hover:bg-emerald-400 cursor-pointer"
                          aria-label="Enviar comentário"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </section>

        <ClubDetailModal
          clubId={inspectedClubId}
          onClose={() => setInspectedClubId(null)}
          onSelectAthlete={(id) => {
            setInspectedClubId(null);
            setInspectedAthleteId(id);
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
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-4 pb-24 space-y-6">
      {/* Not Logged In View */}
      {!currentUser ? (
        <div className="space-y-6">
          <section className="bg-[#101713] border border-white/15 rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="space-y-2 max-w-xl">
                <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight">
                  Rede Social da {leagueName}
                </h1>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Cadastre-se ou entre na sua conta para escolher <strong>1 time</strong> do
                  coração, virar fã de <strong>quantos jogadores quiser</strong> e publicar
                  no Feed.
                </p>
                <p className="text-xs text-amber-200/90 bg-amber-400/10 border border-amber-400/25 rounded-xl px-3.5 py-2 leading-relaxed">
                  Atenção atleta: a inscrição como jogador pelo clube ou pela liga vale apenas para os campeonatos. Para participar da Rede Social, é necessário fazer seu cadastro de usuário aqui.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="min-h-[46px] px-5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm font-bold flex items-center gap-2 cursor-pointer"
                >
                  <LogIn className="w-4 h-4 text-[#22c55e]" />
                  <span>Entrar</span>
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('register')}
                  className="min-h-[46px] px-5 rounded-xl bg-[#22c55e] text-slate-950 text-sm font-bold flex items-center gap-2 hover:bg-emerald-400 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Cadastrar Conta</span>
                </button>
              </div>
            </div>

            {torcedores.length > 0 && (
              <div className="pt-5 border-t border-white/10 space-y-3">
                <p className="text-xs font-medium text-slate-400">
                  Ou acesse rapidamente com um torcedor de exemplo:
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {torcedores.slice(0, 6).map((fan) => {
                    const fav = getTimeById(fan.time_favorito_id);
                    return (
                      <button
                        key={fan.id}
                        type="button"
                        onClick={() => loginWithDemoFan(fan.id)}
                        className="min-h-[54px] px-3.5 py-2.5 rounded-xl bg-[#0B100D] border border-white/10 hover:border-[#22c55e]/60 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">{fan.nome}</p>
                          <p className="text-xs text-slate-400 truncate">{fan.email}</p>
                        </div>
                        {fav && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <TeamCrest team={fav} size="xs" />
                            <span className="text-xs font-bold text-[#22c55e]">{fav.sigla}</span>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Escolha rápida: 1 Time do Coração e Jogadores Ídolos */}
            <div className="pt-5 border-t border-white/10 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
                    <Star className="w-4 h-4 text-amber-300 fill-amber-300" />
                    <span>Escolha seu Time (1 clube) e seus Ídolos (quantos quiser)</span>
                  </h2>
                  <p className="text-xs text-slate-400">
                    Você torce por 1 clube e pode virar fã de vários jogadores da liga.
                  </p>
                </div>
                <span className="text-xs font-bold text-amber-300 tabular-nums">
                  {myIdols.length} ídolo(s) selecionado(s)
                </span>
              </div>

              {activeTorcedor && times.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-300">
                    Time do Coração ({activeTorcedor.nome} — apenas 1 clube):
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {times.map((t) => {
                      const selected = activeTorcedor.time_favorito_id === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => void updateFavoriteTeam(t.id)}
                          className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
                            selected
                              ? 'bg-[#22c55e]/15 border-[#22c55e] text-white'
                              : 'bg-[#0B100D] border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <TeamCrest team={t} size="xs" />
                          <span>{t.nome}</span>
                          {selected && <Check className="w-3.5 h-3.5 text-[#22c55e]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="sm:col-span-2 relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={idolSearch}
                      onChange={(e) => setIdolSearch(e.target.value)}
                      placeholder="Buscar jogador por nome ou apelido..."
                      className="w-full min-h-[42px] pl-9 pr-3 rounded-xl bg-[#0B100D] border border-white/10 text-xs text-white placeholder:text-slate-500"
                    />
                  </div>
                  <select
                    value={idolTeamFilter}
                    onChange={(e) => setIdolTeamFilter(e.target.value)}
                    className="min-h-[42px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-xs text-white"
                  >
                    <option value="all">Todos os clubes</option>
                    {times.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.nome}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto pr-1">
                  {filteredIdolCandidates.map((a) => {
                    const club = getTimeById(a.time_id);
                    const isFan = isFanOfAthlete(a.id);
                    const fansCount = getAthleteFanCount(a.id);
                    return (
                      <div
                        key={a.id}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                          isFan
                            ? 'bg-amber-400/10 border-amber-400/50'
                            : 'bg-[#0B100D] border-white/10'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white truncate">
                            {ligaMeta.athleteExtraById[a.id]?.apelido || a.nome}
                          </p>
                          <p className="text-[11px] text-slate-400 truncate tabular-nums">
                            {club?.sigla ?? 'LIGA'} · {a.posicao} · {fansCount} fã(s)
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleFavoriteAthlete(a.id)}
                          className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer ${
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
            </div>
          </section>

          {/* Ranking de Jogadores com Mais Fãs */}
          <section className="bg-[#101713] border border-white/10 rounded-3xl p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-300" />
                <span>Ranking de Jogadores com Mais Fãs</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Os ídolos mais seguidos pela torcida na rede social.
              </p>
            </div>

            {fanRanking.length === 0 ? (
              <p className="text-sm text-slate-400 py-6 text-center">
                Nenhum jogador cadastrado ainda.
              </p>
            ) : (
              <div className="divide-y divide-white/5">
                {fanRanking.slice(0, 12).map(({ atleta, fansCount }, idx) => {
                  const club = getTimeById(atleta.time_id);
                  const isFan = isFanOfAthlete(atleta.id);
                  const apelido = ligaMeta.athleteExtraById[atleta.id]?.apelido;
                  return (
                    <div
                      key={atleta.id}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`font-mono-num text-sm font-bold w-6 ${
                            idx < 3 ? 'text-amber-300' : 'text-slate-500'
                          }`}
                        >
                          {idx + 1}º
                        </span>
                        <TeamCrest team={club} size="xs" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">
                            {apelido || atleta.nome}
                          </p>
                          <p className="text-xs text-slate-400 truncate">
                            {club?.nome ?? 'Liga'} · {atleta.posicao} · {atleta.gols} gol(s)
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-display text-xl font-extrabold text-amber-300 tabular-nums">
                          {fansCount}{' '}
                          <span className="text-xs font-sans font-normal text-slate-400">
                            fã(s)
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleFavoriteAthlete(atleta.id)}
                          className={`min-h-[36px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                            isFan
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-white/10 text-slate-200 hover:bg-white/15'
                          }`}
                        >
                          <Star className={`w-3.5 h-3.5 ${isFan ? 'fill-slate-950' : ''}`} />
                          <span>{isFan ? 'Sou Fã' : 'Virar Fã'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      ) : (
        <>
          {/* Logged-in Social User Profile Header */}
          <section className="bg-[#101713] border border-white/15 rounded-3xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="relative w-20 h-20 rounded-2xl overflow-hidden bg-[#0B100D] border border-[#22c55e]/40 flex items-center justify-center shrink-0">
                  {currentUser.avatar_url ? (
                    <ResilientImage
                      src={currentUser.avatar_url}
                      alt={currentUser.nome}
                      className="w-full h-full object-cover"
                      fallbackLabel={currentUser.nome}
                    />
                  ) : (
                    <span className="font-display text-3xl font-extrabold text-[#22c55e]">
                      {currentUser.nome.slice(0, 2).toUpperCase()}
                    </span>
                  )}

                  <label
                    htmlFor="user-avatar-upload"
                    title="Alterar foto de perfil"
                    className="absolute bottom-1.5 right-1.5 w-8 h-8 rounded-full bg-black/80 border border-white/20 text-white flex items-center justify-center cursor-pointer hover:bg-[#22c55e] hover:text-slate-950 transition-colors"
                  >
                    {uploadingUserAvatar ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Camera className="w-3.5 h-3.5" />
                    )}
                    <input
                      id="user-avatar-upload"
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleUserAvatarUpload(e)}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 text-xs text-[#22c55e] font-semibold">
                    <span>Perfil Social</span>
                    <span aria-hidden="true">·</span>
                    <span>LigaPro {leagueCity}</span>
                  </div>
                  <h1 className="font-display text-3xl font-bold text-white tracking-tight truncate">
                    {currentUser.nome}
                  </h1>
                  <p className="text-xs text-slate-400 truncate">{currentUser.email}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => void logoutUser()}
                  className="min-h-[42px] px-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sair</span>
                </button>
              </div>
            </div>

            {/* Stats + Favorite Team (1 club) & Unlimited Idols */}
            <div className="pt-4 border-t border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-6">
                <div>
                  <p className="font-display text-2xl font-extrabold text-white tabular-nums">
                    {myPosts.length}
                  </p>
                  <p className="text-xs text-slate-400">Publicações</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-extrabold text-[#22c55e] tabular-nums">
                    {totalLikesReceived}
                  </p>
                  <p className="text-xs text-slate-400">Curtidas</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-extrabold text-white tabular-nums">
                    {myTeam ? 1 : 0}
                  </p>
                  <p className="text-xs text-slate-400">Time (máx. 1)</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-extrabold text-amber-300 tabular-nums">
                    {myIdols.length}
                  </p>
                  <p className="text-xs text-slate-400">Ídolos (fã)</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!myTeam ? (
                  <button
                    type="button"
                    onClick={() => setSubTab('teams')}
                    className="min-h-[38px] px-3 rounded-xl bg-[#22c55e]/15 border border-[#22c55e]/40 text-xs font-semibold text-[#22c55e] cursor-pointer"
                  >
                    + Escolher meu time e ídolos
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setInspectedClubId(myTeam.id)}
                    title="Ver detalhes do clube e elenco"
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#0B100D] border border-white/10 hover:border-[#22c55e]/60 flex items-center gap-2 cursor-pointer transition-colors"
                  >
                    <TeamCrest team={myTeam} size="xs" />
                    <span className="text-xs font-semibold text-white">{myTeam.nome}</span>
                  </button>
                )}

                {myIdols.map((idol) => (
                  <button
                    key={idol.id}
                    type="button"
                    onClick={() => setInspectedAthleteId(idol.id)}
                    title="Ver detalhes do atleta e do clube"
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-400/10 border border-amber-400/35 hover:border-amber-300 flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Star className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                    <span className="text-xs font-semibold text-amber-200">
                      {ligaMeta.athleteExtraById[idol.id]?.apelido || idol.nome}
                    </span>
                  </button>
                ))}
              </div>
            </div>
            {/* Business Partner Panel for Loja Esportiva accounts */}
            {(myBusinessExtra || editingBiz) && (
              <div className="pt-4 border-t border-white/10 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                    <Store className="w-4 h-4 shrink-0" />
                    <span>
                      Vitrine da Loja Esportiva · {myBusinessExtra?.segmento || bizSegmento}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingBiz((v) => !v)}
                    className="text-xs font-semibold text-[#22c55e] hover:underline cursor-pointer"
                  >
                    {editingBiz ? 'Cancelar edição' : 'Editar dados da loja'}
                  </button>
                </div>

                {editingBiz ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      updateBusinessProfileExtra(currentUser.perfilId, {
                        nomeFantasia: bizNome || currentUser.nome,
                        segmento: bizSegmento,
                        cidade: bizCidade,
                        whatsapp: bizWhatsapp,
                        instagram: bizInstagram,
                        promocaoDestaque: bizPromo,
                      });
                      setEditingBiz(false);
                    }}
                    className="bg-[#0B100D] border border-amber-400/30 rounded-2xl p-4 space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        value={bizNome}
                        onChange={(e) => setBizNome(e.target.value)}
                        placeholder="Nome da Loja"
                        className="min-h-[42px] px-3 rounded-xl bg-[#101713] border border-white/10 text-sm text-white"
                      />
                      <select
                        value={bizSegmento}
                        onChange={(e) => setBizSegmento(e.target.value)}
                        className="min-h-[42px] px-3 rounded-xl bg-[#101713] border border-white/10 text-xs sm:text-sm text-white"
                      >
                        {BUSINESS_SEGMENTS.map((seg) => (
                          <option key={seg} value={seg}>
                            {seg}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        value={bizCidade}
                        onChange={(e) => setBizCidade(e.target.value)}
                        placeholder="Cidade / Bairro"
                        className="min-h-[42px] px-3 rounded-xl bg-[#101713] border border-white/10 text-sm text-white"
                      />
                      <input
                        type="tel"
                        value={bizWhatsapp}
                        onChange={(e) => setBizWhatsapp(formatPhoneBR(e.target.value))}
                        placeholder="WhatsApp (12) 99999-9999"
                        className="min-h-[42px] px-3 rounded-xl bg-[#101713] border border-white/10 text-sm text-white"
                      />
                      <input
                        type="text"
                        value={bizInstagram}
                        onChange={(e) => setBizInstagram(e.target.value)}
                        placeholder="@instagram"
                        className="min-h-[42px] px-3 rounded-xl bg-[#101713] border border-white/10 text-sm text-white"
                      />
                    </div>
                    <input
                      type="text"
                      value={bizPromo}
                      onChange={(e) => setBizPromo(e.target.value)}
                      placeholder="Oferta / Destaque da loja no feed"
                      className="w-full min-h-[42px] px-3 rounded-xl bg-[#101713] border border-white/10 text-sm text-white"
                    />
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="min-h-[40px] px-4 rounded-xl bg-[#22c55e] text-slate-950 text-xs font-bold cursor-pointer"
                      >
                        Salvar Dados da Loja
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="bg-[#0B100D] border border-white/10 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="space-y-1 min-w-0">
                      <p className="text-sm font-bold text-white truncate">
                        {myBusinessExtra?.nomeFantasia}
                      </p>
                      <p className="text-slate-300">
                        {myBusinessExtra?.promocaoDestaque ||
                          'Divulgue suas ofertas no Feed para aparecer nas chamadas para clubes e atletas.'}
                      </p>
                    </div>
                    {myBusinessExtra?.verificado && (
                      <span className="text-[#22c55e] font-bold inline-flex items-center gap-1 shrink-0">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Parceiro Verificado</span>
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Profile Navigation Tabs (Sem aba Atleta) */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {(
              [
                {
                  id: 'posts',
                  label: `Minhas Publicações (${myPosts.length})`,
                  icon: MessageCircle,
                },
                {
                  id: 'teams',
                  label: `Meu Time e Ídolos (${(myTeam ? 1 : 0) + myIdols.length})`,
                  icon: Heart,
                },
                {
                  id: 'ranking',
                  label: 'Ranking de Mais Fãs',
                  icon: Award,
                },
                {
                  id: 'community',
                  label: `Torcedores (${torcedores.length})`,
                  icon: Users,
                },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = subTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSubTab(t.id)}
                  className={`min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#22c55e] text-slate-950'
                      : 'bg-[#101713] border border-white/10 text-slate-300 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: MINHAS PUBLICAÇÕES + COMPOSER */}
          {subTab === 'posts' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Inline Post Composer */}
              <form
                onSubmit={(e) => void handleCreateProfilePost(e)}
                className="lg:col-span-5 bg-[#101713] border border-white/10 rounded-2xl p-5 space-y-3.5 lg:sticky lg:top-18"
              >
                <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
                  <Plus className="w-5 h-5 text-[#22c55e]" />
                  <span>Publicar no Meu Perfil e Feed</span>
                </h2>
                <p className="text-xs text-slate-400">
                  Suas publicações aparecem tanto no Feed inicial quanto aqui na sua página de perfil.
                </p>

                <textarea
                  rows={4}
                  required
                  value={postText}
                  onChange={(e) => setPostText(e.target.value)}
                  placeholder={`O que você está achando da rodada, ${currentUser.nome}?`}
                  className="w-full p-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22c55e]"
                />

                <label
                  htmlFor="profile-post-image"
                  className="min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-dashed border-white/20 hover:border-[#22c55e]/60 flex items-center gap-2 text-xs text-slate-300 cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4 text-[#22c55e] shrink-0" />
                  <span className="truncate">
                    {postFile ? postFile.name : 'Anexar foto (compressão automática)'}
                  </span>
                  <input
                    id="profile-post-image"
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handlePostFileChange(e)}
                    className="hidden"
                  />
                </label>

                {postCompressionInfo && (
                  <p className="text-xs text-[#22c55e]">{postCompressionInfo}</p>
                )}

                {postPreview && (
                  <div className="relative rounded-xl overflow-hidden border border-white/10">
                    <img
                      src={postPreview}
                      alt="Prévia da foto"
                      className="w-full h-44 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setPostFile(null);
                        setPostPreview(null);
                        setPostCompressionInfo(null);
                      }}
                      className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/75 text-white flex items-center justify-center cursor-pointer"
                      aria-label="Remover foto"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submittingPost || !postText.trim()}
                  className="w-full min-h-[46px] rounded-xl bg-[#22c55e] text-slate-950 text-sm font-bold flex items-center justify-center gap-2 hover:bg-emerald-400 disabled:opacity-50 cursor-pointer"
                >
                  {submittingPost && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Publicar Agora</span>
                </button>
              </form>

              {/* User's Own Posts Feed */}
              <div className="lg:col-span-7 space-y-4">
                {myPosts.length === 0 ? (
                  <div className="bg-[#101713] border border-white/10 rounded-2xl p-8 text-center space-y-2">
                    <MessageCircle className="w-8 h-8 text-[#22c55e] mx-auto" />
                    <h3 className="font-display text-2xl font-bold text-white">
                      Você ainda não tem publicações
                    </h3>
                    <p className="text-sm text-slate-400">
                      Escreva sua primeira postagem ao lado para ela aparecer aqui no seu perfil e no Feed inicial.
                    </p>
                  </div>
                ) : (
                  myPosts.map((post) => {
                    const comments = comentariosByPost[post.id] ?? [];
                    const isCommentsOpen = !!expandedComments[post.id];
                    const isLiked = !!likedPostIds[post.id];

                    return (
                      <article
                        key={post.id}
                        className="bg-[#101713] border border-white/10 rounded-2xl overflow-hidden"
                      >
                        <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-full bg-[#22c55e]/15 border border-[#22c55e]/35 flex items-center justify-center text-[#22c55e] font-display font-bold text-base shrink-0">
                              {post.autor_nome.slice(0, 2).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-white truncate">
                                {post.autor_nome}
                              </p>
                              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                                <span>{post.autor_tipo}</span>
                                <span aria-hidden="true">·</span>
                                <span>{formatRelativeDate(post.criado_em)}</span>
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => void deletePost(post.id)}
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                            aria-label="Excluir minha publicação"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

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

                        <div className="px-4 pt-3.5 pb-2">
                          <p className="text-[15px] leading-relaxed text-slate-200 whitespace-pre-line">
                            {post.conteudo}
                          </p>
                        </div>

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

                        {isCommentsOpen && (
                          <div className="px-4 py-3 bg-[#0C120F] border-t border-white/10 space-y-3">
                            {comments.length === 0 ? (
                              <p className="text-xs text-slate-400">Nenhum comentário ainda.</p>
                            ) : (
                              <div className="space-y-2">
                                {comments.map((c) => (
                                  <div key={c.id} className="text-sm">
                                    <div className="flex items-center gap-1.5 text-xs text-slate-400">
                                      <span className="font-semibold text-slate-200">
                                        {c.autor_nome}
                                      </span>
                                      <span aria-hidden="true">·</span>
                                      <span>{formatRelativeDate(c.criado_em)}</span>
                                    </div>
                                    <p className="text-slate-300 text-sm mt-0.5">{c.texto}</p>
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
                                    void handleSendComment(post.id);
                                  }
                                }}
                                placeholder="Escreva um comentário..."
                                className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#141D18] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#22c55e]"
                              />
                              <button
                                type="button"
                                onClick={() => void handleSendComment(post.id)}
                                className="min-h-[44px] min-w-[44px] px-3 rounded-xl bg-[#22c55e] text-slate-950 font-semibold flex items-center justify-center hover:bg-emerald-400 cursor-pointer"
                                aria-label="Enviar comentário"
                              >
                                <Send className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* TAB 2: MEU TIME (1 CLUBE) E ÍDOLOS (QUANTOS QUISER) */}
          {subTab === 'teams' && (
            <div className="space-y-5">
              <section className="bg-[#101713] border border-white/10 rounded-2xl p-5 space-y-4">
                <div>
                  <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
                    <Heart className="w-5 h-5 text-[#22c55e]" />
                    <span>Meu Time do Coração (apenas 1 clube)</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Na rede social você escolhe 1 clube que você torce. Para trocar, basta tocar no outro clube.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {times.map((t) => {
                    const isFav = currentUser.favoriteTeamIds[0] === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => void toggleCurrentUserTeam(t.id)}
                        className={`min-h-[56px] px-3.5 py-3 rounded-xl border flex items-center justify-between gap-2 text-left cursor-pointer transition-colors ${
                          isFav
                            ? 'bg-[#22c55e]/15 border-[#22c55e] text-white'
                            : 'bg-[#0B100D] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <TeamCrest team={t} size="xs" />
                          <div className="min-w-0">
                            <span className="text-sm font-semibold truncate block">
                              {t.nome}
                            </span>
                            <span className="text-[11px] text-slate-400">{t.sigla}</span>
                          </div>
                        </div>
                        {isFav && <Check className="w-4 h-4 text-[#22c55e] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="bg-[#101713] border border-white/10 rounded-2xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
                      <Star className="w-5 h-5 text-amber-300 fill-amber-300" />
                      <span>Jogadores que Você é Fã ({myIdols.length})</span>
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Você pode virar fã de quantos jogadores quiser e acompanhar suas atuações.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-2 relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={idolSearch}
                      onChange={(e) => setIdolSearch(e.target.value)}
                      placeholder="Buscar jogador por nome ou apelido..."
                      className="w-full min-h-[42px] pl-9 pr-3 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white placeholder:text-slate-500"
                    />
                  </div>
                  <select
                    value={idolTeamFilter}
                    onChange={(e) => setIdolTeamFilter(e.target.value)}
                    className="min-h-[42px] px-3 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
                  >
                    <option value="all">Todos os clubes</option>
                    {times.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.nome}
                      </option>
                    ))}
                  </select>
                </div>

                {filteredIdolCandidates.length === 0 ? (
                  <p className="text-sm text-slate-400 text-center py-6">
                    Nenhum jogador encontrado com esse filtro.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {filteredIdolCandidates.map((a) => {
                      const club = getTimeById(a.time_id);
                      const isFan = isFanOfAthlete(a.id);
                      const fansCount = getAthleteFanCount(a.id);
                      const apelido = ligaMeta.athleteExtraById[a.id]?.apelido;

                      return (
                        <div
                          key={a.id}
                          className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                            isFan
                              ? 'bg-amber-400/10 border-amber-400/50'
                              : 'bg-[#0B100D] border-white/10'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {a.foto_url ? (
                              <ResilientImage
                                src={a.foto_url}
                                alt={a.nome}
                                className="w-10 h-10 rounded-full object-cover shrink-0 border border-white/10"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-xs font-bold text-slate-200 shrink-0">
                                {(apelido || a.nome).slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-white truncate">
                                {apelido || a.nome}
                              </p>
                              <p className="text-xs text-slate-400 truncate tabular-nums">
                                {club?.sigla ?? 'LIGA'} · {a.posicao} · {a.gols} gol(s) ·{' '}
                                {fansCount} fã(s)
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => toggleFavoriteAthlete(a.id)}
                            className={`min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                              isFan
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-white/10 text-white hover:bg-white/15'
                            }`}
                          >
                            <Star className={`w-3.5 h-3.5 ${isFan ? 'fill-slate-950' : ''}`} />
                            <span>{isFan ? 'Sou Fã' : 'Virar Fã'}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* TAB 3: RANKING DE JOGADORES COM MAIS FÃS */}
          {subTab === 'ranking' && (
            <section className="bg-[#101713] border border-white/10 rounded-2xl p-5 space-y-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-300" />
                  <span>Ranking de Jogadores com Mais Fãs</span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Os atletas com maior torcida na rede social da liga. Toque em Virar Fã para apoiar seus ídolos!
                </p>
              </div>

              {fanRanking.length === 0 ? (
                <p className="text-sm text-slate-400 py-8 text-center">
                  Nenhum jogador cadastrado na liga ainda.
                </p>
              ) : (
                <div className="divide-y divide-white/5">
                  {fanRanking.map(({ atleta, fansCount }, idx) => {
                    const club = getTimeById(atleta.time_id);
                    const isFan = isFanOfAthlete(atleta.id);
                    const apelido = ligaMeta.athleteExtraById[atleta.id]?.apelido;

                    return (
                      <div
                        key={atleta.id}
                        className="py-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`font-mono-num text-sm font-bold w-7 ${
                              idx < 3 ? 'text-amber-300' : 'text-slate-500'
                            }`}
                          >
                            {idx + 1}º
                          </span>
                          {atleta.foto_url ? (
                            <ResilientImage
                              src={atleta.foto_url}
                              alt={atleta.nome}
                              className="w-10 h-10 rounded-full object-cover shrink-0 border border-white/10"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-xs font-bold text-slate-200 shrink-0">
                              {(apelido || atleta.nome).slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <TeamCrest team={club} size="xs" />
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-white truncate">
                              {apelido || atleta.nome}
                            </p>
                            <p className="text-xs text-slate-400 truncate">
                              {club?.nome ?? 'Liga'} · {atleta.posicao} · {atleta.gols} gol(s)
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <span className="font-display text-2xl font-extrabold text-amber-300 tabular-nums">
                            {fansCount}{' '}
                            <span className="text-xs font-sans font-normal text-slate-400">
                              fã(s)
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleFavoriteAthlete(atleta.id)}
                            className={`min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                              isFan
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-white/10 text-white hover:bg-white/15'
                            }`}
                          >
                            <Star className={`w-3.5 h-3.5 ${isFan ? 'fill-slate-950' : ''}`} />
                            <span>{isFan ? 'Sou Fã' : 'Virar Fã'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* TAB 4: COMUNIDADE DE TORCEDORES */}
          {subTab === 'community' && (
            <section className="bg-[#101713] border border-white/10 rounded-2xl p-5 space-y-3">
              <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-[#22c55e]" />
                <span>Torcedores Cadastrados ({torcedores.length})</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {torcedores.map((fan) => {
                  const favTeam = getTimeById(fan.time_favorito_id);
                  const idolCount = ligaMeta.fanIdolsByUserId?.[fan.id]?.length ?? 0;
                  return (
                    <button
                      key={fan.id}
                      type="button"
                      onClick={() =>
                        openUserSocialProfile({
                          nome: fan.nome,
                          tipo: 'Torcedor',
                          perfilId: fan.id,
                        })
                      }
                      className="p-3.5 rounded-xl bg-[#0B100D] border border-white/10 hover:border-[#22c55e]/50 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#101713] border border-white/10 flex items-center justify-center shrink-0">
                          {fan.avatar_url ? (
                            <ResilientImage
                              src={fan.avatar_url}
                              alt={fan.nome}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-xs font-bold text-[#22c55e]">
                              {fan.nome.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">{fan.nome}</p>
                          <p className="text-xs text-slate-400 truncate">
                            {fan.email}
                            {idolCount > 0 ? ` · ${idolCount} ídolo(s)` : ''}
                          </p>
                        </div>
                      </div>

                      {favTeam && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <TeamCrest team={favTeam} size="xs" />
                          <span className="text-xs font-bold text-[#22c55e]">{favTeam.sigla}</span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}

      <ClubDetailModal
        clubId={inspectedClubId}
        onClose={() => setInspectedClubId(null)}
        onSelectAthlete={(id) => {
          setInspectedClubId(null);
          setInspectedAthleteId(id);
        }}
        onManageFavorites={
          currentUser
            ? () => {
                setInspectedClubId(null);
                setSubTab('teams');
              }
            : undefined
        }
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
