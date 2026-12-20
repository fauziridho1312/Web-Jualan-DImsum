import React from 'react';
import type { StoreIdentity } from '../types/store';

interface StoreLogoProps {
  identity: StoreIdentity;
  size?: number;
}

export const StoreLogo: React.FC<StoreLogoProps> = ({ identity, size = 32 }) => {
  if (identity.logoKey === 'custom' && identity.customLogoUrl) {
    return (
      <img
        src={identity.customLogoUrl}
        alt={`Logo ${identity.storeName}`}
        width={size}
        height={size}
        className="rounded-md object-cover border border-[#E7E5E4] dark:border-[#2B2F3A] shrink-0"
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <span
      className="inline-flex items-center justify-center rounded-md bg-[#B91C1C] text-white shrink-0"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {identity.logoKey === 'bamboo' ? (
        <svg viewBox="0 0 24 24" className="w-4/6 h-4/6" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M12 3v18M8 7c2 0 4 1.5 4 3.5M16 11c-2 0-4 1.5-4 3.5M7 15c2.5 0 5 1.5 5 3.5" strokeLinecap="round" />
        </svg>
      ) : identity.logoKey === 'bowl' ? (
        <svg viewBox="0 0 24 24" className="w-4/6 h-4/6" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M4 12h16a8 8 0 0 1-16 0Z" />
          <path d="M8 20h8M9 8c0-1.5 1-2 1-3M14 8c0-1.5 1-2 1-3" strokeLinecap="round" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" className="w-4/6 h-4/6" fill="none" stroke="currentColor" strokeWidth="1.8">
          <ellipse cx="12" cy="9" rx="7" ry="3" />
          <path d="M5 9v5c0 1.66 3.13 3 7 3s7-1.34 7-3V9" />
          <path d="M5 13c0 1.66 3.13 3 7 3s7-1.34 7-3" />
        </svg>
      )}
    </span>
  );
};
