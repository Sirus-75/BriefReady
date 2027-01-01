import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { BeforeAfterShowcase } from './BeforeAfterShowcase';
import { InfiniteLoopFooter } from './InfiniteLoopFooter';
import { BriefPuzzleCube } from './ui/brief-puzzle-cube';
import { ShinyButton } from './ui/shiny-button';

interface LandingPageProps {
  onGuestLogin: (displayName: string) => Promise<void>;
  loading: boolean;
  enteringStudio?: boolean;
  error: string | null;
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

/** Single-canvas GPU-cheap floating dust particles (replaces 110 heavy DOM motion.spans + SVG filter!) */
const AmbientDustCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = window.innerWidth;
    let h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const count = w < 768 ? 38 : 72;
    const motes = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: i % 5 === 0 ? 2.1 : 1.1 + (i % 3) * 0.4,
      vx: (Math.random() - 0.5) * 0.18,
      vy: -0.14 - Math.random() * 0.24,
      alpha: 0.2 + Math.random() * 0.45,
      gold: i % 3 === 0,
    }));

    let raf = 0;
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      for (const m of motes) {
        if (!reduce) {
          m.x += m.vx;
          m.y += m.vy;
          if (m.y < -10) {
            m.y = h + 10;
            m.x = Math.random() * w;
          }
          if (m.x < -10) m.x = w + 10;
          if (m.x > w + 10) m.x = -10;
        }
        ctx.globalAlpha = m.alpha;
        ctx.fillStyle = m.gold ? '#e4b75c' : '#f7efe0';
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (!reduce) raf = requestAnimationFrame(draw);
    };
    draw();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="pointer-events-none fixed inset-0 z-[2] h-full w-full" aria-hidden="true" />;
};

export const LandingPage: React.FC<LandingPageProps> = ({
  onGuestLogin,
  loading,
  enteringStudio = false,
  error,
}) => {
  const [name, setName] = useState('Guest Freelancer');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [cubePreset, setCubePreset] = useState<number | undefined>(undefined);
  const activeTile = MODE_TILES[selectedIdx] ?? MODE_TILES[0];

  const handleStart = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    await onGuestLogin(name.trim() || 'Guest Freelancer');
  };

  return (
    <div
      className="relative min-h-screen w-full overflow-x-hidden bg-[#a99478] text-[#1a120c]"
      style={{ fontFamily: "'Zen Kaku Gothic New', sans-serif" }}
    >
      {/* Ultra-light golden open-book ambient background (GPU-cheap static layer, zero SVG filter lag) */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden opacity-[0.14]" aria-hidden="true">
        <img
          src="/landing-book-bg.jpg"
          alt=""
          className="h-full w-full object-cover object-center mix-blend-multiply"
        />
      </div>

      {/* Soft warm light wash on the left for ultra-crisp legibility */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(circle at 18% 46%, rgba(243, 231, 208, 0.36) 0%, rgba(169, 148, 120, 0) 56%)',
        }}
        aria-hidden="true"
      />

      {/* Single-canvas 60fps floating ivory & antique-gold dust particles */}
      <AmbientDustCanvas />

      {/* Portal darkening veil when entering Studio */}
      <motion.div
        aria-hidden="true"
        animate={{ opacity: enteringStudio ? 0.88 : 0 }}
        transition={{ duration: 0.55, ease: 'easeInOut' }}
        className="pointer-events-none fixed inset-0 z-[15] bg-[#0b0805]"
      />

      {/* Minimal Top Bar */}
      <header className="relative z-20 mx-auto flex h-20 w-full max-w-[1440px] items-center justify-between px-6 sm:px-12">
        <span
          className="text-2xl tracking-[0.02em] text-[#1a120c]"
          style={{ fontFamily: "'Shippori Mincho', serif", fontWeight: 800 }}
        >
          BriefReady
        </span>

        <button
          type="button"
          onClick={() => void handleStart()}
          disabled={loading || enteringStudio}
          className="neo-ink-btn wabi-pill inline-flex items-center gap-1.5 border border-[#362b24] bg-[#2c221b] px-5 py-2 text-xs font-bold text-[#f3e7d0] transition hover:bg-[#1a120c] hover:shadow-[0_0_20px_rgba(203,146,42,0.45)] disabled:opacity-60"
        >
          {loading || enteringStudio ? 'Opening...' : 'Open'}
          <ArrowRight className="h-3.5 w-3.5 text-[#f3e7d0]" />
        </button>
      </header>

      {/* Main Split Hero */}
      <main className="relative z-20 mx-auto grid min-h-[calc(100vh-5rem)] w-full max-w-[1440px] grid-cols-1 items-center gap-10 px-6 pb-12 pt-2 sm:px-12 lg:grid-cols-12">
        {/* Left Column */}
        <motion.div
          animate={{ opacity: enteringStudio ? 0.12 : 1, x: enteringStudio ? -18 : 0 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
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

          {/* 4 Tactile Mode Pills */}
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

          <form onSubmit={handleStart} className="mt-7 flex w-full max-w-lg flex-wrap items-center gap-3">
            <ShinyButton
              type="submit"
              disabled={loading || enteringStudio}
              fillColor="#1f1712"
              labelColor="#f3e7d0"
              accentColor="#38bdf8"
              accentSoftColor="#34d399"
              cornerRadius={8}
              className={`px-6 py-3 text-sm font-bold ${
                enteringStudio ? 'shadow-[0_0_32px_rgba(203,146,42,0.75)]' : ''
              }`}
              label={loading || enteringStudio ? 'Entering Studio…' : 'Open Studio'}
            >
              <span>{loading || enteringStudio ? 'Entering Studio…' : 'Open Studio'}</span>
              <ArrowRight className="h-4 w-4" />
            </ShinyButton>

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

        {/* Right Column: Clay-Beveled Obsidian Slab + Real 3D WebGL Cube (zooms in on Open Studio!) */}
        <motion.div
          animate={{
            scale: enteringStudio ? 1.18 : 1,
            zIndex: enteringStudio ? 30 : 10,
          }}
          transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
          className="relative flex justify-center lg:col-span-6 lg:justify-end"
        >
          <div className="relative w-full max-w-[600px] overflow-hidden rounded-[22px] border-[3px] border-[#8c7054]/80 bg-[#d5c6ad] p-4 shadow-[0_28px_60px_-14px_rgba(32,20,10,0.48)] sm:p-5">
            <div className="relative flex min-h-[410px] items-center justify-center overflow-hidden rounded-[16px] border border-[#4a3726] bg-[#140f0b] p-5 shadow-inner sm:min-h-[470px]">
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(circle at 46% 48%, rgba(203, 146, 42, 0.14) 0%, rgba(20, 15, 11, 0) 62%)',
                }}
              />
              <div className="relative z-10 w-full">
                <BriefPuzzleCube
                  activePresetIndex={cubePreset}
                  portalActive={enteringStudio}
                />
              </div>
            </div>
          </div>
        </motion.div>
      </main>

      {/* Scroll-down Parchment-to-Blueprint Transformation */}
      <BeforeAfterShowcase onStart={() => void handleStart()} loading={loading || enteringStudio} />

      <InfiniteLoopFooter tone="light" />
    </div>
  );
};
