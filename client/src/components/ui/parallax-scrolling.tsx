import React, { useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';

export interface ParallaxCastleTransitionProps {
  onComplete: () => void;
}

/**
 * 4-Layer Hogwarts-inspired Twilight Parallax Transition.
 * Triggered when pressing "Enter BriefReady" on the wax-sealed letter.
 * Rolls smoothly downward through starry sky -> castle spires -> misty ridge -> BriefReady landing page.
 */
export const ParallaxCastleTransition: React.FC<ParallaxCastleTransitionProps> = ({ onComplete }) => {
  const stars = useMemo(
    () =>
      Array.from({ length: 72 }, (_, i) => ({
        id: i,
        cx: (i * 197.3) % 1440,
        cy: (i * 89.7) % 420,
        r: i % 5 === 0 ? 1.8 : 0.9 + (i % 3) * 0.35,
        o: 0.35 + (i % 4) * 0.16,
      })),
    []
  );

  useEffect(() => {
    const timer = window.setTimeout(onComplete, 2050);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
      className="fixed inset-0 z-[100] overflow-hidden bg-[#0a0f1c]"
      aria-hidden="true"
    >
      {/* Layer 1 (Slowest, y: 0 -> 22%): Starry Twilight Sky & Glowing Full Moon */}
      <motion.div
        initial={{ y: '-6%' }}
        animate={{ y: '18%' }}
        transition={{ duration: 2.0, ease: [0.33, 1, 0.68, 1] }}
        className="absolute inset-x-0 -top-24 bottom-0"
        style={{
          background:
            'linear-gradient(180deg, #070b14 0%, #101b33 36%, #1f2b48 64%, #3c3645 86%, #6b5342 100%)',
        }}
      >
        <svg viewBox="0 0 1440 500" className="h-full w-full" preserveAspectRatio="xMidYMin slice">
          {stars.map((s) => (
            <circle key={s.id} cx={s.cx} cy={s.cy} r={s.r} fill="#f7efe0" opacity={s.o} />
          ))}
          {/* Moon glow */}
          <circle cx="1090" cy="145" r="96" fill="rgba(244,230,196,0.12)" />
          <circle cx="1090" cy="145" r="46" fill="#f7eed6" opacity="0.92" />
        </svg>
      </motion.div>

      {/* Layer 2 (Mid-slow, y: 6% -> -16%): Distant Mountains & Hogwarts Castle Silhouette */}
      <motion.div
        initial={{ y: '12%' }}
        animate={{ y: '-18%' }}
        transition={{ duration: 2.0, ease: [0.33, 1, 0.68, 1] }}
        className="absolute inset-x-0 bottom-[-14%] h-[78%]"
      >
        <svg viewBox="0 0 1440 600" className="h-full w-full" preserveAspectRatio="xMidYMax slice">
          {/* Far ridges */}
          <path
            d="M0 360 L180 250 L360 330 L560 220 L740 310 L960 190 L1180 290 L1440 240 L1440 600 L0 600 Z"
            fill="#141a2b"
          />
          {/* Castle spires silhouette on cliff */}
          <g fill="#0c101b" transform="translate(520, 75)">
            <rect x="20" y="185" width="380" height="190" />
            <rect x="55" y="120" width="44" height="80" />
            <polygon points="50,120 77,32 104,120" />
            <rect x="135" y="88" width="58" height="110" />
            <polygon points="128,88 164,-12 200,88" />
            <rect x="216" y="110" width="42" height="90" />
            <polygon points="210,110 237,18 264,110" />
            <rect x="280" y="136" width="52" height="68" />
            <polygon points="274,136 306,58 338,136" />
            <rect x="352" y="152" width="34" height="58" />
            <polygon points="347,152 369,88 391,152" />
            {/* Warm candlelit windows */}
            {[
              [70, 140], [82, 140], [70, 162], [150, 108], [166, 108], [150, 132], [166, 132],
              [150, 156], [166, 156], [230, 128], [230, 152], [295, 156], [310, 156],
              [105, 222], [130, 222], [185, 222], [215, 222], [250, 222], [285, 222], [320, 222],
              [145, 260], [175, 260], [220, 260], [260, 260], [300, 260],
            ].map(([wx, wy], i) => (
              <rect key={i} x={wx} y={wy} width="7" height="12" rx="2" fill="#f2c46d" opacity="0.88" />
            ))}
          </g>
        </svg>
      </motion.div>

      {/* Layer 3 (Title gliding between layers!) */}
      <motion.div
        initial={{ y: '18%', opacity: 0 }}
        animate={{ y: '-22%', opacity: [0, 1, 1, 0] }}
        transition={{ duration: 1.9, times: [0, 0.25, 0.72, 1], ease: [0.33, 1, 0.68, 1] }}
        className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center"
      >
        <p
          className="text-xs uppercase tracking-[0.38em] text-[#e9c982]"
          style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
        >
          Welcome to
        </p>
        <h2
          className="mt-2 text-5xl font-bold tracking-[0.12em] text-[#f7efe0] drop-shadow-[0_6px_28px_rgba(0,0,0,0.85)] sm:text-6xl"
          style={{ fontFamily: "'Cinzel Decorative', Georgia, serif" }}
        >
          BriefReady
        </h2>
        <div className="mt-4 h-px w-44 bg-gradient-to-r from-transparent via-[#cb922a] to-transparent" />
      </motion.div>

      {/* Layer 4 (Fastest foreground mist rolling down into the warm sandstone landing page) */}
      <motion.div
        initial={{ y: '56%' }}
        animate={{ y: '-8%' }}
        transition={{ duration: 2.0, ease: [0.33, 1, 0.68, 1] }}
        className="absolute inset-x-0 bottom-[-40%] h-[85%]"
      >
        <svg viewBox="0 0 1440 420" className="h-full w-full" preserveAspectRatio="xMidYMax slice">
          <path
            d="M0 160 Q220 90 460 140 T960 110 T1440 150 L1440 420 L0 420 Z"
            fill="#1e1712"
            opacity="0.88"
          />
          <path
            d="M0 240 Q320 175 680 230 T1440 205 L1440 420 L0 420 Z"
            fill="#a99478"
          />
        </svg>
      </motion.div>
    </motion.div>
  );
};
