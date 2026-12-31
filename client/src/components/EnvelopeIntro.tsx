import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { RotateCcw, Feather, ChevronDown, ChevronUp, Sparkles, X } from 'lucide-react';
import { ParallaxCastleTransition } from './ui/parallax-scrolling';

export interface EnvelopeIntroProps {
  onAccept: () => void;
}

type EnvelopePhase = 'closed' | 'opening' | 'letter' | 'transition';

const SPRING_PAPER = { type: 'spring' as const, stiffness: 120, damping: 18 };

export const EnvelopeIntro: React.FC<EnvelopeIntroProps> = ({ onAccept }) => {
  const [phase, setPhase] = useState<EnvelopePhase>('closed');
  const [sealCracked, setSealCracked] = useState(false);
  const [flapOpen, setFlapOpen] = useState(false);
  const [sheetOut, setSheetOut] = useState(false);
  const [charterOpen, setCharterOpen] = useState(false);
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [sparking, setSparking] = useState(false);

  const [recipientName, setRecipientName] = useState('A. Builder');
  const [recipientAddress, setRecipientAddress] = useState('The Studio Before Launch\nDesk Four, Infinite Loop');

  // 3D mouse-tracking tilt for closed envelope
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const rotateX = useSpring(useTransform(mouseY, [-0.5, 0.5], [14, -14]), { stiffness: 180, damping: 20 });
  const rotateY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-16, 16]), { stiffness: 180, damping: 20 });
  const shiftX = useSpring(useTransform(mouseX, [-0.5, 0.5], [-10, 10]), { stiffness: 180, damping: 22 });
  const shiftY = useSpring(useTransform(mouseY, [-0.5, 0.5], [-8, 8]), { stiffness: 180, damping: 22 });

  const dustMotes = useMemo(
    () =>
      Array.from({ length: 56 }, (_, i) => ({
        id: i,
        left: `${(i * 37.3 + (i % 7) * 5.3) % 100}%`,
        top: `${(i * 61.7 + (i % 5) * 7.1) % 100}%`,
        size: i % 4 === 0 ? 2.6 + (i % 2) * 1.1 : 1.1 + (i % 3) * 0.75,
        duration: 6 + (i % 7) * 1.9,
        delay: -(i % 10) * 1.2,
        warmIvory: i % 3 === 0,
      })),
    []
  );

  const sparks = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => {
        const angle = (i / 24) * Math.PI * 2;
        const dist = 70 + (i % 4) * 32;
        return {
          id: i,
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist,
        };
      }),
    []
  );

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (phase !== 'closed') return;
    const r = e.currentTarget.getBoundingClientRect();
    mouseX.set((e.clientX - r.left) / r.width - 0.5);
    mouseY.set((e.clientY - r.top) / r.height - 0.5);
  };

  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  const handleBreakSeal = () => {
    if (phase !== 'closed') return;
    setPhase('opening');
    setSealCracked(true);
    window.setTimeout(() => setFlapOpen(true), 220);
    window.setTimeout(() => setSheetOut(true), 620);
    window.setTimeout(() => setPhase('letter'), 1120);
  };

  const handleReplay = () => {
    setPhase('closed');
    setSealCracked(false);
    setFlapOpen(false);
    setSheetOut(false);
    setCharterOpen(false);
    setSparking(false);
  };

  const handleAcceptInvitation = () => {
    setSparking(true);
    window.setTimeout(() => {
      setPhase('transition');
    }, 360);
  };

  return (
    <div
      className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-[#0B0D13] px-4 py-12"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      {/* Subtle atmospheric castle backdrop (fades gently in once envelope opens so letter sits over Hogwarts) */}
      <motion.div
        className="pointer-events-none fixed inset-0"
        animate={{ opacity: phase === 'closed' ? 0.16 : 0.62 }}
        transition={{ duration: 0.9, ease: 'easeOut' }}
        aria-hidden="true"
      >
        <img
          src="/castle-bg.png"
          alt=""
          className="h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0B0D13]/72 via-[#0B0D13]/45 to-[#0B0D13]/82" />
      </motion.div>

      {/* Atmospheric candlelight glow */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 70% at 50% 46%, rgba(197, 160, 89, 0.16) 0%, rgba(120, 78, 34, 0.08) 38%, rgba(11, 13, 19, 0) 72%), radial-gradient(circle at 18% 20%, rgba(197, 160, 89, 0.06) 0%, transparent 45%), radial-gradient(circle at 82% 78%, rgba(139, 30, 30, 0.08) 0%, transparent 48%)',
        }}
        aria-hidden="true"
      />

      <motion.div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse 46% 42% at 50% 47%, rgba(218, 174, 92, 0.24) 0%, rgba(168, 112, 46, 0.11) 44%, rgba(11, 13, 19, 0) 76%)',
        }}
        animate={{ opacity: [0.68, 1, 0.74, 0.68], scale: [0.97, 1.04, 0.99, 0.97] }}
        transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut' }}
        aria-hidden="true"
      />

      {/* Floating golden dust motes */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        {dustMotes.map((m) => (
          <motion.span
            key={m.id}
            className="absolute rounded-full"
            style={{
              left: m.left,
              top: m.top,
              width: m.size * 2.2,
              height: m.size * 2.2,
              background: m.warmIvory
                ? 'radial-gradient(circle, rgba(244,235,217,0.95) 0%, rgba(244,235,217,0.28) 45%, transparent 75%)'
                : 'radial-gradient(circle, rgba(217,174,91,0.95) 0%, rgba(197,160,89,0.34) 45%, transparent 75%)',
            }}
            animate={{
              y: [0, -38, 0],
              x: [0, (m.id % 2 === 0 ? 1 : -1) * 16, 0],
              opacity: [0.22, 0.85, 0.22],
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

      {/* Top-right controls */}
      <div className="fixed right-5 top-5 z-40 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setCustomModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#C5A059]/30 bg-[#141720]/80 px-3 py-1.5 text-[11px] font-medium text-[#E2D1B3] backdrop-blur transition hover:border-[#C5A059]/60 hover:bg-[#1C202C]"
          style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
        >
          <Feather className="h-3.5 w-3.5 text-[#C5A059]" />
          <span>Customize Recipient</span>
        </button>
        {phase !== 'closed' && (
          <button
            type="button"
            onClick={handleReplay}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#C5A059]/30 bg-[#141720]/80 px-3 py-1.5 text-[11px] font-medium text-[#E2D1B3] backdrop-blur transition hover:border-[#C5A059]/60 hover:bg-[#1C202C]"
            style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#C5A059]" />
            <span>Replay</span>
          </button>
        )}
        <button
          type="button"
          onClick={onAccept}
          className="inline-flex items-center gap-1 rounded-full border border-[#C5A059]/35 bg-[#141720]/80 px-3 py-1.5 text-[11px] font-medium text-[#C5A059] backdrop-blur transition hover:border-[#C5A059]/70"
          style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
        >
          <span>Skip</span>
        </button>
      </div>

      {/* Hogwarts-style 4-layer Parallax Roll Transition */}
      <AnimatePresence>
        {phase === 'transition' && <ParallaxCastleTransition onComplete={onAccept} />}
      </AnimatePresence>

      {/* Closed / Opening Envelope Stage */}
      <AnimatePresence mode="wait">
        {phase !== 'letter' ? (
          <motion.div
            key="envelope-stage"
            initial={{ opacity: 0, scale: 0.92, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={SPRING_PAPER}
            className="relative z-10 flex flex-col items-center"
            style={{ perspective: 1200 }}
          >
            <motion.div
              className="relative h-[220px] w-[min(90vw,460px)] select-none sm:h-[300px]"
              style={{
                transformPerspective: 1200,
                x: phase === 'closed' ? shiftX : 0,
                y: phase === 'closed' ? shiftY : 0,
                rotateX: phase === 'closed' ? rotateX : 0,
                rotateY: phase === 'closed' ? rotateY : 0,
                rotateZ: phase === 'closed' ? -1.8 : 0,
                transformStyle: 'preserve-3d',
              }}
            >
              {/* Aged parchment envelope body */}
              <div
                className="relative h-full w-full overflow-visible rounded-[4px] border border-[#C5A059]/45"
                style={{
                  background: 'linear-gradient(150deg, #F4EBD9 0%, #EADBBC 52%, #DECBA9 100%)',
                  boxShadow:
                    '0 25px 50px -12px rgba(0,0,0,0.75), inset 0 0 42px rgba(120, 88, 42, 0.22), inset 0 0 4px rgba(80, 52, 22, 0.35)',
                }}
              >
                {/* Sliding inner parchment sheet */}
                <motion.div
                  className="absolute inset-x-4 bottom-3 top-3 rounded-[2px] border border-[#C5A059]/40"
                  style={{
                    background: 'linear-gradient(180deg, #FAF3E3 0%, #EFE2C6 100%)',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.28)',
                    zIndex: flapOpen ? 15 : 5,
                  }}
                  animate={sheetOut ? { y: -115, opacity: 1 } : { y: 0, opacity: 0.92 }}
                  transition={SPRING_PAPER}
                >
                  <div className="flex h-full flex-col items-center justify-start p-5 text-center">
                    <span
                      className="text-[11px] uppercase tracking-[0.26em] text-[#8B1E1E]/80"
                      style={{ fontFamily: "'Cinzel Decorative', Georgia, serif" }}
                    >
                      BriefReady
                    </span>
                    <div className="mt-2 h-px w-24 bg-[#C5A059]/60" />
                  </div>
                </motion.div>

                {/* Handwritten emerald address */}
                <div className="pointer-events-none absolute bottom-6 left-7 right-7 z-20 sm:bottom-9 sm:left-10">
                  <p
                    className="text-2xl leading-none text-[#1A472A] sm:text-3xl"
                    style={{
                      fontFamily: "'Pinyon Script', cursive",
                      textShadow: '0 1px 0 rgba(255,255,255,0.45)',
                    }}
                  >
                    {recipientName}
                  </p>
                  <p
                    className="mt-1.5 whitespace-pre-line text-sm leading-snug text-[#1A472A]/85 sm:text-base"
                    style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                  >
                    {recipientAddress}
                  </p>
                </div>

                {/* Inner diagonal folds */}
                <div
                  className="pointer-events-none absolute inset-0 z-10"
                  style={{
                    background:
                      'linear-gradient(to bottom right, transparent 49.6%, rgba(120, 88, 42, 0.16) 50%, transparent 50.4%), linear-gradient(to bottom left, transparent 49.6%, rgba(120, 88, 42, 0.16) 50%, transparent 50.4%)',
                  }}
                />

                {/* Top Triangular Flap */}
                <motion.div
                  className="absolute inset-x-0 top-0 h-[58%] origin-top"
                  style={{
                    zIndex: flapOpen ? 2 : 25,
                    clipPath: 'polygon(0 0, 100% 0, 50% 100%)',
                    background: 'linear-gradient(180deg, #EFE2C8 0%, #DFCCB0 100%)',
                    boxShadow: 'inset 0 -8px 20px rgba(96, 68, 30, 0.18)',
                    borderTop: '1px solid rgba(197, 160, 89, 0.5)',
                  }}
                  animate={{ rotateX: flapOpen ? 180 : 0 }}
                  transition={SPRING_PAPER}
                />

                {/* Crimson Wax Seal ("B" for BriefReady) */}
                <motion.button
                  type="button"
                  onClick={handleBreakSeal}
                  aria-label="Break wax seal and open BriefReady invitation"
                  className="group absolute left-1/2 top-[53%] z-30 flex h-[76px] w-[76px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C5A059] sm:h-[86px] sm:w-[86px]"
                  style={{
                    background:
                      'radial-gradient(circle at 34% 30%, #B83232 0%, #8B1E1E 52%, #5A1010 100%)',
                    boxShadow:
                      '0 10px 24px rgba(0,0,0,0.55), inset 0 2px 6px rgba(255,190,160,0.3), inset 0 -4px 10px rgba(40,6,6,0.65)',
                    border: '2px solid rgba(197, 160, 89, 0.55)',
                  }}
                  animate={
                    sealCracked
                      ? { scale: [1, 0.88, 1.06, 0.72], opacity: 0 }
                      : {
                          scale: [1, 1.035, 1],
                          boxShadow: [
                            '0 10px 24px rgba(0,0,0,0.55), 0 0 0 0 rgba(197,160,89,0.2)',
                            '0 10px 28px rgba(0,0,0,0.6), 0 0 26px 4px rgba(197,160,89,0.35)',
                            '0 10px 24px rgba(0,0,0,0.55), 0 0 0 0 rgba(197,160,89,0.2)',
                          ],
                        }
                  }
                  transition={
                    sealCracked
                      ? { duration: 0.38, ease: 'easeOut' }
                      : { duration: 3.2, repeat: Infinity, ease: 'easeInOut' }
                  }
                  whileHover={phase === 'closed' ? { scale: 1.08 } : undefined}
                  whileTap={phase === 'closed' ? { scale: 0.92 } : undefined}
                >
                  <div className="flex h-[56px] w-[56px] flex-col items-center justify-center rounded-full border border-[#C5A059]/70 sm:h-[64px] sm:w-[64px]">
                    <span
                      className="text-xl font-bold leading-none text-[#E9C982] sm:text-2xl"
                      style={{
                        fontFamily: "'Cinzel Decorative', Georgia, serif",
                        textShadow: '0 1px 2px rgba(0,0,0,0.6)',
                      }}
                    >
                      B
                    </span>
                    <span
                      className="mt-0.5 text-[7px] font-semibold uppercase tracking-[0.18em] text-[#F4EBD9]/90"
                      style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                    >
                      Open
                    </span>
                  </div>
                </motion.button>
              </div>
            </motion.div>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4 }}
              className="mt-10 text-center text-sm italic tracking-wide text-[#C5A059]/85"
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
            >
              Break the crimson seal in the center to open your BriefReady letter.
            </motion.p>
          </motion.div>
        ) : (
          /* Unfolded Parchment Letter View */
          <motion.div
            key="letter-stage"
            initial={{ opacity: 0, y: 40, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={SPRING_PAPER}
            className="relative z-20 w-full max-w-2xl"
            style={{ perspective: 1400 }}
          >
            {/* Top Panel */}
            <motion.div
              initial={{ rotateX: -72, opacity: 0.2 }}
              animate={{ rotateX: 0, opacity: 1 }}
              transition={{ ...SPRING_PAPER, delay: 0.06 }}
              className="relative origin-bottom rounded-t-[6px] border-2 border-b-0 border-[#C5A059]/70 px-7 pb-6 pt-9 text-[#1F1D1A] backdrop-blur-md sm:px-12 sm:pt-11"
              style={{
                background: 'linear-gradient(180deg, rgba(248, 241, 225, 0.84) 0%, rgba(236, 222, 194, 0.82) 100%)',
                boxShadow:
                  '0 25px 50px -12px rgba(0,0,0,0.75), inset 0 0 40px rgba(120, 88, 42, 0.16)',
              }}
            >
              {/* Ornate double-gold corner filigree */}
              <span className="pointer-events-none absolute left-3 top-3 h-7 w-7 border-l-2 border-t-2 border-[#C5A059]/80" />
              <span className="pointer-events-none absolute right-3 top-3 h-7 w-7 border-r-2 border-t-2 border-[#C5A059]/80" />
              <div className="pointer-events-none absolute inset-x-4 top-4 h-px bg-gradient-to-r from-[#C5A059]/70 via-transparent to-[#C5A059]/70" />
              <div className="flex flex-col items-center text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#C5A059]/70 bg-[#1A472A]/10 shadow-inner">
                  <span
                    className="text-3xl font-bold text-[#1A472A]"
                    style={{ fontFamily: "'Cinzel Decorative', Georgia, serif" }}
                  >
                    B
                  </span>
                </div>
                <h1
                  className="mt-4 text-xl font-bold tracking-[0.14em] text-[#1A472A] sm:text-2xl"
                  style={{ fontFamily: "'Cinzel Decorative', Georgia, serif" }}
                >
                  BriefReady
                </h1>
                <p
                  className="mt-1 text-xs uppercase tracking-[0.25em] text-[#6B5432]"
                  style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
                >
                  Guild of Shared Understanding · Infinite Loop ∞
                </p>
                <div className="mt-4 h-px w-40 bg-gradient-to-r from-transparent via-[#C5A059] to-transparent" />
              </div>

              <div
                className="mt-6 space-y-4 text-[17px] leading-relaxed text-[#1F1D1A]"
                style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
              >
                <p>Dear {recipientName},</p>
                <p>
                  We are pleased to summon you to <strong>BriefReady</strong> — where vague client
                  requests are transformed into clear, evidence-backed specifications before a
                  single line of code is ever written.
                </p>
              </div>
            </motion.div>

            {/* Bottom Panel */}
            <motion.div
              initial={{ rotateX: 68, opacity: 0.2 }}
              animate={{ rotateX: 0, opacity: 1 }}
              transition={{ ...SPRING_PAPER, delay: 0.16 }}
              className="relative origin-top rounded-b-[6px] border-2 border-t border-[#C5A059]/70 px-7 pb-9 pt-6 text-[#1F1D1A] backdrop-blur-md sm:px-12 sm:pb-11"
              style={{
                borderTopColor: 'rgba(139, 98, 44, 0.32)',
                background: 'linear-gradient(180deg, rgba(235, 220, 191, 0.82) 0%, rgba(223, 204, 169, 0.84) 100%)',
                boxShadow:
                  '0 25px 50px -12px rgba(0,0,0,0.75), inset 0 0 40px rgba(120, 88, 42, 0.2)',
              }}
            >
              <span className="pointer-events-none absolute bottom-3 left-3 h-7 w-7 border-b-2 border-l-2 border-[#C5A059]/80" />
              <span className="pointer-events-none absolute bottom-3 right-3 h-7 w-7 border-b-2 border-r-2 border-[#C5A059]/80" />
              <div className="pointer-events-none absolute inset-x-4 bottom-4 h-px bg-gradient-to-r from-[#C5A059]/70 via-transparent to-[#C5A059]/70" />
              <div
                className="space-y-4 text-[17px] leading-relaxed text-[#1F1D1A]"
                style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
              >
                <p>
                  Every requirement is bound to its exact client quote. Unclear wishes and missing
                  decisions are kept honest, and both sides sign off on one living brief.
                </p>

                {/* Collapsible Covenant */}
                <div className="mt-4 overflow-hidden rounded-[4px] border border-[#8B622C]/30 bg-[#F4EBD9]/55">
                  <button
                    type="button"
                    onClick={() => setCharterOpen((v) => !v)}
                    className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm font-semibold tracking-wide text-[#1A472A] transition hover:bg-[#1A472A]/5"
                  >
                    <span>Read the Three Laws of Clarity</span>
                    {charterOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </button>
                  <AnimatePresence>
                    {charterOpen && (
                      <motion.ul
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="space-y-1.5 overflow-hidden border-t border-[#8B622C]/20 px-5 pb-3.5 pt-2.5 text-sm text-[#362b24]"
                      >
                        <li>I. Never promote an assumption into a Confirmed requirement.</li>
                        <li>II. Link every extracted claim back to its exact source quote.</li>
                        <li>III. Let humans — never the AI alone — approve every scope change.</li>
                      </motion.ul>
                    )}
                  </AnimatePresence>
                </div>

                {/* Enter CTA with golden spark burst */}
                <div className="relative flex justify-center pt-5">
                  {sparking &&
                    sparks.map((s) => (
                      <motion.span
                        key={s.id}
                        initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                        animate={{ x: s.x, y: s.y, opacity: 0, scale: 0.2 }}
                        transition={{ duration: 0.6, ease: 'easeOut' }}
                        className="pointer-events-none absolute top-1/2 h-2 w-2 rounded-full bg-[#C5A059]"
                      />
                    ))}
                  <button
                    type="button"
                    onClick={handleAcceptInvitation}
                    disabled={sparking}
                    className="inline-flex items-center gap-2 rounded-[4px] border border-[#C5A059]/80 bg-[#1A472A] px-7 py-3 text-sm font-semibold tracking-[0.14em] text-[#F4EBD9] uppercase shadow-lg transition hover:bg-[#143720] active:scale-95"
                    style={{ fontFamily: "'Cinzel Decorative', Georgia, serif" }}
                  >
                    <Sparkles className="h-4 w-4 text-[#E9C982]" />
                    Enter BriefReady
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Customize Recipient Modal */}
      <AnimatePresence>
        {customModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.92, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.92, y: 12 }}
              className="w-full max-w-sm rounded-md border border-[#C5A059]/50 bg-[#F4EBD9] p-5 text-[#1F1D1A] shadow-2xl"
              style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-lg font-bold text-[#1A472A]">Inscribe the Envelope</h3>
                <button type="button" onClick={() => setCustomModalOpen(false)}>
                  <X className="h-4 w-4 text-[#6B5432]" />
                </button>
              </div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#6B5432]">Name</label>
              <input
                type="text"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                maxLength={40}
                className="mt-1 mb-3 w-full rounded border border-[#8B622C]/40 bg-white/80 px-3 py-1.5 text-sm focus:outline-none"
              />
              <label className="block text-xs font-bold uppercase tracking-wider text-[#6B5432]">Address</label>
              <textarea
                value={recipientAddress}
                onChange={(e) => setRecipientAddress(e.target.value)}
                rows={2}
                maxLength={90}
                className="mt-1 mb-4 w-full rounded border border-[#8B622C]/40 bg-white/80 px-3 py-1.5 text-sm focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setCustomModalOpen(false)}
                className="w-full rounded bg-[#1A472A] py-2 text-sm font-semibold text-[#F4EBD9]"
              >
                Seal Name
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
