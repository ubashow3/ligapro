import React, { useState } from 'react';
import { Time } from '../types/league';

interface TeamCrestProps {
  team?: Time;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  xs: 24,
  sm: 30,
  md: 40,
  lg: 56,
};

const PALETTE: [string, string][] = [
  ['#16A34A', '#F8FAFC'],
  ['#2563EB', '#F8FAFC'],
  ['#059669', '#064E3B'],
  ['#DC2626', '#1E293B'],
  ['#D97706', '#0F172A'],
  ['#0284C7', '#E2E8F0'],
];

function getTeamColors(sigla?: string): [string, string] {
  if (!sigla) return PALETTE[0];
  let hash = 0;
  for (let i = 0; i < sigla.length; i++) {
    hash = sigla.charCodeAt(i) + ((hash << 5) - hash);
  }
  return PALETTE[Math.abs(hash) % PALETTE.length];
}

export const TeamCrest: React.FC<TeamCrestProps> = ({
  team,
  size = 'md',
  className = '',
}) => {
  const [imgErr, setImgErr] = useState(false);
  const px = SIZE_MAP[size];
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');

  if (team?.escudo_url && !imgErr) {
    return (
      <img
        src={team.escudo_url}
        alt={`Escudo ${team.nome}`}
        referrerPolicy="no-referrer"
        onError={() => setImgErr(true)}
        style={{ width: px, height: px }}
        className={`rounded-full object-cover border border-white/20 bg-[#0B100D] shrink-0 ${className}`}
      />
    );
  }

  const [primary, secondary] = getTeamColors(team?.sigla);
  const code = (team?.sigla ?? 'LIGA').slice(0, 4);

  return (
    <svg
      width={px}
      height={px}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-label={team?.nome ?? 'Escudo da equipe'}
    >
      <defs>
        <clipPath id={`shield-${uid}`}>
          <path d="M10 10 C10 8 12 6 14 6 H50 C52 6 54 8 54 10 V31 C54 45 32 58 32 58 C32 58 10 45 10 31 Z" />
        </clipPath>
      </defs>

      <g clipPath={`url(#shield-${uid})`}>
        <rect x="0" y="0" width="64" height="64" fill={primary} />
        <rect x="18" y="0" width="8" height="64" fill={secondary} fillOpacity="0.88" />
        <rect x="38" y="0" width="8" height="64" fill={secondary} fillOpacity="0.88" />
        <rect x="11" y="22" width="42" height="18" rx="4" fill="#080C0A" fillOpacity="0.84" />
      </g>

      <path
        d="M10 10 C10 8 12 6 14 6 H50 C52 6 54 8 54 10 V31 C54 45 32 58 32 58 C32 58 10 45 10 31 Z"
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="2.5"
      />

      <text
        x="32"
        y="34.5"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="11.5"
        fontWeight="800"
        fontFamily="Barlow Condensed, sans-serif"
        letterSpacing="0.6"
      >
        {code}
      </text>
    </svg>
  );
};
