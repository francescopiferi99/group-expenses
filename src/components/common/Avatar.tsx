import React from 'react';

/* Muted editorial tones for user avatars */
const PERSON_TONES = [
  { bg: '#2c3e50', fg: '#ffffff' },
  { bg: '#3d5a45', fg: '#ffffff' },
  { bg: '#5c4738', fg: '#ffffff' },
  { bg: '#4a4458', fg: '#ffffff' },
  { bg: '#3b5259', fg: '#ffffff' },
  { bg: '#634832', fg: '#ffffff' },
];

function hashIndex(seed: string, length: number): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  return Math.abs(hash) % length;
}

function getInitials(name: string): string {
  const parts = name
    .replace(/\(.*?\)/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const Avatar: React.FC<{
  name: string;
  avatarUrl?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  shape?: 'circle' | 'square';
  className?: string;
}> = ({ name, avatarUrl, size = 'md', shape = 'circle', className = '' }) => {
  const dims =
    size === 'xs'
      ? 'w-5 h-5 text-[10px]'
      : size === 'sm'
      ? 'w-7 h-7 text-[11px]'
      : size === 'lg'
      ? 'w-11 h-11 text-sm'
      : 'w-9 h-9 text-xs';

  const radius = shape === 'square' ? 'rounded-lg' : 'rounded-full';

  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        className={`${dims} ${radius} object-cover shrink-0 ${className}`}
      />
    );
  }

  if (shape === 'square') {
    return (
      <div
        className={`${dims} ${radius} bg-surface-container border border-border text-fg font-semibold flex items-center justify-center shrink-0 select-none ${className}`}
        title={name}
      >
        {getInitials(name)}
      </div>
    );
  }

  const tone = PERSON_TONES[hashIndex(name || 'U', PERSON_TONES.length)];
  return (
    <div
      style={{ backgroundColor: tone.bg, color: tone.fg }}
      className={`${dims} ${radius} font-medium flex items-center justify-center shrink-0 select-none ${className}`}
      title={name}
    >
      {getInitials(name)}
    </div>
  );
};

export interface AvatarStackItem {
  id: string;
  name: string;
  avatarUrl?: string | null;
}

export const AvatarGroup: React.FC<{
  items: AvatarStackItem[];
  max?: number;
  size?: 'xs' | 'sm';
}> = ({ items, max = 4, size = 'xs' }) => {
  const visible = items.slice(0, max);
  const overflow = items.length - visible.length;
  const overflowDims =
    size === 'xs' ? 'w-5 h-5 text-[9px]' : 'w-7 h-7 text-[10px]';

  return (
    <div className="flex items-center -space-x-1.5 shrink-0">
      {visible.map((item) => (
        <Avatar
          key={item.id}
          name={item.name}
          avatarUrl={item.avatarUrl}
          size={size}
          className="ring-2 ring-surface"
        />
      ))}
      {overflow > 0 && (
        <span
          className={`${overflowDims} rounded-full bg-surface-container text-fg-muted font-medium flex items-center justify-center ring-2 ring-surface tabular-nums select-none`}
        >
          +{overflow}
        </span>
      )}
    </div>
  );
};
