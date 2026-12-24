import React from 'react';

export function AnimatedGlowOrbs({ variant = 'workspace' }) {
  const isHero = variant === 'hero';
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div
        className={`animate-orb-1 absolute -top-20 -left-16 rounded-full blur-3xl ${
          isHero
            ? 'h-80 w-80 bg-rose-600/35'
            : 'h-96 w-96 bg-rose-500/20'
        }`}
      />
      <div
        className={`animate-orb-2 absolute top-1/3 -right-20 rounded-full blur-3xl ${
          isHero
            ? 'h-96 w-96 bg-fuchsia-700/30'
            : 'h-[26rem] w-[26rem] bg-pink-600/20'
        }`}
      />
      <div
        className={`animate-orb-3 absolute -bottom-24 left-1/3 rounded-full blur-3xl ${
          isHero
            ? 'h-72 w-72 bg-pink-700/35'
            : 'h-80 w-80 bg-fuchsia-600/20'
        }`}
      />
    </div>
  );
}
