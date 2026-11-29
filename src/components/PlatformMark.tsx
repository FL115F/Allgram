import { useState } from 'react';
import { PLATFORM_META, Platform } from '../core/types';

interface PlatformMarkProps {
  platform: Platform;
  size?: number;
  showLabel?: boolean;
  className?: string;
}

export function PlatformMark({
  platform,
  size = 15,
  showLabel = false,
  className = '',
}: PlatformMarkProps) {
  const meta = PLATFORM_META[platform];

  const renderGlyph = () => {
    switch (platform) {
      case 'telegram':
        return (
          <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <path
              d="M21.2 4.3L2.8 11.4c-.9.35-.88 1.62.03 1.94l4.52 1.56 1.72 5.36c.28.86 1.38 1.07 1.96.37l2.58-3.11 4.69 3.43c.72.53 1.74.14 1.93-.73l2.63-14.4c.17-.95-.76-1.72-1.66-1.52z"
              stroke={meta.color}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path d="M7.35 14.9L18.4 7.4" stroke={meta.color} strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        );
      case 'discord':
        return (
          <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <path
              d="M8.5 6.3c2.2-.6 4.8-.6 7 0l1.1 1.6c1.4.8 2.4 2.3 2.9 4.5.3 1.5.2 3.1-.3 4.6-1.3 1-2.8 1.7-4.4 2l-.9-1.5c.6-.2 1.1-.4 1.6-.7M15.5 6.3l-1.1 1.6M8.5 6.3L7.4 7.9C6 8.7 5 10.2 4.5 12.4c-.3 1.5-.2 3.1.3 4.6 1.3 1 2.8 1.7 4.4 2l.9-1.5c-.6-.2-1.1-.4-1.6-.7"
              stroke={meta.color}
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="9.6" cy="13.2" r="1.2" fill={meta.color} />
            <circle cx="14.4" cy="13.2" r="1.2" fill={meta.color} />
          </svg>
        );
      case 'vk':
        return (
          <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect
              x="3"
              y="3"
              width="18"
              height="18"
              rx="4"
              stroke={meta.color}
              strokeWidth="1.75"
            />
            <path
              d="M7.3 9.2c.2 3.6 2 5.9 5.2 5.9h.3v-2.1c1.1.1 2 .9 2.4 2.1h2c-.5-1.6-1.5-2.6-2.5-3.1 1-.6 1.9-1.7 2.2-2.8h-1.8c-.4 1.1-1.3 2.1-2.3 2.2V9.2h-1.8v3.8c-1-.3-1.8-1.4-1.9-3.8H7.3z"
              fill={meta.color}
            />
          </svg>
        );
      case 'whatsapp':
        return (
          <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <path
              d="M20 11.7a8 8 0 0 1-11.8 7l-4.2 1.1 1.1-4.1A8 8 0 1 1 20 11.7z"
              stroke={meta.color}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M9.3 8.8c.2-.4.5-.4.8-.3l1 .5c.3.2.4.5.2.8l-.4.7c.5.9 1.3 1.7 2.2 2.2l.7-.4c.3-.2.6-.1.8.2l.5 1c.1.3.1.6-.3.8-.7.4-1.7.4-2.7-.1-1.6-.8-2.9-2.1-3.7-3.7-.5-1-.5-2-.1-2.7z"
              fill={meta.color}
            />
          </svg>
        );
    }
  };

  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${className}`}>
      {renderGlyph()}
      {showLabel && <span className="font-medium">{meta.label}</span>}
    </span>
  );
}

interface ContactAvatarProps {
  name: string;
  initials: string;
  avatarUrl?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function ContactAvatar({ name, initials, avatarUrl, size = 'md' }: ContactAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const dims =
    size === 'sm' ? 'w-8 h-8 text-xs' : size === 'lg' ? 'w-11 h-11 text-sm' : 'w-10 h-10 text-xs';

  if (avatarUrl && !imgFailed) {
    return (
      <img
        src={avatarUrl}
        alt={`Аватар ${name}`}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${dims} rounded-lg object-cover shrink-0 border border-slate-200 bg-slate-100`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${dims} rounded-lg shrink-0 border border-slate-200 bg-slate-100 text-slate-700 font-semibold flex items-center justify-center`}
    >
      {initials}
    </div>
  );
}
