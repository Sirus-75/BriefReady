import React, { useEffect } from 'react';
import { motion } from 'framer-motion';

export interface ParallaxCastleTransitionProps {
  onComplete: () => void;
}

/**
 * Real-photo 4-layer Hogwarts Castle + Stone Bridge Parallax Roll Transition.
 * Plays smoothly when pressing "Enter BriefReady" on the translucent parchment letter.
 */
export const ParallaxCastleTransition: React.FC<ParallaxCastleTransitionProps> = ({ onComplete }) => {
  useEffect(() => {
    const timer = window.setTimeout(onComplete, 2350);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
      className="fixed inset-0 z-[100] overflow-hidden bg-[#0c0e13]"
      aria-hidden="true"
    >
      {/* Layer 1 (Slowest): Distant Hogwarts Castle over misty lake */}
      <motion.div
        initial={{ scale: 1.06, y: '-2%' }}
        animate={{ scale: 1.18, y: '8%' }}
        transition={{ duration: 2.35, ease: [0.33, 1, 0.68, 1] }}
        className="absolute inset-0"
      >
        <img
          src="/castle-bg.png"
          alt=""
          className="h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0b0d13]/55 via-[#0b0d13]/25 to-[#0b0d13]/75" />
      </motion.div>

      {/* Layer 2: Soft atmospheric golden mist */}
      <motion.div
        initial={{ y: '18%', opacity: 0.15 }}
        animate={{ y: '-18%', opacity: [0.15, 0.55, 0.25] }}
        transition={{ duration: 2.35, ease: 'easeInOut' }}
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 90% 50% at 50% 60%, rgba(235,220,185,0.45) 0%, rgba(169,148,120,0.18) 45%, transparent 75%)',
        }}
      />

      {/* Layer 3: BriefReady Title gliding between castle & bridge */}
      <motion.div
        initial={{ y: '20%', opacity: 0 }}
        animate={{ y: '-18%', opacity: [0, 1, 1, 0] }}
        transition={{ duration: 2.15, times: [0, 0.22, 0.72, 1], ease: [0.33, 1, 0.68, 1] }}
        className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center"
      >
        <p
          className="text-xs uppercase tracking-[0.4em] text-[#f3e7d0] drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]"
          style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
        >
          Welcome to
        </p>
        <h2
          className="mt-2 text-5xl font-bold tracking-[0.14em] text-[#f8f1e1] drop-shadow-[0_8px_32px_rgba(0,0,0,0.95)] sm:text-6xl"
          style={{ fontFamily: "'Cinzel Decorative', Georgia, serif" }}
        >
          BriefReady
        </h2>
        <div className="mt-4 h-px w-48 bg-gradient-to-r from-transparent via-[#e0b052] to-transparent" />
      </motion.div>

      {/* Layer 4 (Fastest): Dramatic Stone Bridge rolling upward across foreground */}
      <motion.div
        initial={{ y: '105%', scale: 1.05 }}
        animate={{ y: '-12%', scale: 1.12 }}
        transition={{ duration: 1.95, delay: 0.25, ease: [0.33, 1, 0.68, 1] }}
        className="pointer-events-none absolute inset-x-0 bottom-[-10%] h-[92%]"
        style={{
          WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.95) 26%, rgba(0,0,0,1) 100%)',
          maskImage: 'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.95) 26%, rgba(0,0,0,1) 100%)',
        }}
      >
        <img
          src="/bridge-fg.jpg"
          alt=""
          className="h-full w-full object-cover object-center opacity-92"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#a99478] via-transparent to-transparent" />
      </motion.div>

      {/* Final warm sandstone dissolve matching LandingPage #a99478 */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.75, duration: 0.58, ease: 'easeIn' }}
        className="pointer-events-none absolute inset-0 bg-[#a99478]"
      />
    </motion.div>
  );
};
