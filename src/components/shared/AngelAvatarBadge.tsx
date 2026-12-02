import React from 'react';

interface AngelAvatarBadgeProps {
  name: string;
  color?: string;
  seed: number;
  isBot?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const MUTED_TONES = [
  '#d96b43',
  '#B47A3C',
  '#4A6B62',
  '#56657A',
  '#8C5C48',
  '#6E6458',
];

export const AngelAvatarBadge: React.FC<AngelAvatarBadgeProps> = ({
  name,
  seed,
  isBot = false,
  size = 'md',
}) => {
  const bg = MUTED_TONES[Math.abs(seed) % MUTED_TONES.length];
  const initial = (name.trim()[0] || 'A').toUpperCase();
  const dims =
    size === 'sm' ? 'w-8 h-8 text-xs' : size === 'lg' ? 'w-12 h-12 text-lg' : 'w-10 h-10 text-sm';

  return (
    <div
      className={`relative ${dims} rounded-xl flex items-center justify-center shrink-0 font-editorial font-extrabold text-[#1c1917] select-none`}
      style={{ backgroundColor: bg }}
    >
      <span>{initial}</span>
      {isBot && (
        <span className="absolute -bottom-1 -right-1 font-mono-tabular text-[8px] font-bold px-1 py-0.2 rounded bg-[#faf8f5] border border-[rgba(28,25,23,0.16)] text-[#a87b2d]">
          BOT
        </span>
      )}
    </div>
  );
};
