import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, MailOpen } from 'lucide-react';
import { BriefPuzzleCube } from './ui/brief-puzzle-cube';

interface LandingPageProps {
  onGuestLogin: (displayName: string) => Promise<void>;
  loading: boolean;
  error: string | null;
  onReplayLetter?: () => void;
}

const MODE_TILES: Array<{
  id: string;
  label: string;
  caption: string;
  presetIndex: number;
}> = [
  { id: 'intake', label: 'Intake', caption: 'Paste the raw client request — saved unchanged as source truth.', presetIndex: 0 },
  { id: 'classify', label: 'Classify', caption: 'Every claim tagged Confirmed, Unclear, or Missing with quotes.', presetIndex: 1 },
  { id: 'blueprint', label: 'Blueprint', caption: 'Turns verified scope into a clear page-by-page sitemap.', presetIndex: 2 },
  { id: 'baseline', label: 'Baseline', caption: 'Scope Radar tracks every client answer and locks sign-off.', presetIndex: 3 },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onGuestLogin,
  loading,
  error,
  onReplayLetter,
}) => {
  const [name, setName] = useState('Guest Freelancer');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [cubePreset, setCubePreset] = useState<number | undefined>(undefined);
  const activeTile = MODE_TILES[selectedIdx] ?? MODE_TILES[0];

  // Roaming warm ivory & antique-gold dust particles (matches ProofOfBug)
  const roamingMotes = useMemo(
    () =>
      Array.from({ length: 120 }, (_, i) => {
        const tier = i % 5;
        const size =
          tier === 0 || tier === 1
            ? 1.0 + (i % 3) * 0.35
            : tier === 2 || tier === 3
              ? 1.9 + (i % 3) * 0.65
              : 3.2 + (i % 2) * 1.1;
        return {
          id: i,
          left: `${(i * 37.3 + (i % 11) * 4.7) % 98}%`,
          top: `${(i * 53.7 + (i % 7) * 6.9) % 97}%`,
          size,
          dx: (i % 2 === 0 ? 1 : -1) * (12 + (i % 7) * 6),
          dy: -(14 + (i % 6) * 9),
          duration: 6.5 + (i % 9) * 1.8,
          delay: -(i % 12) * 1.1,
          isGold: i % 4 === 0,
        };
      }),
    []
  );

  const handleStart = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    await onGuestLogin(name.trim() || 'Guest Freelancer');
  };

  return (
    <div
      className="relative min-h-screen w-full overflow-hidden bg-[#a99478] text-[#1a120c]"
      style={{ fontFamily: "'Zen Kaku Gothic New', sans-serif" }}
    >
      {/* Inline SVG Plaster Grain & Lighting Filter */}
      <svg className="pointer-events-none fixed h-0 w-0" aria-hidden="true">
        <defs>
          <filter id="ws-plaster" x="0%" y="0%" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.68"
              numOctaves="4"
              seed="14"
              result="noise"
            />
            <feDiffuseLighting
              in="noise"
              lightingColor="#d6cbb6"
              surfaceScale="0.9"
              result="lit"
            >
              <feDistantLight azimuth="48" elevation="62" />
            </feDiffuseLighting>
          </filter>
        </defs>
      </svg>

      {/* Plaster wall texture (faded behind left text column for crisp legibility) */}
      <div
        className="pointer-events-none fixed inset-0 opacity-[0.2] mix-blend-multiply"
        style={{
          filter: 'url(#ws-plaster)',
          backgroundColor: '#a99478',
          WebkitMaskImage:
            'linear-gradient(100deg, transparent 0%, transparent 44%, rgba(0,0,0,0.65) 72%, rgba(0,0,0,1) 100%)',
          maskImage:
            'linear-gradient(100deg, transparent 0%, transparent 44%, rgba(0,0,0,0.65) 72%, rgba(0,0,0,1) 100%)',
        }}
        aria-hidden="true"
      />

      {/* Soft warm light wash on the left */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(circle at 18% 46%, rgba(243, 231, 208, 0.36) 0%, rgba(169, 148, 120, 0) 56%)',
        }}
        aria-hidden="true"
      />

      {/* Floating warm ivory & antique-gold dust particles */}
      <div className="pointer-events-none fixed inset-0 z-[2] overflow-hidden" aria-hidden="true">
        {roamingMotes.map((m) => (
          <motion.span
            key={m.id}
            className="absolute rounded-full"
            style={{
              left: m.left,
              top: m.top,
              width: m.size,
              height: m.size,
              backgroundColor: m.isGold ? '#e0b052' : '#f7efe0',
              boxShadow: m.isGold
                ? '0 0 10px rgba(203, 146, 42, 0.55)'
                : '0 0 8px rgba(243, 231, 208, 0.45)',
            }}
            animate={{
              x: [0, m.dx, -m.dx * 0.5, 0],
              y: [0, m.dy, m.dy * 0.35, 0],
              opacity: [0.18, 0.72, 0.32, 0.18],
            }}
            transition={{
              duration: m.duration,
              delay: m.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          />
        ))}
      </div>

      {/* Minimal ProofOfBug-style Top Bar */}
      <header className="relative z-20 mx-auto flex h-20 w-full max-w-[1440px] items-center justify-between px-6 sm:px-12">
        <span
          className="text-2xl tracking-[0.02em] text-[#1a120c]"
          style={{ fontFamily: "'Shippori Mincho', serif", fontWeight: 800 }}
        >
          BriefReady
        </span>

        <div className="flex items-center gap-2.5">
          {onReplayLetter && (
            <button
              type="button"
              onClick={onReplayLetter}
              className="neo-clay wabi-pill inline-flex items-center gap-1.5 border border-[#804e30]/55 bg-[#e6dcc8] px-3.5 py-2 text-xs font-semibold text-[#271c14] transition hover:bg-[#f3e7d0]"
            >
              <MailOpen className="h-3.5 w-3.5 text-[#804e30]" />
              Letter
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleStart()}
            disabled={loading}
            className="neo-ink-btn wabi-pill inline-flex items-center gap-1.5 border border-[#362b24] bg-[#2c221b] px-5 py-2 text-xs font-bold text-[#f3e7d0] transition hover:bg-[#1a120c] disabled:opacity-60"
          >
            {loading ? 'Opening...' : 'Open'}
            <ArrowRight className="h-3.5 w-3.5 text-[#f3e7d0]" />
          </button>
        </div>
      </header>

      {/* Main Split Hero */}
      <main className="relative z-10 mx-auto grid min-h-[calc(100vh-5rem)] w-full max-w-[1440px] grid-cols-1 items-center gap-10 px-6 pb-12 pt-2 sm:px-12 lg:grid-cols-12">
        {/* Left Column: Crisp Editorial Typography + 4 Mode Pills + Open Studio */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          className="flex flex-col items-start lg:col-span-6"
        >
          <span className="mb-6 inline-block rounded-full border border-[#804e30]/25 bg-[#e3d9c6]/90 px-4 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#5e4d3e] shadow-sm">
            Evidence-Backed Brief Intelligence
          </span>

          <h1
            className="text-5xl font-extrabold leading-[1.06] tracking-[-0.02em] text-[#1a120c] sm:text-6xl lg:text-[68px]"
            style={{ fontFamily: "'Shippori Mincho', serif" }}
          >
            Every brief,
            <br />
            understood.
          </h1>

          <p className="mt-6 max-w-lg text-[15px] leading-[1.68] text-[#2c221b] sm:text-base">
            Paste any vague client message — BriefReady separates{' '}
            <strong>Confirmed</strong> facts (with exact quotes), <strong>Unclear</strong>{' '}
            wording, and <strong>Missing</strong> decisions, then lets your client clarify
            everything via email + PDF or in person.
          </p>

          {/* 4 Tactile Mode Pills (mirrors Observe / Diagnose / Question / Verify) */}
          <div className="mt-8 flex flex-wrap gap-2.5">
            {MODE_TILES.map((tile, idx) => {
              const active = selectedIdx === idx;
              return (
                <button
                  key={tile.id}
                  type="button"
                  onClick={() => {
                    setSelectedIdx(idx);
                    setCubePreset(tile.presetIndex);
                  }}
                  className={`rounded-[6px] border px-4 py-2 text-xs font-bold transition active:scale-95 ${
                    active
                      ? 'neo-ink-btn border-[#271c14] bg-[#2c221b] text-[#f3e7d0]'
                      : 'neo-clay border-[#804e30]/35 bg-[#e8dfd0] text-[#271c14] hover:bg-[#f3e7d0]'
                  }`}
                >
                  {tile.label}
                </button>
              );
            })}
          </div>

          <p className="mt-3.5 text-xs font-medium text-[#3b2f26]/90">
            {activeTile.caption}
          </p>

          {/* Guest Login Name + Open Studio CTA */}
          <form onSubmit={handleStart} className="mt-7 flex w-full max-w-lg flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={loading}
              className="neo-ink-btn inline-flex items-center justify-center gap-2 rounded-[6px] border border-[#271c14] bg-[#2c221b] px-6 py-3 text-sm font-bold text-[#f3e7d0] transition hover:bg-[#1a120c] disabled:opacity-60"
            >
              {loading ? 'Opening...' : 'Open Studio'}
              <ArrowRight className="h-4 w-4" />
            </button>

            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              placeholder="Guest display name"
              className="neo-clay-inset min-w-[190px] flex-1 rounded-[6px] border border-[#804e30]/40 bg-[#efe7d8] px-3.5 py-2.5 text-xs font-semibold text-[#271c14] placeholder-[#6b5b4e] focus:border-[#804e30] focus:outline-none"
            />
          </form>

          {error && (
            <p className="mt-3 rounded-[6px] border border-[#7f231c]/40 bg-[#f7dedb] px-3.5 py-2 text-xs font-semibold text-[#7f231c]">
              {error}
            </p>
          )}
        </motion.div>

        {/* Right Column: Clay-Beveled Obsidian Slab with Kintsugi Seam + Detailed BriefPuzzleCube */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96, x: 18 }}
          animate={{ opacity: 1, scale: 1, x: 0 }}
          transition={{ duration: 0.65, delay: 0.08 }}
          className="flex justify-center lg:col-span-6 lg:justify-end"
        >
          <div
            className="relative w-full max-w-[600px] overflow-hidden rounded-[22px] border-[3px] border-[#8c7054]/80 bg-[#d5c6ad] p-4 shadow-[0_28px_60px_-14px_rgba(32,20,10,0.48)] sm:p-5"
          >
            {/* Inner Dark Espresso Obsidian Frame */}
            <div className="relative flex min-h-[430px] items-center justify-center overflow-hidden rounded-[16px] border border-[#4a3726] bg-[#140f0b] p-5 shadow-inner sm:min-h-[470px]">
              {/* Subtle inner glow */}
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(circle at 46% 48%, rgba(203, 146, 42, 0.14) 0%, rgba(20, 15, 11, 0) 62%)',
                }}
              />

              {/* Delicate Kintsugi hairline crack (homage to ProofOfBug frame) */}
              <svg
                className="pointer-events-none absolute right-0 top-0 h-full w-48 opacity-45"
                viewBox="0 0 200 500"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M115 0 L92 110 L132 195 L98 285 L142 375 L108 500"
                  stroke="#e8dcc6"
                  strokeWidth="1.2"
                />
                <path d="M132 195 L188 212" stroke="#cb922a" strokeWidth="0.9" opacity="0.7" />
                <path d="M98 285 L52 315" stroke="#e8dcc6" strokeWidth="0.8" opacity="0.6" />
                <path d="M142 375 L195 360" stroke="#cb922a" strokeWidth="0.8" opacity="0.65" />
              </svg>

              {/* Our Detailed 3D BriefPuzzleCube */}
              <div className="relative z-10 w-full">
                <BriefPuzzleCube activePresetIndex={cubePreset} />
              </div>
            </div>
          </div>
        </motion.div>
      </main>
    </div>
  );
};
