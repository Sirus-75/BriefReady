import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

interface CubeFaceConfig {
  label: string;
  sublabel: string;
  bg: string;
  accent: string;
  tiles: Array<{ text: string; tone: 'confirmed' | 'unclear' | 'missing' | 'ink' }>;
  transform: string;
}

const TILE_STYLES: Record<'confirmed' | 'unclear' | 'missing' | 'ink', string> = {
  confirmed: 'bg-[#1f422c]/90 border-[#4dba8f]/50 text-[#d9f5e6]',
  unclear: 'bg-[#5c3d14]/90 border-[#cb922a]/60 text-[#f9ebd2]',
  missing: 'bg-[#5a221c]/90 border-[#d66a5c]/55 text-[#f7dedb]',
  ink: 'bg-[#271c14]/90 border-[#804e30]/60 text-[#f3e7d0]',
};

const CUBE_SIZE = 236;
const HALF = CUBE_SIZE / 2;

const FACES: CubeFaceConfig[] = [
  {
    label: '01 · RAW REQUEST',
    sublabel: 'Vague Client Input',
    bg: 'bg-[#d6cbb6]',
    accent: 'text-[#804e30]',
    transform: `translateZ(${HALF}px)`,
    tiles: [
      { text: '“Make it modern”', tone: 'unclear' },
      { text: 'Portfolio site', tone: 'confirmed' },
      { text: 'Booking?', tone: 'missing' },
      { text: 'Dark theme', tone: 'confirmed' },
      { text: '“ASAP!”', tone: 'unclear' },
      { text: 'Payments?', tone: 'missing' },
      { text: 'Gallery page', tone: 'confirmed' },
      { text: 'Copy owner?', tone: 'missing' },
      { text: 'Contact form', tone: 'confirmed' },
    ],
  },
  {
    label: '02 · 3-TAG ENGINE',
    sublabel: 'Evidence Classification',
    bg: 'bg-[#c9baa0]',
    accent: 'text-[#271c14]',
    transform: `rotateY(180deg) translateZ(${HALF}px)`,
    tiles: [
      { text: 'Confirmed', tone: 'confirmed' },
      { text: 'Confirmed', tone: 'confirmed' },
      { text: 'Confirmed', tone: 'confirmed' },
      { text: 'Unclear', tone: 'unclear' },
      { text: 'Source Quote', tone: 'ink' },
      { text: 'Unclear', tone: 'unclear' },
      { text: 'Missing', tone: 'missing' },
      { text: 'Missing', tone: 'missing' },
      { text: 'Conflict?', tone: 'unclear' },
    ],
  },
  {
    label: '03 · BLUEPRINT',
    sublabel: 'Page-by-Page Spec',
    bg: 'bg-[#cfc2a9]',
    accent: 'text-[#804e30]',
    transform: `rotateY(90deg) translateZ(${HALF}px)`,
    tiles: [
      { text: 'Home', tone: 'confirmed' },
      { text: 'Hero CTA', tone: 'unclear' },
      { text: 'Gallery', tone: 'confirmed' },
      { text: 'Categories', tone: 'missing' },
      { text: 'About', tone: 'confirmed' },
      { text: 'Contact', tone: 'confirmed' },
      { text: 'Booking', tone: 'unclear' },
      { text: 'Checklist', tone: 'ink' },
      { text: 'PDF Brief', tone: 'ink' },
    ],
  },
  {
    label: '04 · SCOPE RADAR',
    sublabel: 'Shared Living Brief',
    bg: 'bg-[#d6cbb6]',
    accent: 'text-[#271c14]',
    transform: `rotateY(-90deg) translateZ(${HALF}px)`,
    tiles: [
      { text: 'v1 Draft', tone: 'ink' },
      { text: 'Client Link', tone: 'ink' },
      { text: 'Manual Entry', tone: 'ink' },
      { text: 'Diff Track', tone: 'confirmed' },
      { text: 'Sign-off', tone: 'confirmed' },
      { text: 'No Creep', tone: 'confirmed' },
      { text: 'Audit Log', tone: 'ink' },
      { text: 'RLS Lock', tone: 'confirmed' },
      { text: 'v2 Agreed', tone: 'confirmed' },
    ],
  },
  {
    label: '05 · QUESTIONS',
    sublabel: 'Impact-Ranked',
    bg: 'bg-[#e2d7c2]',
    accent: 'text-[#804e30]',
    transform: `rotateX(90deg) translateZ(${HALF}px)`,
    tiles: [
      { text: 'Q1: Slots?', tone: 'missing' },
      { text: 'Q2: Pay?', tone: 'missing' },
      { text: 'Q3: Copy?', tone: 'unclear' },
      { text: 'High Impact', tone: 'missing' },
      { text: 'No Repeats', tone: 'confirmed' },
      { text: 'Brand Refs', tone: 'unclear' },
      { text: 'Deadline?', tone: 'missing' },
      { text: 'Email Alert', tone: 'ink' },
      { text: 'Verified', tone: 'confirmed' },
    ],
  },
  {
    label: '06 · SECURITY',
    sublabel: 'Hardened by Default',
    bg: 'bg-[#362b24]',
    accent: 'text-[#cb922a]',
    transform: `rotateX(-90deg) translateZ(${HALF}px)`,
    tiles: [
      { text: 'Zod Strict', tone: 'confirmed' },
      { text: 'Helmet CSP', tone: 'confirmed' },
      { text: 'Rate Limit', tone: 'confirmed' },
      { text: 'CORS List', tone: 'ink' },
      { text: 'RLS SQL', tone: 'confirmed' },
      { text: 'No Replay', tone: 'confirmed' },
      { text: 'Env Keys', tone: 'ink' },
      { text: 'Ownership', tone: 'confirmed' },
      { text: 'Audit Trail', tone: 'confirmed' },
    ],
  },
];

export const CUBE_PRESETS = [
  { label: 'Intake', rx: -18, ry: -26 },
  { label: '3-Tag Engine', rx: -14, ry: 158 },
  { label: 'Blueprint', rx: -14, ry: -108 },
  { label: 'Scope Radar', rx: -14, ry: 72 },
  { label: 'Security', rx: 72, ry: -18 },
];

export interface BriefPuzzleCubeProps {
  activePresetIndex?: number;
  autoSpinDefault?: boolean;
  showControls?: boolean;
}

export const BriefPuzzleCube: React.FC<BriefPuzzleCubeProps> = ({
  activePresetIndex,
  autoSpinDefault = true,
  showControls = true,
}) => {
  const [activePreset, setActivePreset] = useState(activePresetIndex ?? 0);
  const [isAutoSpin, setIsAutoSpin] = useState(autoSpinDefault);

  useEffect(() => {
    if (activePresetIndex !== undefined) {
      setIsAutoSpin(false);
      setActivePreset(activePresetIndex);
    }
  }, [activePresetIndex]);

  const preset = CUBE_PRESETS[activePreset] ?? CUBE_PRESETS[0];

  const handleSelect = (idx: number) => {
    setIsAutoSpin(false);
    setActivePreset(idx);
  };

  const handleCycle = () => {
    setIsAutoSpin(false);
    setActivePreset((prev) => (prev + 1) % CUBE_PRESETS.length);
  };

  return (
    <div className="flex flex-col items-center gap-5 select-none">
      {/* 3D Stage */}
      <div
        className="perspective-1200 relative flex h-[300px] w-[300px] cursor-pointer items-center justify-center sm:h-[340px] sm:w-[340px]"
        onClick={handleCycle}
        title="Click to twist the Brief Puzzle Cube"
      >
        <div className="pointer-events-none absolute h-56 w-56 rounded-full bg-[#cb922a]/20 blur-3xl" />

        <motion.div
          className="preserve-3d relative"
          style={{ width: CUBE_SIZE, height: CUBE_SIZE }}
          animate={
            isAutoSpin
              ? {
                  rotateX: [-18, -26, -12, -22, -18],
                  rotateY: [-25, 65, 155, 245, 335],
                }
              : { rotateX: preset.rx, rotateY: preset.ry }
          }
          transition={
            isAutoSpin
              ? { duration: 24, repeat: Infinity, ease: 'linear' }
              : { type: 'spring', stiffness: 120, damping: 16 }
          }
          whileHover={{ scale: 1.04 }}
        >
          {FACES.map((face) => (
            <div
              key={face.label}
              className={`absolute inset-0 flex flex-col border-2 border-[#804e30] p-2.5 shadow-2xl ${face.bg}`}
              style={{
                transform: face.transform,
                borderRadius: '8px',
                backfaceVisibility: 'hidden',
              }}
            >
              <div className="mb-1.5 flex items-center justify-between border-b border-[#804e30]/35 pb-1">
                <span className={`font-mono text-[9px] font-bold tracking-wider ${face.accent}`}>
                  {face.label}
                </span>
                <span className="font-mono text-[8px] opacity-70 text-[#271c14]">
                  {face.sublabel.split(' ')[0]}
                </span>
              </div>
              <div className="grid flex-1 grid-cols-3 grid-rows-3 gap-1.5">
                {face.tiles.map((tile, i) => (
                  <div
                    key={i}
                    className={`flex items-center justify-center rounded border px-1 text-center font-mono text-[9px] font-semibold leading-tight shadow-inner ${TILE_STYLES[tile.tone]}`}
                  >
                    {tile.text}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </motion.div>
      </div>

      {showControls && (
        <>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {CUBE_PRESETS.map((p, idx) => {
              const active = !isAutoSpin && activePreset === idx;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => handleSelect(idx)}
                  className={`wabi-pill border px-2.5 py-1 font-mono text-[10px] font-semibold transition ${
                    active
                      ? 'border-[#cb922a] bg-[#362b24] text-[#f3e7d0]'
                      : 'border-[#804e30]/60 bg-[#d6cbb6]/90 text-[#271c14] hover:bg-[#e2d7c2]'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setIsAutoSpin((v) => !v)}
              className="wabi-pill border border-[#804e30]/50 bg-[#0b0f17]/70 px-2.5 py-1 font-mono text-[10px] font-medium text-[#cb922a] transition hover:border-[#cb922a]"
            >
              {isAutoSpin ? 'Pause Spin' : 'Auto Spin'}
            </button>
          </div>
          <p className="font-mono text-[11px] text-[#d6cbb6]/65">
            Click cube or choose a face to inspect the BriefReady pipeline
          </p>
        </>
      )}
    </div>
  );
};
