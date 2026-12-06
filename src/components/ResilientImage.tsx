import React, { useState } from 'react';
import { Trophy } from 'lucide-react';

interface ResilientImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  className = '',
  fallbackLabel,
}) => {
  const [hasError, setHasError] = useState(false);

  if (!src || hasError) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#102218] via-[#0B1410] to-[#080C0A] text-emerald-400/70 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Trophy className="w-8 h-8 mb-2 opacity-70" />
        {fallbackLabel && (
          <span className="text-xs font-medium text-slate-400 px-4 text-center">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
};
