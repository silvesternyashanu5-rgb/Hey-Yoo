import React from 'react';

const LOGO_PRIMARY_SRC = `${import.meta.env.BASE_URL}assets/aistudio/1797028557067_594a5cc0.png`;
const LOGO_FALLBACK_SRC = `${import.meta.env.BASE_URL}pwa-192x192.png`;

export const HeyYooLogoMark: React.FC<{ className?: string }> = ({ className = 'w-14 h-14' }) => (
  <img
    src={LOGO_PRIMARY_SRC}
    alt="Hey Yoo logo"
    className={`object-contain rounded-2xl select-none shrink-0 ${className}`}
    draggable={false}
    onError={(e) => {
      const img = e.currentTarget;
      if (!img.dataset.fallbackUsed) {
        img.dataset.fallbackUsed = '1';
        img.src = LOGO_FALLBACK_SRC;
      }
    }}
  />
);

export const HeyYooWordmark: React.FC<{ size?: 'sm' | 'md' | 'lg' }> = ({ size = 'md' }) => {
  const iconSizes = {
    sm: 'w-8 h-8',
    md: 'w-12 h-12',
    lg: 'w-20 h-20',
  }[size];

  const textSizes = {
    sm: 'text-lg',
    md: 'text-xl',
    lg: 'text-2xl',
  }[size];

  return (
    <div className="inline-flex flex-col items-center gap-1 select-none">
      <HeyYooLogoMark className={iconSizes} />
      <span className={`font-display font-extrabold tracking-tight ${textSizes}`}>
        <span className="text-[#115E59]">Hey</span>{' '}
        <span className="text-[#E2674F]">Yoo</span>
      </span>
    </div>
  );
};

export const GoldVerifiedTick: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`inline-block shrink-0 align-middle ${className}`}
    role="img"
    aria-label="Verified VIP"
  >
    <title>Verified VIP</title>
    <defs>
      <linearGradient id="heyYooGoldSeal" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FBBF24" />
        <stop offset="55%" stopColor="#D97706" />
        <stop offset="100%" stopColor="#B45309" />
      </linearGradient>
    </defs>
    <path
      d="M12 2L14.6 3.7L17.7 3.5L19.1 6.3L21.8 7.8L21.5 10.9L23 13.5L21 16L21.1 19.1L18.2 20.4L16.5 22.9L13.4 22.4L12 24L10.6 22.4L7.5 22.9L5.8 20.4L2.9 19.1L3 16L1 13.5L2.5 10.9L2.2 7.8L4.9 6.3L6.3 3.5L9.4 3.7L12 2Z"
      fill="url(#heyYooGoldSeal)"
    />
    <path
      d="M8.5 12.6L10.8 14.9L15.7 9.7"
      stroke="#FFFFFF"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
