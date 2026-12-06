import { TechnicalStaffMember, Time } from '../types/league';

export interface PresetPlayer {
  nome: string;
  numero_camisa: number;
  posicao: string;
}

export interface PresetStaff {
  nome: string;
  cargo: 'Técnico' | 'Roupeiro' | 'Massagista';
}

export interface PresetClub {
  nome: string;
  sigla: string;
  players: PresetPlayer[];
  staff: PresetStaff[];
}

export const UBATUBA_PRESET_CHAMP = {
  nome: 'Copa Ubatuba 2026 - Série A',
  temporada: '2026 · Início Dom 06/12/2026',
  formato: 'pontos_corridos',
  status: 'em_andamento',
} as const;

export const UBATUBA_PRESET_CLUBS: PresetClub[] = [
  {
    nome: 'Itaguá',
    sigla: 'ITA',
    players: [
      { nome: 'Marcos Vinícius Prado', numero_camisa: 1, posicao: 'Goleiro' },
      { nome: 'Bruno César Teixeira', numero_camisa: 2, posicao: 'Lateral' },
      { nome: 'Rafael Augusto Nogueira', numero_camisa: 3, posicao: 'Defensor' },
      { nome: 'Lucas Eduardo Bastos', numero_camisa: 4, posicao: 'Defensor' },
      { nome: 'Rodrigo Santana Melo', numero_camisa: 5, posicao: 'Volante' },
      { nome: 'Felipe Henrique Gomes', numero_camisa: 6, posicao: 'Lateral' },
      { nome: 'Gabriel Barbosa Farias', numero_camisa: 7, posicao: 'Ponta' },
      { nome: 'Thiago Ribeiro Queiroz', numero_camisa: 8, posicao: 'Volante' },
      { nome: 'Matheus Oliveira Peixoto', numero_camisa: 9, posicao: 'Atacante' },
      { nome: 'Caio Fernando Rezende', numero_camisa: 10, posicao: 'Meio-campo' },
      { nome: 'Vitor Hugo Mendonça', numero_camisa: 11, posicao: 'Ponta' },
    ],
    staff: [
      { nome: 'Valdir Pereira', cargo: 'Técnico' },
      { nome: 'Adilson Moura', cargo: 'Roupeiro' },
      { nome: 'Cláudio Freitas', cargo: 'Massagista' },
    ],
  },
  {
    nome: 'Brasília',
    sigla: 'BRA',
    players: [
      { nome: 'Diego Soares Alencar', numero_camisa: 1, posicao: 'Goleiro' },
      { nome: 'André Luís Siqueira', numero_camisa: 2, posicao: 'Lateral' },
      { nome: 'Gustavo Ramos Tavares', numero_camisa: 3, posicao: 'Defensor' },
      { nome: 'Daniel Correia Brito', numero_camisa: 4, posicao: 'Defensor' },
      { nome: 'Fábio Júnior Moreira', numero_camisa: 5, posicao: 'Volante' },
      { nome: 'Leandro Batista Cunha', numero_camisa: 6, posicao: 'Lateral' },
      { nome: 'Igor Ferreira Azevedo', numero_camisa: 7, posicao: 'Ponta' },
      { nome: 'Eduardo Lima Vasconcelos', numero_camisa: 8, posicao: 'Volante' },
      { nome: 'Pedro Henrique Magalhães', numero_camisa: 9, posicao: 'Atacante' },
      { nome: 'Renato Assis Carvalho', numero_camisa: 10, posicao: 'Meio-campo' },
      { nome: 'Kauã Martins Silveira', numero_camisa: 11, posicao: 'Ponta' },
    ],
    staff: [
      { nome: 'Reginaldo Campos', cargo: 'Técnico' },
      { nome: 'Sérgio Amaral', cargo: 'Roupeiro' },
      { nome: 'Marcos Antunes', cargo: 'Massagista' },
    ],
  },
  {
    nome: 'Lázaro',
    sigla: 'LAZ',
    players: [
      { nome: 'Cássio Neres Monteiro', numero_camisa: 1, posicao: 'Goleiro' },
      { nome: 'Vinícius Rocha Guimarães', numero_camisa: 2, posicao: 'Lateral' },
      { nome: 'Alexandre Nunes Duarte', numero_camisa: 3, posicao: 'Defensor' },
      { nome: 'Henrique Dias Sampaio', numero_camisa: 4, posicao: 'Defensor' },
      { nome: 'Marcelo Vieira Cardoso', numero_camisa: 5, posicao: 'Volante' },
      { nome: 'Guilherme Costa Braga', numero_camisa: 6, posicao: 'Lateral' },
      { nome: 'Danilo Almeida Neves', numero_camisa: 7, posicao: 'Ponta' },
      { nome: 'Murilo Fonseca Pacheco', numero_camisa: 8, posicao: 'Volante' },
      { nome: 'João Victor Camargo', numero_camisa: 9, posicao: 'Atacante' },
      { nome: 'Luan Pinheiro Franco', numero_camisa: 10, posicao: 'Meio-campo' },
      { nome: 'Yuri Cavalcanti Moraes', numero_camisa: 11, posicao: 'Ponta' },
    ],
    staff: [
      { nome: 'Osvaldo Nascimento', cargo: 'Técnico' },
      { nome: 'Edson Viana', cargo: 'Roupeiro' },
      { nome: 'Hélio Miranda', cargo: 'Massagista' },
    ],
  },
  {
    nome: 'Estufa',
    sigla: 'EST',
    players: [
      { nome: 'Paulo César Machado', numero_camisa: 1, posicao: 'Goleiro' },
      { nome: 'Douglas Araujo Barros', numero_camisa: 2, posicao: 'Lateral' },
      { nome: 'Everton Santos Lacerda', numero_camisa: 3, posicao: 'Defensor' },
      { nome: 'Fernando Lopes Aguiar', numero_camisa: 4, posicao: 'Defensor' },
      { nome: 'Anderson Borges Pires', numero_camisa: 5, posicao: 'Volante' },
      { nome: 'Wesley Martins Bezerra', numero_camisa: 6, posicao: 'Lateral' },
      { nome: 'Breno Cardoso Fontes', numero_camisa: 7, posicao: 'Ponta' },
      { nome: 'Jeferson Silva Sales', numero_camisa: 8, posicao: 'Volante' },
      { nome: 'Cristiano Teixeira Mattos', numero_camisa: 9, posicao: 'Atacante' },
      { nome: 'Samuel Ribeiro Diniz', numero_camisa: 10, posicao: 'Meio-campo' },
      { nome: 'Nicolas Duarte Ferraz', numero_camisa: 11, posicao: 'Ponta' },
    ],
    staff: [
      { nome: 'Geraldo Soares', cargo: 'Técnico' },
      { nome: 'Raimundo Teles', cargo: 'Roupeiro' },
      { nome: 'Roberto Xavier', cargo: 'Massagista' },
    ],
  },
  {
    nome: 'Ipiranguinha',
    sigla: 'IPI',
    players: [
      { nome: 'Tiago Marques Couto', numero_camisa: 1, posicao: 'Goleiro' },
      { nome: 'Juliano Moraes Leitão', numero_camisa: 2, posicao: 'Lateral' },
      { nome: 'Márcio Ferreira Paiva', numero_camisa: 3, posicao: 'Defensor' },
      { nome: 'Kleber Andrade Porto', numero_camisa: 4, posicao: 'Defensor' },
      { nome: 'Adriano Costa Barreto', numero_camisa: 5, posicao: 'Volante' },
      { nome: 'Robson Oliveira Guerra', numero_camisa: 6, posicao: 'Lateral' },
      { nome: 'Patrick Sousa Rangel', numero_camisa: 7, posicao: 'Ponta' },
      { nome: 'Willian Castro Medeiros', numero_camisa: 8, posicao: 'Volante' },
      { nome: 'Wallace Alves Cordeiro', numero_camisa: 9, posicao: 'Atacante' },
      { nome: 'Alexsandro Dias Bueno', numero_camisa: 10, posicao: 'Meio-campo' },
      { nome: 'Ruan Carlos Esteves', numero_camisa: 11, posicao: 'Ponta' },
    ],
    staff: [
      { nome: 'José Carlos Batista', cargo: 'Técnico' },
      { nome: 'Gilmar Pacheco', cargo: 'Roupeiro' },
      { nome: 'Antônio Lemos', cargo: 'Massagista' },
    ],
  },
  {
    nome: 'Tom Bar',
    sigla: 'TOM',
    players: [
      { nome: 'Jean Carlos Salgado', numero_camisa: 1, posicao: 'Goleiro' },
      { nome: 'Cléber Mendes Borges', numero_camisa: 2, posicao: 'Lateral' },
      { nome: 'Rogério Farias Teles', numero_camisa: 3, posicao: 'Defensor' },
      { nome: 'Luciano Rocha Vargas', numero_camisa: 4, posicao: 'Defensor' },
      { nome: 'Evandro Nogueira Muniz', numero_camisa: 5, posicao: 'Volante' },
      { nome: 'Denis Barbosa Pinto', numero_camisa: 6, posicao: 'Lateral' },
      { nome: 'Maicon Ribeiro Cabral', numero_camisa: 7, posicao: 'Ponta' },
      { nome: 'Flávio Henrique Maia', numero_camisa: 8, posicao: 'Volante' },
      { nome: 'Júlio César Passos', numero_camisa: 9, posicao: 'Atacante' },
      { nome: 'Sandro Peixoto Vilela', numero_camisa: 10, posicao: 'Meio-campo' },
      { nome: 'Cauã Augusto Maciel', numero_camisa: 11, posicao: 'Ponta' },
    ],
    staff: [
      { nome: 'Luiz Fernando Góes', cargo: 'Técnico' },
      { nome: 'Wanderlei Prado', cargo: 'Roupeiro' },
      { nome: 'Cícero Evangelista', cargo: 'Massagista' },
    ],
  },
  {
    nome: 'Saveiros',
    sigla: 'SAV',
    players: [
      { nome: 'Wagner Silveira Ramos', numero_camisa: 1, posicao: 'Goleiro' },
      { nome: 'Alisson Correia Dorneles', numero_camisa: 2, posicao: 'Lateral' },
      { nome: 'Gilberto Azevedo Souto', numero_camisa: 3, posicao: 'Defensor' },
      { nome: 'Otávio Carvalho Guedes', numero_camisa: 4, posicao: 'Defensor' },
      { nome: 'Maurício Lima Seabra', numero_camisa: 5, posicao: 'Volante' },
      { nome: 'Heitor Gomes Coelho', numero_camisa: 6, posicao: 'Lateral' },
      { nome: 'Ramon Moreira Caldas', numero_camisa: 7, posicao: 'Ponta' },
      { nome: 'Emerson Batista Rios', numero_camisa: 8, posicao: 'Volante' },
      { nome: 'Erick Santana Galvão', numero_camisa: 9, posicao: 'Atacante' },
      { nome: 'Leonardo Brito Fonseca', numero_camisa: 10, posicao: 'Meio-campo' },
      { nome: 'Enzo Pereira Macedo', numero_camisa: 11, posicao: 'Ponta' },
    ],
    staff: [
      { nome: 'Nelson Figueiredo', cargo: 'Técnico' },
      { nome: 'Jairton Barros', cargo: 'Roupeiro' },
      { nome: 'Djalma Ferreira', cargo: 'Massagista' },
    ],
  },
  {
    nome: 'Perequê',
    sigla: 'PER',
    players: [
      { nome: 'Jonas Nascimento Braga', numero_camisa: 1, posicao: 'Goleiro' },
      { nome: 'Pablo Freitas Camargo', numero_camisa: 2, posicao: 'Lateral' },
      { nome: 'César Augusto Trindade', numero_camisa: 3, posicao: 'Defensor' },
      { nome: 'Ivanildo Moura Sampaio', numero_camisa: 4, posicao: 'Defensor' },
      { nome: 'Geovane Neves Amaral', numero_camisa: 5, posicao: 'Volante' },
      { nome: 'Elias Duarte Coutinho', numero_camisa: 6, posicao: 'Lateral' },
      { nome: 'Davi Henrique Vasques', numero_camisa: 7, posicao: 'Ponta' },
      { nome: 'Alan Rodrigues Franco', numero_camisa: 8, posicao: 'Volante' },
      { nome: 'Nathan Oliveira Chagas', numero_camisa: 9, posicao: 'Atacante' },
      { nome: 'Kauan Lopes Valente', numero_camisa: 10, posicao: 'Meio-campo' },
      { nome: 'Thales Monteiro Borges', numero_camisa: 11, posicao: 'Ponta' },
    ],
    staff: [
      { nome: 'Arnaldo Ribeiro', cargo: 'Técnico' },
      { nome: 'Moacir Galvão', cargo: 'Roupeiro' },
      { nome: 'Sidnei Alvarenga', cargo: 'Massagista' },
    ],
  },
];

function normalizeClubName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function getDefaultTechnicalStaffForClub(
  clubNome: string,
  clubId: string
): TechnicalStaffMember[] {
  const key = normalizeClubName(clubNome);
  const preset = UBATUBA_PRESET_CLUBS.find(
    (c) => normalizeClubName(c.nome) === key
  );
  if (!preset) return [];
  return preset.staff.map((member, idx) => ({
    id: `staff-${clubId}-${idx + 1}`,
    timeId: clubId,
    nome: member.nome,
    cargo: member.cargo,
  }));
}

export function buildStaffMapForTeams(
  teams: Time[]
): Record<string, TechnicalStaffMember[]> {
  const map: Record<string, TechnicalStaffMember[]> = {};
  teams.forEach((team) => {
    const staff = getDefaultTechnicalStaffForClub(team.nome, team.id);
    if (staff.length > 0) {
      map[team.id] = staff;
    }
  });
  return map;
}
