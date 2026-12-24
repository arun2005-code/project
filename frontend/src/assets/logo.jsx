import React from 'react';

const BRAND_LETTERS = ['N', 'E', 'X', 'A', 'S', 'H', 'I', 'F', 'T'];
const PORTAL_LETTERS = ['H', 'R', 'M', 'S', 'P', 'O', 'R', 'T', 'A', 'L'];

export function NexaShiftLogo({ variant = 'light', compact = false }) {
  const isDark = variant === 'dark';
  return (
    <div className="flex items-center gap-3 select-none">
      <div
        className={`nexashift-glow-badge flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
          isDark
            ? 'bg-gradient-to-br from-rose-700 via-pink-600 to-fuchsia-700 text-white'
            : 'bg-white text-rose-800'
        }`}
      >
        <svg viewBox="0 0 36 36" className="h-6 w-6" fill="none" aria-hidden="true">
          <path
            d="M8 26V10h4.2l8.6 10.6V10H25v16h-4.2L12.2 15.4V26H8Z"
            fill="currentColor"
          />
        </svg>
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className="flex items-center gap-[1.5px] text-base font-black tracking-wide">
            {BRAND_LETTERS.map((ch, idx) => (
              <span
                key={`${ch}-${idx}`}
                className={`nexashift-letter ${idx === 4 ? 'ml-1' : ''}`}
                style={{ animationDelay: `${idx * 0.3}s` }}
              >
                {ch}
              </span>
            ))}
          </div>
          <div className="mt-0.5 flex items-center gap-[1px] text-[10px] font-bold uppercase tracking-widest">
            {PORTAL_LETTERS.map((ch, idx) => (
              <span
                key={`p-${ch}-${idx}`}
                className={`hrms-portal-letter ${idx === 4 ? 'ml-1.5' : ''}`}
                style={{ animationDelay: `${idx * 0.25 + 0.15}s` }}
              >
                {ch}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export const GopiTechLogo = NexaShiftLogo;
