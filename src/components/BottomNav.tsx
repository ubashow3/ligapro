import React from 'react';
import {
  ClipboardList,
  Flame,
  ShieldCheck,
  Trophy,
  UserCircle2,
} from 'lucide-react';
import { useLeague } from '../context/LeagueContext';
import { ActiveTab } from '../types/league';

const NAV_ITEMS: {
  id: ActiveTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'feed', label: 'Feed', icon: Flame },
  { id: 'campeonatos', label: 'Campeonatos', icon: Trophy },
  { id: 'sumula', label: 'Súmula', icon: ClipboardList },
  { id: 'perfil', label: 'Perfil', icon: UserCircle2 },
  { id: 'admin', label: 'Admin', icon: ShieldCheck },
];

export const BottomNav: React.FC = () => {
  const { activeTab, setActiveTab, partidas, role } = useLeague();
  const hasLiveMatch = partidas.some((p) => p.status === 'ao_vivo');
  const isAdmin = role === 'admin_sistema' || role === 'admin_liga';
  const visibleItems = isAdmin
    ? NAV_ITEMS
    : NAV_ITEMS.filter((item) => item.id !== 'admin');

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed bottom-0 left-0 right-0 z-40 h-15 bg-[#0B100D]/95 backdrop-blur-md border-t border-white/10"
    >
      <div
        className={`max-w-4xl mx-auto h-full grid items-center px-1 sm:px-4 ${
          isAdmin ? 'grid-cols-5' : 'grid-cols-4'
        }`}
      >
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const displayLabel =
            item.id === 'admin'
              ? role === 'admin_sistema'
                ? 'Sistema'
                : role === 'admin_liga'
                ? 'Liga'
                : 'Painel'
              : item.label;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22c55e] ${
                isActive
                  ? 'text-[#22c55e]'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="relative flex items-center justify-center">
                <Icon className="w-5 h-5" />
                {item.id === 'sumula' && hasLiveMatch && (
                  <span
                    className="absolute -top-0.5 -right-1.5 w-2 h-2 rounded-full bg-[#22c55e]"
                    aria-label="Partida ao vivo"
                  />
                )}
              </div>
              <span className="text-[11px] font-semibold tracking-tight leading-none">
                {displayLabel}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
