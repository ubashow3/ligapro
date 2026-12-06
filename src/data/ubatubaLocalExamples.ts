import {
  Atleta,
  Campeonato,
  Comentario,
  EventoPartida,
  Partida,
  Perfil,
  Post,
  Time,
} from '../types/league';
import {
  UBATUBA_PRESET_CHAMP,
  UBATUBA_PRESET_CLUBS,
} from './ubatubaPreset';

export const UBATUBA_SAMPLE_CHAMPS: Campeonato[] = [
  {
    id: 'local-c1',
    nome: UBATUBA_PRESET_CHAMP.nome,
    temporada: UBATUBA_PRESET_CHAMP.temporada,
    formato: UBATUBA_PRESET_CHAMP.formato,
    status: UBATUBA_PRESET_CHAMP.status,
  },
];

export const UBATUBA_SAMPLE_TIMES: Time[] = UBATUBA_PRESET_CLUBS.map((club, idx) => ({
  id: `local-t${idx + 1}`,
  campeonato_id: 'local-c1',
  nome: club.nome,
  sigla: club.sigla,
  escudo_url: null,
  aprovado: true,
  taxa_paga: true,
  pontos: 0,
  jogos: 0,
  vitorias: 0,
  empates: 0,
  derrotas: 0,
  gols_pro: 0,
  gols_contra: 0,
}));

export const UBATUBA_SAMPLE_ATLETAS: Atleta[] = UBATUBA_PRESET_CLUBS.flatMap(
  (club, clubIdx) =>
    club.players.map((player, pIdx) => ({
      id: `local-a-${clubIdx + 1}-${pIdx + 1}`,
      perfil_id: null,
      time_id: `local-t${clubIdx + 1}`,
      nome: player.nome,
      numero_camisa: player.numero_camisa,
      posicao: player.posicao,
      foto_url: null,
      gols: 0,
      assistencias: 0,
      cartoes_amarelos: 0,
      cartoes_vermelhos: 0,
      suspenso: false,
      craque_jogo: 0,
    }))
);

export const UBATUBA_SAMPLE_PERFIS: Perfil[] = [
  {
    id: 'local-pf1',
    nome: 'Marcos Caiçara',
    email: 'marcos.caicara@ligproubatuba.br',
    tipo: 'torcedor',
    avatar_url: null,
    time_favorito_id: 'local-t1',
  },
  {
    id: 'local-pf2',
    nome: 'Juliana Mendes',
    email: 'juliana.mendes@ligproubatuba.br',
    tipo: 'torcedor',
    avatar_url: null,
    time_favorito_id: 'local-t2',
  },
  {
    id: 'local-pf3',
    nome: 'Bruno Surfista',
    email: 'bruno.surf@ligproubatuba.br',
    tipo: 'torcedor',
    avatar_url: null,
    time_favorito_id: 'local-t3',
  },
  {
    id: 'local-pf4',
    nome: 'Camila Praia',
    email: 'camila.praia@ligproubatuba.br',
    tipo: 'torcedor',
    avatar_url: null,
    time_favorito_id: 'local-t8',
  },
  {
    id: 'local-pf5',
    nome: 'Paulo Sérgio (Árbitro)',
    email: 'arbitragem@ligproubatuba.br',
    tipo: 'arbitro',
    avatar_url: null,
    time_favorito_id: null,
  },
  {
    id: 'local-pf6',
    nome: 'Diretoria Liga Ubatubense',
    email: 'admin@ligproubatuba.br',
    tipo: 'admin',
    avatar_url: null,
    time_favorito_id: null,
  },
];

// Sem rodadas pré-geradas — campeonato zerado para geração manual pelo sistema
export const UBATUBA_SAMPLE_PARTIDAS: Partida[] = [];

export const UBATUBA_SAMPLE_EVENTOS: EventoPartida[] = [];

export const UBATUBA_SAMPLE_POSTS: Post[] = [
  {
    id: 'local-post1',
    autor_nome: 'Liga Ubatubense Oficial',
    autor_tipo: 'Administração',
    conteudo:
      'Copa Ubatuba 2026 - Série A confirmada com 8 clubes (Itaguá, Brasília, Lázaro, Estufa, Ipiranguinha, Tom Bar, Saveiros e Perequê) e início marcado para este domingo (06/12/2026)!',
    imagem_url: '/src/assets/images/feed_trophy_pitch_1796070744267.jpg',
    curtidas: 12,
    criado_em: new Date(Date.now() - 1000 * 60 * 60).toISOString(),
  },
  {
    id: 'local-post2',
    autor_nome: 'Marcos Caiçara',
    autor_tipo: 'Torcedor',
    conteudo:
      'Elencos fechados e tudo zerado para a bola rolar domingo agora em Ubatuba!',
    imagem_url: null,
    curtidas: 5,
    criado_em: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
  },
];

export const UBATUBA_SAMPLE_COMMENTS: Record<string, Comentario[]> = {
  'local-post1': [
    {
      id: 'local-cm1',
      post_id: 'local-post1',
      autor_nome: 'Marcos Caiçara',
      texto: 'Expectativa lá em cima para a 1ª rodada neste domingo!',
      criado_em: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
    },
  ],
};
