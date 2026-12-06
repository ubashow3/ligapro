import React from 'react';
import { ClipboardList, Star, Store, Trophy, Users } from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import { AuthCard } from './AuthModal';

export const AuthGateScreen: React.FC = () => {
  const { leagueCity } = useLeague();

  return (
    <div className="min-h-screen bg-[#080C0A] text-slate-100 flex flex-col">
      <header className="h-14 border-b border-white/10 bg-[#080C0A]/92 px-4 sm:px-8 flex items-center justify-between">
        <span className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-white">
          LigaPro <span className="text-[#22c55e]">{leagueCity}</span>
        </span>
        <span className="text-xs text-slate-400">Acesso exclusivo para cadastrados</span>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-8 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        <div className="lg:col-span-6 space-y-6">
          <div className="space-y-3">
            <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-[1.08] text-balance">
              Entre ou cadastre-se para acessar a rede social da liga.
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
              Aqui torcedores, clubes, jogadores e lojas esportivas acompanham a resenha da rodada,
              tabelas, súmulas em tempo real e o ranking dos atletas mais seguidos de {leagueCity}.
            </p>
          </div>

          <div className="pt-4 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="flex items-start gap-3">
              <Users className="w-5 h-5 text-[#22c55e] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-white">1 Time do Coração</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Escolha o seu clube e publique fotos e comentários no feed.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Star className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-white">Fã de Vários Ídolos</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Apoie quantos jogadores quiser e movimente o ranking de fãs.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Store className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-white">Lojas de Materiais Esportivos</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Crie o perfil comercial da sua loja e apareça para atletas e clubes no feed.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <ClipboardList className="w-5 h-5 text-[#22c55e] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-white">Súmula Digital Ao Vivo</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Gols, cartões, artilharia e elenco direto do campo.
                </p>
              </div>
            </div>

            <div className="sm:col-span-2 flex items-start gap-3">
              <Trophy className="w-5 h-5 text-[#22c55e] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-white">Campeonatos e Tabelas</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Classificação atualizada automaticamente a cada partida encerrada.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 w-full">
          <AuthCard isGatePage />
        </div>
      </main>
    </div>
  );
};
