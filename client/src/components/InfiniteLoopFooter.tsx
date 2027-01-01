import React from 'react';

interface InfiniteLoopFooterProps {
  /** Use 'light' on warm plaster backgrounds, 'dark' on dark/seasonal studio backgrounds. */
  tone?: 'light' | 'dark';
}

export const InfiniteLoopFooter: React.FC<InfiniteLoopFooterProps> = ({ tone = 'dark' }) => {
  const isLight = tone === 'light';

  return (
    <footer className="relative z-20 flex w-full flex-col items-center justify-center bg-transparent px-4 py-8 select-none">
      <div className="flex flex-col items-center gap-1.5 bg-transparent">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 240 120"
          role="img"
          aria-label="Infinite Loop Logo"
          className="h-9 w-[72px] sm:h-10 sm:w-20"
          style={{
            filter: isLight
              ? 'drop-shadow(0 2px 6px rgba(39,28,20,0.18))'
              : 'drop-shadow(0 0 10px rgba(233,201,130,0.42))',
          }}
        >
          <path
            fill="none"
            stroke={isLight ? '#5c3c1e' : '#e9c982'}
            strokeWidth="22"
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M62 28c-20 0-36 14.3-36 32s16 32 36 32c24 0 42-21 58-32 16-11 34-32 58-32 20 0 36 14.3 36 32s-16 32-36 32c-24 0-42-21-58-32-16-11-34-32-58-32z"
          />
        </svg>
        <div
          className={`text-[11px] font-semibold tracking-[0.26em] uppercase ${
            isLight ? 'text-[#271c14]/80' : 'text-[#fff3d6]/90'
          }`}
          style={{ fontFamily: "'Cinzel Decorative', Georgia, serif" }}
        >
          Infinite Loop
        </div>
        <div
          className={`font-mono text-[9px] uppercase tracking-[0.3em] ${
            isLight ? 'text-[#5c3c1e]/70' : 'text-[#e9c982]/75'
          }`}
        >
          Studio · BriefReady
        </div>
      </div>
    </footer>
  );
};
