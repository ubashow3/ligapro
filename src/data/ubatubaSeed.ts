import { supabase } from '../lib/supabase';
import {
  UBATUBA_PRESET_CHAMP,
  UBATUBA_PRESET_CLUBS,
} from './ubatubaPreset';

export async function seedUbatubaDatabase(options?: {
  leagueCity?: string;
  leagueName?: string;
  forceSampleClubs?: boolean;
}): Promise<{
  seeded: boolean;
  message: string;
}> {
  const { data: existingChamps, error: checkErr } = await supabase
    .from('campeonatos')
    .select('id')
    .limit(1);

  if (checkErr) {
    throw new Error(`Erro ao verificar banco: ${checkErr.message}`);
  }

  if (existingChamps && existingChamps.length > 0) {
    return {
      seeded: false,
      message: 'O banco já possui dados cadastrados. Exibindo registros existentes do Supabase.',
    };
  }

  const city = options?.leagueCity?.trim() || 'Ubatuba';
  const leagueName =
    options?.leagueName?.trim() ||
    (city.toLowerCase() === 'ubatuba'
      ? 'Liga Ubatubense de Futebol'
      : `Liga de Futebol de ${city}`);
  const isCustomCity = city.toLowerCase() !== 'ubatuba' && !options?.forceSampleClubs;

  if (isCustomCity) {
    const year = String(new Date().getFullYear());
    const { error: champErr } = await supabase.from('campeonatos').insert([
      {
        nome: `Campeonato Municipal de ${city} ${year}`,
        temporada: year,
        formato: 'pontos_corridos',
        status: 'em_andamento',
      },
    ]);
    if (champErr) {
      throw new Error(`Erro ao criar campeonato inicial: ${champErr.message}`);
    }

    const { data: existingPosts } = await supabase.from('posts').select('id').limit(1);
    if (!existingPosts || existingPosts.length === 0) {
      await supabase.from('posts').insert([
        {
          autor_nome: `${leagueName}`,
          autor_tipo: 'Administração',
          conteudo: `Bem-vindo(a) ao LigaPro ${city}! O Campeonato Municipal de ${city} ${year} já está aberto no painel da liga para cadastrar os clubes, elencos e gerar as rodadas.`,
          imagem_url: '/src/assets/images/feed_trophy_pitch_1796070744267.jpg',
          curtidas: 0,
        },
      ]);
    }

    return {
      seeded: true,
      message: `Banco de dados de ${city} inicializado com o Campeonato Municipal de ${city} ${year}! Cadastre seus clubes no Painel da Liga.`,
    };
  }

  // 1. Insert 1 Championship starting Sunday 06/12/2026
  const { data: champs, error: champErr } = await supabase
    .from('campeonatos')
    .insert([
      {
        nome: UBATUBA_PRESET_CHAMP.nome,
        temporada: UBATUBA_PRESET_CHAMP.temporada,
        formato: UBATUBA_PRESET_CHAMP.formato,
        status: UBATUBA_PRESET_CHAMP.status,
      },
    ])
    .select();

  if (champErr || !champs || champs.length === 0) {
    throw new Error(`Erro ao inserir campeonato: ${champErr?.message}`);
  }

  const champ = champs[0];

  // 2. Insert the 8 clubs with zeroed standings
  const teamsPayload = UBATUBA_PRESET_CLUBS.map((club) => ({
    campeonato_id: champ.id,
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

  const { data: insertedTeams, error: teamsErr } = await supabase
    .from('times')
    .insert(teamsPayload)
    .select();

  if (teamsErr || !insertedTeams || insertedTeams.length < UBATUBA_PRESET_CLUBS.length) {
    throw new Error(`Erro ao inserir clubes: ${teamsErr?.message}`);
  }

  // Match inserted teams back to preset clubs by name so player order is exact
  const teamByName = new Map<string, string>(
    insertedTeams.map((t) => [String(t.nome), String(t.id)])
  );

  // 3. Insert 11 zeroed athletes per club (88 total)
  const athletesPayload = UBATUBA_PRESET_CLUBS.flatMap((club) => {
    const teamId = teamByName.get(club.nome);
    if (!teamId) return [];
    return club.players.map((p) => ({
      perfil_id: null,
      time_id: teamId,
      nome: p.nome,
      numero_camisa: p.numero_camisa,
      posicao: p.posicao,
      foto_url: null,
      gols: 0,
      assistencias: 0,
      cartoes_amarelos: 0,
      cartoes_vermelhos: 0,
      suspenso: false,
      craque_jogo: 0,
    }));
  });

  const { error: athletesErr } = await supabase
    .from('atletas')
    .insert(athletesPayload);

  if (athletesErr) {
    throw new Error(`Erro ao inserir atletas: ${athletesErr.message}`);
  }

  // 4. Only seed initial perfis/posts if tables are empty
  const { data: existingPerfis } = await supabase.from('perfis').select('id').limit(1);
  if (!existingPerfis || existingPerfis.length === 0) {
    const itaguaId = teamByName.get('Itaguá') ?? null;
    await supabase.from('perfis').insert([
      {
        nome: 'Marcos Caiçara',
        email: 'marcos.caicara@ligapro.br',
        tipo: 'torcedor',
        avatar_url: null,
        time_favorito_id: itaguaId,
      },
      {
        nome: 'Paulo Sérgio (Árbitro)',
        email: 'arbitragem@ligapro.br',
        tipo: 'arbitro',
        avatar_url: null,
        time_favorito_id: null,
      },
    ]);
  }

  const { data: existingPosts } = await supabase.from('posts').select('id').limit(1);
  if (!existingPosts || existingPosts.length === 0) {
    await supabase.from('posts').insert([
      {
        autor_nome: leagueName,
        autor_tipo: 'Administração',
        conteudo:
          'Copa Ubatuba 2026 - Série A confirmada com 8 clubes (Itaguá, Brasília, Lázaro, Estufa, Ipiranguinha, Tom Bar, Saveiros e Perequê) e início neste domingo (06/12/2026)!',
        imagem_url: '/src/assets/images/feed_trophy_pitch_1796070744267.jpg',
        curtidas: 0,
      },
    ]);
  }

  return {
    seeded: true,
    message:
      'Campeonato zerado criado no Supabase: 8 clubes com 11 jogadores e 3 membros de comissão técnica cada, pronto para gerar as rodadas!',
  };
}
