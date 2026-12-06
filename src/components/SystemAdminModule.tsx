import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Crown,
  Flame,
  Heart,
  Loader2,
  Megaphone,
  MessageCircle,
  PauseCircle,
  Pin,
  PlayCircle,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Store,
  Trash2,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import {
  DEFAULT_FEED_ALGORITHM_SETTINGS,
  formatPhoneBR,
} from '../lib/ligaFullUtils';
import { LeagueAdminPanel } from './LeagueAdminPanel';
import { TeamCrest } from './TeamCrest';

type SystemWorkspace = 'social_and_levels' | 'league_admin';
type SocialSubSection = 'admins' | 'moderation' | 'community';

export const SystemAdminModule: React.FC = () => {
  const {
    posts,
    comentariosByPost,
    perfis,
    times,
    atletas,
    campeonatos,
    ligaMeta,
    leagueCity,
    leagueName,
    leagueAdmins,
    createLeagueAdmin,
    toggleLeagueAdminStatus,
    deleteLeagueAdmin,
    enterLeagueAdminSession,
    deletePost,
    deleteComment,
    saveSocialAnnouncement,
    togglePinPost,
    deletePerfilByAdmin,
    updateBusinessProfileExtra: _updateBusinessProfileExtra,
    toggleBusinessVerified,
    saveFeedAlgorithmSettings,
    getTimeById,
    getAthleteFanCount,
    openUserSocialProfile,
    showToast,
  } = useLeague();

  const [workspace, setWorkspace] = useState<SystemWorkspace>('social_and_levels');
  const [section, setSection] = useState<SocialSubSection>('admins');

  // Create League Admin Form
  const [showCreateForm, setShowCreateForm] = useState(
    () => leagueAdmins.length === 0
  );
  const [admNome, setAdmNome] = useState('');
  const [admEmail, setAdmEmail] = useState('');
  const [admWhatsapp, setAdmWhatsapp] = useState('');
  const [admPin, setAdmPin] = useState('');
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [confirmDeleteAdminId, setConfirmDeleteAdminId] = useState<string | null>(null);

  // Social Announcement
  const [announcementText, setAnnouncementText] = useState(
    ligaMeta.socialAnnouncement ?? ''
  );
  const [confirmDeletePostId, setConfirmDeletePostId] = useState<string | null>(null);
  const [expandedCommentsPostId, setExpandedCommentsPostId] = useState<string | null>(
    null
  );
  const [confirmDeleteFanId, setConfirmDeleteFanId] = useState<string | null>(null);

  // Feed Algorithm & Commercial Callout Settings
  const savedAlgo =
    ligaMeta.feedAlgorithmSettings ?? DEFAULT_FEED_ALGORITHM_SETTINGS;
  const [boostResenhas, setBoostResenhas] = useState<boolean>(savedAlgo.boostResenhas);
  const [adFrequencyPosts, setAdFrequencyPosts] = useState<number>(
    savedAlgo.adFrequencyPosts
  );
  const [calloutHeadline, setCalloutHeadline] = useState<string>(
    savedAlgo.businessCalloutHeadline ?? ''
  );

  useEffect(() => {
    setBoostResenhas(savedAlgo.boostResenhas);
    setAdFrequencyPosts(savedAlgo.adFrequencyPosts);
    setCalloutHeadline(savedAlgo.businessCalloutHeadline ?? '');
  }, [
    savedAlgo.adFrequencyPosts,
    savedAlgo.boostResenhas,
    savedAlgo.businessCalloutHeadline,
  ]);

  const registeredBusinesses = useMemo(
    () =>
      Object.entries(ligaMeta.businessExtraByPerfilId ?? {}).map(
        ([perfilId, extra]) => ({
          perfilId,
          perfil: perfis.find((p) => p.id === perfilId),
          extra,
        })
      ),
    [ligaMeta.businessExtraByPerfilId, perfis]
  );

  const torcedores = useMemo(
    () => perfis.filter((p) => p.tipo === 'torcedor'),
    [perfis]
  );

  const mostFollowedAthletes = useMemo(() => {
    return [...atletas]
      .map((a) => ({ atleta: a, fans: getAthleteFanCount(a.id) }))
      .sort((a, b) => b.fans - a.fans || b.atleta.gols - a.atleta.gols)
      .slice(0, 6);
  }, [atletas, getAthleteFanCount]);

  const handleCreateLeagueAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!admNome.trim() || savingAdmin) return;
    setSavingAdmin(true);
    try {
      await createLeagueAdmin({
        nome: admNome,
        email: admEmail,
        whatsapp: admWhatsapp,
        pin: admPin,
      });
      setAdmNome('');
      setAdmEmail('');
      setAdmWhatsapp('');
      setAdmPin('');
      setShowCreateForm(false);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erro ao criar Administrador da Liga.'
      );
    } finally {
      setSavingAdmin(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Didactic Control Banner for Administrador do Sistema */}
      <section className="bg-[#101713] border border-[#22c55e]/35 rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#22c55e]">
              <Crown className="w-4 h-4 shrink-0" />
              <span>Nível Máximo · {leagueName} ({leagueCity})</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Central do Administrador do Sistema
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
              Aqui você controla a <strong>Rede Social</strong> e a <strong>Liga</strong> ao mesmo tempo, de forma simples e organizada em passos claros.
            </p>
          </div>

          {/* Primary 2-World Switcher: Rede Social vs Liga */}
          <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-[#0B100D] border border-white/10 shrink-0 self-start lg:self-auto">
            <button
              type="button"
              onClick={() => setWorkspace('social_and_levels')}
              className={`min-h-[42px] px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${
                workspace === 'social_and_levels'
                  ? 'bg-[#22c55e] text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Flame className="w-4 h-4" />
              <span>Rede Social e Níveis</span>
            </button>

            <button
              type="button"
              onClick={() => setWorkspace('league_admin')}
              className={`min-h-[42px] px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${
                workspace === 'league_admin'
                  ? 'bg-[#22c55e] text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Trophy className="w-4 h-4" />
              <span>Painel da Liga ({campeonatos.length})</span>
            </button>
          </div>
        </div>

        {/* Simple, Human Guide of the Access Levels */}
        {workspace === 'social_and_levels' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-white/10">
            <div className="bg-[#0B100D] border border-white/10 rounded-2xl p-3.5 space-y-1">
              <p className="text-xs font-bold text-white flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#22c55e]" />
                <span>1. Usuário / Torcedor</span>
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">
                Escolhe apenas 1 time, segue quantos jogadores ídolos quiser e participa do Feed. Atletas dos clubes precisam se cadastrar aqui para usar a rede.
              </p>
            </div>

            <div className="bg-[#0B100D] border border-white/10 rounded-2xl p-3.5 space-y-1">
              <p className="text-xs font-bold text-white flex items-center gap-1.5">
                <ClipboardList className="w-3.5 h-3.5 text-[#22c55e]" />
                <span>2. Mesário / Árbitro</span>
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">
                Entra com e-mail e PIN para anotar nº da camisa no dia do jogo, gols e cartões na Súmula.
              </p>
            </div>

            <div className="bg-[#0B100D] border border-white/10 rounded-2xl p-3.5 space-y-1">
              <p className="text-xs font-bold text-white flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#22c55e]" />
                <span>3. Admin da Liga</span>
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">
                Criado por você abaixo com e-mail e senha. Cuida apenas dos campeonatos, clubes e finanças.
              </p>
            </div>

            <div className="bg-[#0E1B14] border border-[#22c55e]/40 rounded-2xl p-3.5 space-y-1">
              <p className="text-xs font-bold text-[#22c55e] flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5" />
                <span>4. Administrador Geral</span>
              </p>
              <p className="text-xs text-slate-300 leading-relaxed">
                Cadastrado na instalação! Ao entrar, acessa a Rede Social e o Painel da Liga juntos.
              </p>
            </div>
          </div>
        )}
      </section>

      {workspace === 'league_admin' ? (
        <LeagueAdminPanel />
      ) : (
        <div className="space-y-5">
          {/* Didactic 3-Step Tabs inside Rede Social e Níveis */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {(
              [
                {
                  id: 'admins',
                  label: `Passo 1: Administrador da Liga (${leagueAdmins.length})`,
                  icon: UserPlus,
                },
                {
                  id: 'moderation',
                  label: `Passo 2: Moderar Rede Social (${posts.length})`,
                  icon: Megaphone,
                },
                {
                  id: 'community',
                  label: `Passo 3: Torcedores e Fãs (${torcedores.length})`,
                  icon: Heart,
                },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#22c55e] text-slate-950'
                      : 'bg-[#101713] border border-white/10 text-slate-300 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* =============================================================== */}
          {/* PASSO 1: CRIAR E GERENCIAR ADMINISTRADOR DA LIGA                */}
          {/* =============================================================== */}
          {section === 'admins' && (
            <section className="space-y-4">
              <div className="bg-[#101713] border border-white/10 rounded-2xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                      Quem vai administrar os Campeonatos da Liga?
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                      O Administrador da Liga precisa ser criado aqui primeiro com e-mail e senha. Ele cuida apenas da liga (jogos, clubes, súmulas e taxas) e não altera a rede social.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowCreateForm((v) => !v)}
                    className="min-h-[42px] px-4 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>
                      {showCreateForm ? 'Fechar Formulário' : 'Criar Administrador da Liga'}
                    </span>
                  </button>
                </div>

                {showCreateForm && (
                  <form
                    onSubmit={(e) => void handleCreateLeagueAdmin(e)}
                    className="bg-[#0B100D] border border-[#22c55e]/30 rounded-2xl p-4 sm:p-5 space-y-3.5"
                  >
                    <p className="text-sm font-bold text-[#22c55e]">
                      Novo Administrador da Liga
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1">
                          Nome Completo do Responsável
                        </label>
                        <input
                          type="text"
                          required
                          value={admNome}
                          onChange={(e) => setAdmNome(e.target.value)}
                          placeholder="Ex: Carlos Eduardo (Diretor da Liga)"
                          className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#101713] border border-white/10 text-sm text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1">
                          WhatsApp (Opcional)
                        </label>
                        <input
                          type="tel"
                          value={admWhatsapp}
                          onChange={(e) => setAdmWhatsapp(formatPhoneBR(e.target.value))}
                          placeholder="(12) 99999-9999"
                          className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#101713] border border-white/10 text-sm text-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1">
                          E-mail de Login do Admin da Liga
                        </label>
                        <input
                          type="email"
                          required
                          value={admEmail}
                          onChange={(e) => setAdmEmail(e.target.value)}
                          placeholder="diretoria@ligaubatuba.br"
                          className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#101713] border border-white/10 text-sm text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-300 mb-1">
                          Senha / PIN de Acesso
                        </label>
                        <input
                          type="password"
                          required
                          minLength={4}
                          value={admPin}
                          onChange={(e) => setAdmPin(e.target.value)}
                          placeholder="Crie uma senha ou PIN (mín. 4 caracteres)"
                          className="w-full min-h-[42px] px-3.5 rounded-xl bg-[#101713] border border-white/10 text-sm text-white"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowCreateForm(false)}
                        className="min-h-[40px] px-4 rounded-xl bg-white/5 text-xs font-semibold text-slate-300 cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={savingAdmin}
                        className="min-h-[40px] px-5 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
                      >
                        {savingAdmin && <Loader2 className="w-4 h-4 animate-spin" />}
                        <span>Salvar e Liberar Administrador da Liga</span>
                      </button>
                    </div>
                  </form>
                )}

                {leagueAdmins.length === 0 ? (
                  <div className="p-6 rounded-2xl border border-dashed border-amber-400/40 bg-amber-400/5 text-center space-y-2">
                    <p className="text-sm font-bold text-amber-200">
                      Nenhum Administrador da Liga cadastrado ainda
                    </p>
                    <p className="text-xs text-slate-400 max-w-md mx-auto">
                      Preencha o formulário acima com o nome do responsável para liberar o nível de Administrador da Liga no aplicativo.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {leagueAdmins.map((adm) => {
                      const isConfirming = confirmDeleteAdminId === adm.id;
                      return (
                        <div
                          key={adm.id}
                          className="bg-[#0B100D] border border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="text-base font-bold text-white truncate">
                                {adm.nome}
                              </span>
                              <span
                                className={`text-xs font-semibold ${
                                  adm.ativo ? 'text-[#22c55e]' : 'text-amber-300'
                                }`}
                              >
                                · {adm.ativo ? 'Ativo' : 'Pausado'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 truncate">
                              {adm.email}
                              {adm.whatsapp ? ` · ${adm.whatsapp}` : ''}
                              {adm.pinHash ? ' · Protegido por PIN' : ' · Acesso direto'}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {adm.ativo && (
                              <button
                                type="button"
                                onClick={() => void enterLeagueAdminSession(adm.id)}
                                className="min-h-[38px] px-3.5 rounded-xl bg-[#22c55e]/15 border border-[#22c55e]/40 text-[#22c55e] text-xs font-bold hover:bg-[#22c55e]/25 cursor-pointer"
                              >
                                Testar como Admin da Liga
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => toggleLeagueAdminStatus(adm.id)}
                              className="min-h-[38px] px-3 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              {adm.ativo ? (
                                <>
                                  <PauseCircle className="w-3.5 h-3.5 text-amber-300" />
                                  <span>Pausar</span>
                                </>
                              ) : (
                                <>
                                  <PlayCircle className="w-3.5 h-3.5 text-[#22c55e]" />
                                  <span>Reativar</span>
                                </>
                              )}
                            </button>
                            {isConfirming ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void deleteLeagueAdmin(adm.id)}
                                  className="min-h-[38px] px-3 rounded-xl bg-rose-500 text-white text-xs font-bold cursor-pointer"
                                >
                                  Confirmar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteAdminId(null)}
                                  className="min-h-[38px] px-2.5 rounded-xl bg-white/10 text-slate-300 text-xs cursor-pointer"
                                >
                                  Não
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteAdminId(adm.id)}
                                className="min-h-[38px] px-3 rounded-xl bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 text-xs font-semibold cursor-pointer"
                              >
                                Remover
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* =============================================================== */}
          {/* PASSO 2: MODERAR REDE SOCIAL (AVISOS, POSTS E COMENTÁRIOS)      */}
          {/* =============================================================== */}
          {section === 'moderation' && (
            <section className="space-y-4">
              {/* Official System Announcement */}
              <div className="bg-[#101713] border border-white/10 rounded-2xl p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <Megaphone className="w-5 h-5 text-[#22c55e]" />
                  <h2 className="font-display text-xl font-bold text-white">
                    Aviso Oficial no Topo da Rede Social
                  </h2>
                </div>
                <p className="text-xs text-slate-400">
                  Escreva um recado importante para todos os torcedores, atletas e clubes verem assim que abrirem o Feed.
                </p>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={announcementText}
                    onChange={(e) => setAnnouncementText(e.target.value)}
                    placeholder="Ex: Domingo tem rodada dupla no Ciccillo Matarazzo a partir das 9h!"
                    className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => saveSocialAnnouncement(announcementText)}
                      className="min-h-[44px] px-4 rounded-xl bg-[#22c55e] text-slate-950 text-xs sm:text-sm font-bold cursor-pointer"
                    >
                      Publicar Aviso
                    </button>
                    {ligaMeta.socialAnnouncement && (
                      <button
                        type="button"
                        onClick={() => {
                          setAnnouncementText('');
                          saveSocialAnnouncement('');
                        }}
                        className="min-h-[44px] px-3.5 rounded-xl bg-white/5 text-xs font-semibold text-slate-300 cursor-pointer"
                      >
                        Limpar
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Algorithm & Commercial Partner Settings */}
              <div className="bg-[#101713] border border-white/10 rounded-2xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
                      <SlidersHorizontal className="w-5 h-5 text-[#22c55e]" />
                      <span>Algoritmo de Resenhas e Chamadas para Lojas Esportivas</span>
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Configure o impulso das resenhas mais comentadas e a frequência com que o algoritmo exibe chamadas para empresas de materiais esportivos no Feed.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-[#0B100D] border border-white/10 rounded-xl p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">
                        Impulso de Resenhas em Alta
                      </span>
                      <button
                        type="button"
                        onClick={() => setBoostResenhas((v) => !v)}
                        className={`min-h-[34px] px-3 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                          boostResenhas
                            ? 'bg-[#22c55e] text-slate-950'
                            : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {boostResenhas ? 'Ativo' : 'Desativado'}
                      </button>
                    </div>
                    <p className="text-xs text-slate-400">
                      Quando ativo, publicações com mais comentários, curtidas, fotos e afinidade com o time do torcedor sobem para o topo do Feed.
                    </p>
                  </div>

                  <div className="bg-[#0B100D] border border-white/10 rounded-xl p-4 space-y-2">
                    <span className="block text-xs font-bold text-white">
                      Intervalo das chamadas no Feed
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {[2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setAdFrequencyPosts(n)}
                          className={`min-h-[36px] px-3 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                            adFrequencyPosts === n
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-[#101713] border border-white/10 text-slate-300 hover:text-white'
                          }`}
                        >
                          A cada {n} posts
                        </button>
                      ))}
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Alterna chamadas para lojas de materiais esportivos, destaque de parceiros e incentivo às resenhas da rodada.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={calloutHeadline}
                    onChange={(e) => setCalloutHeadline(e.target.value)}
                    placeholder="Título personalizado da chamada comercial (opcional)"
                    className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-[#0B100D] border border-white/10 text-sm text-white placeholder:text-slate-500"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      saveFeedAlgorithmSettings({
                        boostResenhas,
                        adFrequencyPosts,
                        businessCalloutHeadline: calloutHeadline,
                      })
                    }
                    className="min-h-[42px] px-4 rounded-xl bg-[#22c55e] hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-bold shrink-0 cursor-pointer"
                  >
                    Salvar Algoritmo
                  </button>
                </div>

                {/* Registered Sports-Goods Businesses */}
                <div className="pt-3 border-t border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                      <Store className="w-4 h-4" />
                      <span>
                        Empresas e Lojas Esportivas Cadastradas ({registeredBusinesses.length})
                      </span>
                    </span>
                  </div>

                  {registeredBusinesses.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Nenhuma loja esportiva cadastrada ainda. O card de chamada no Feed convida os comerciantes locais a criarem seu perfil.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {registeredBusinesses.map(({ perfilId, perfil, extra }) => (
                        <div
                          key={perfilId}
                          className="bg-[#0B100D] border border-white/10 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-white truncate">
                              {extra.nomeFantasia || perfil?.nome}
                            </p>
                            <p className="text-slate-400 truncate">
                              {extra.segmento}
                              {extra.cidade ? ` · ${extra.cidade}` : ''}
                              {extra.whatsapp ? ` · ${extra.whatsapp}` : ''}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                openUserSocialProfile({
                                  nome: perfil?.nome ?? extra.nomeFantasia,
                                  tipo: `Loja Parceira · ${extra.segmento}`,
                                  perfilId,
                                })
                              }
                              className="min-h-[34px] px-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 font-semibold cursor-pointer"
                            >
                              Ver Vitrine
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleBusinessVerified(perfilId)}
                              className={`min-h-[34px] px-3 rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer ${
                                extra.verificado
                                  ? 'bg-[#22c55e] text-slate-950'
                                  : 'bg-amber-400/15 border border-amber-400/40 text-amber-200'
                              }`}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>
                                {extra.verificado ? 'Verificada' : 'Verificar Loja'}
                              </span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Feed Posts Moderation */}
              <div className="bg-[#101713] border border-white/10 rounded-2xl p-5 space-y-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">
                    Moderação de Publicações e Comentários ({posts.length})
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Fixe publicações importantes no topo ou remova qualquer postagem ou comentário impróprio.
                  </p>
                </div>

                {posts.length === 0 ? (
                  <p className="text-sm text-slate-400 py-6 text-center">
                    Nenhuma publicação no Feed ainda.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {posts.map((post) => {
                      const isPinned = ligaMeta.pinnedPostId === post.id;
                      const postComments = comentariosByPost[post.id] ?? [];
                      const isExpanded = expandedCommentsPostId === post.id;
                      const isConfirmingDel = confirmDeletePostId === post.id;

                      return (
                        <div
                          key={post.id}
                          className={`rounded-2xl border p-4 space-y-3 ${
                            isPinned
                              ? 'bg-[#122018] border-[#22c55e]/50'
                              : 'bg-[#0B100D] border-white/10'
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                                <span className="font-bold text-sm text-white">
                                  {post.autor_nome}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{post.autor_tipo}</span>
                                {isPinned && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-[#22c55e] font-bold">
                                      Fixado no Topo
                                    </span>
                                  </>
                                )}
                              </div>
                              <p className="text-sm text-slate-200 line-clamp-3">
                                {post.conteudo}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => togglePinPost(post.id)}
                                className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                                  isPinned
                                    ? 'bg-[#22c55e] text-slate-950'
                                    : 'bg-white/5 text-slate-200 hover:bg-white/10'
                                }`}
                              >
                                <Pin className="w-3.5 h-3.5" />
                                <span>{isPinned ? 'Desafixar' : 'Fixar'}</span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedCommentsPostId(isExpanded ? null : post.id)
                                }
                                className="min-h-[36px] px-3 rounded-xl bg-white/5 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <MessageCircle className="w-3.5 h-3.5 text-[#22c55e]" />
                                <span className="tabular-nums">
                                  Comentários ({postComments.length})
                                </span>
                              </button>

                              {isConfirmingDel ? (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      void deletePost(post.id);
                                      setConfirmDeletePostId(null);
                                    }}
                                    className="min-h-[36px] px-3 rounded-xl bg-rose-500 text-white text-xs font-bold cursor-pointer"
                                  >
                                    Apagar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeletePostId(null)}
                                    className="min-h-[36px] px-2.5 rounded-xl bg-white/10 text-slate-300 text-xs cursor-pointer"
                                  >
                                    Não
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeletePostId(post.id)}
                                  className="min-h-[36px] px-3 rounded-xl bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Excluir</span>
                                </button>
                              )}
                            </div>
                          </div>

                          {isExpanded && (
                            <div className="pt-3 border-t border-white/10 space-y-2">
                              {postComments.length === 0 ? (
                                <p className="text-xs text-slate-400">
                                  Nenhum comentário nesta publicação.
                                </p>
                              ) : (
                                postComments.map((c) => (
                                  <div
                                    key={c.id}
                                    className="flex items-center justify-between gap-3 bg-[#101713] rounded-xl px-3 py-2 text-xs"
                                  >
                                    <div className="min-w-0">
                                      <span className="font-bold text-white">
                                        {c.autor_nome}:{' '}
                                      </span>
                                      <span className="text-slate-300">{c.texto}</span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => void deleteComment(post.id, c.id)}
                                      className="px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 font-semibold shrink-0 cursor-pointer"
                                    >
                                      Apagar
                                    </button>
                                  </div>
                                ))
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* =============================================================== */}
          {/* PASSO 3: TORCEDORES, TIMES ESCOLHIDOS E ÍDOLOS                  */}
          {/* =============================================================== */}
          {section === 'community' && (
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Fan Accounts List */}
              <div className="lg:col-span-7 bg-[#101713] border border-white/10 rounded-2xl p-5 space-y-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">
                    Torcedores Cadastrados ({torcedores.length})
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Veja qual time cada torcedor acompanha e quantos jogadores ídolos ele segue.
                  </p>
                </div>

                {torcedores.length === 0 ? (
                  <p className="text-sm text-slate-400 py-6 text-center">
                    Nenhum torcedor cadastrado ainda.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {torcedores.map((fan) => {
                      const favTeam = getTimeById(fan.time_favorito_id);
                      const idolsCount =
                        (ligaMeta.fanIdolsByUserId?.[fan.id] ?? []).length;
                      const isConfirming = confirmDeleteFanId === fan.id;

                      return (
                        <div
                          key={fan.id}
                          className="bg-[#0B100D] border border-white/10 rounded-2xl p-3.5 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-xl bg-[#22c55e]/15 text-[#22c55e] font-bold text-xs flex items-center justify-center shrink-0">
                              {fan.nome.slice(0, 2).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-white truncate">
                                {fan.nome}
                              </p>
                              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                                <span className="truncate">
                                  Time: {favTeam?.nome ?? 'Nenhum ainda'}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums text-[#22c55e]">
                                  Fã de {idolsCount} jogador(es)
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {favTeam && <TeamCrest team={favTeam} size="xs" />}
                            {isConfirming ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    void deletePerfilByAdmin(fan.id);
                                    setConfirmDeleteFanId(null);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-rose-500 text-white text-xs font-bold cursor-pointer"
                                >
                                  Confirmar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteFanId(null)}
                                  className="px-2 py-1.5 rounded-lg bg-white/10 text-slate-300 text-xs cursor-pointer"
                                >
                                  Não
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteFanId(fan.id)}
                                className="min-h-[36px] min-w-[36px] rounded-xl bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 flex items-center justify-center cursor-pointer"
                                aria-label={`Remover ${fan.nome}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Popular Idol Players Summary */}
              <div className="lg:col-span-5 bg-[#101713] border border-white/10 rounded-2xl p-5 space-y-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
                    <Star className="w-5 h-5 text-amber-300" />
                    <span>Jogadores Mais Queridos</span>
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Ídolos escolhidos pelos torcedores na rede social.
                  </p>
                </div>

                {mostFollowedAthletes.length === 0 ? (
                  <p className="text-sm text-slate-400 py-4 text-center">
                    Nenhum atleta cadastrado ainda.
                  </p>
                ) : (
                  <div className="divide-y divide-white/5">
                    {mostFollowedAthletes.map(({ atleta, fans }) => {
                      const club = times.find((t) => t.id === atleta.time_id);
                      return (
                        <div
                          key={atleta.id}
                          className="py-3 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <TeamCrest team={club} size="xs" />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-white truncate">
                                {atleta.nome}
                              </p>
                              <p className="text-xs text-slate-400 truncate">
                                {club?.nome ?? 'Sem clube'} · {atleta.gols} gols
                              </p>
                            </div>
                          </div>
                          <span className="text-xs font-bold text-amber-300 tabular-nums shrink-0 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#22c55e]" />
                            {fans} fã(s)
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
