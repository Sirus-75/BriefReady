import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, ArrowRight, CheckCircle2, HelpCircle, MessageSquareWarning, RotateCcw, Sparkles } from 'lucide-react';

interface BeforeAfterShowcaseProps {
  onStart: () => void;
  loading: boolean;
}

const InkHighlight: React.FC<{
  color: string;
  textColor: string;
  delay: number;
  replayKey: number;
  children: React.ReactNode;
}> = ({ color, textColor, delay, replayKey, children }) => (
  <span className="relative inline-block px-1 py-0.5 font-semibold" style={{ color: textColor }}>
    <motion.span
      key={`${replayKey}-${delay}`}
      aria-hidden="true"
      initial={{ scaleX: 0 }}
      whileInView={{ scaleX: 1 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
      style={{ transformOrigin: 'left center', backgroundColor: color }}
      className="absolute inset-0 -z-0 rounded-[3px]"
    />
    <span className="relative z-10">{children}</span>
  </span>
);

const AFTER_ITEMS = [
  {
    status: 'FACT' as const,
    title: 'Core pages & dark theme',
    detail: 'Home, Gallery, About, Contact, dark theme & image slider.',
    quote: '"homepage, gallery, about section and contact page... dark theme"',
    icon: CheckCircle2,
    badge: 'bg-[#1f422c] text-[#a7f0cb] border-[#4dba8f]/50',
    delay: 0.25,
  },
  {
    status: 'UNCLEAR' as const,
    title: 'Subjective design & speed wording',
    detail: 'Needs reference sites, brand palette & exact launch deadline.',
    quote: '"premium-looking" · "launch ASAP"',
    icon: HelpCircle,
    badge: 'bg-[#5c3d14] text-[#f9ebd2] border-[#cb922a]/60',
    delay: 0.95,
  },
  {
    status: 'MISSING' as const,
    title: 'Booking flow, payments & content owner',
    detail: 'Not stated whether bookings are instant or manual, or who supplies copy/photos.',
    quote: 'No direct evidence in client message',
    icon: MessageSquareWarning,
    badge: 'bg-[#5a221c] text-[#f7dedb] border-[#d66a5c]/60',
    delay: 1.6,
  },
  {
    status: 'CONFLICT' as const,
    title: 'No accounts vs. personal dashboard',
    detail: 'Flags incompatible requirements side by side for client decision.',
    quote: '"No user accounts" ↔ "personal dashboard"',
    icon: AlertTriangle,
    badge: 'bg-[#7f231c] text-white border-[#d66a5c]',
    delay: 1.9,
  },
];

export const BeforeAfterShowcase: React.FC<BeforeAfterShowcaseProps> = ({ onStart, loading }) => {
  const [focusMode, setFocusMode] = useState<'both' | 'before' | 'after'>('both');
  const [replayKey, setReplayKey] = useState(0);

  return (
    <section className="relative z-10 mx-auto w-full max-w-[1440px] px-6 pb-20 pt-8 sm:px-12">
      {/* Subtle parchment divider */}
      <div className="mb-12 h-px w-full bg-gradient-to-r from-transparent via-[#5e4630]/45 to-transparent" />

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="flex flex-col items-center text-center"
      >
        <span className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-[#804e30]/30 bg-[#e3d9c6]/90 px-4 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#5e4d3e] shadow-sm">
          <Sparkles className="h-3.5 w-3.5 text-[#804e30]" />
          Parchment to Blueprint
        </span>

        <h2
          className="max-w-3xl text-3xl font-extrabold leading-tight tracking-[-0.02em] text-[#1a120c] sm:text-4xl lg:text-[44px]"
          style={{ fontFamily: "'Shippori Mincho', serif" }}
        >
          From messy client message
          <br />
          to structured, traceable blueprint.
        </h2>

        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#2c221b]/90 sm:text-base">
          Watch each phrase get classified sequentially — <strong className="text-[#1c5a3a]">FACT</strong> in green ink,{' '}
          <strong className="text-[#7a4b0b]">UNCLEAR</strong> in amber highlight, and{' '}
          <strong className="text-[#7f231c]">MISSING</strong> stamped where decisions are absent.
        </p>

        {/* Interactive Focus Toggle + Replay Reveal */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <div className="inline-flex rounded-[8px] border border-[#804e30]/35 bg-[#e3d9c6]/80 p-1 backdrop-blur-sm">
            {(
              [
                { id: 'before', label: 'Parchment' },
                { id: 'both', label: 'Side by Side' },
                { id: 'after', label: 'Blueprint' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFocusMode(opt.id)}
                className={`rounded-[6px] px-3.5 py-1.5 font-mono text-[11px] font-bold transition ${
                  focusMode === opt.id
                    ? 'bg-[#2c221b] text-[#f3e7d0] shadow'
                    : 'text-[#3b2f26] hover:bg-[#f3e7d0]/80'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setReplayKey((k) => k + 1)}
            className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#804e30]/40 bg-[#e3d9c6]/80 px-3 py-2 font-mono text-[11px] font-bold text-[#2c221b] transition hover:bg-[#f3e7d0]"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#804e30]" />
            Replay Reveal
          </button>
        </div>
      </motion.div>

      {/* Main Transformation Grid */}
      <div
        className={`mt-10 grid items-stretch gap-5 ${
          focusMode === 'both' ? 'grid-cols-1 lg:grid-cols-11' : 'mx-auto max-w-3xl grid-cols-1'
        }`}
      >
        {/* LEFT: Aged Parchment Sheet with Sequential Ink Highlights & Handwritten Notes */}
        {(focusMode === 'both' || focusMode === 'before') && (
          <motion.div
            initial={{ opacity: 0, x: -24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.55 }}
            className={`wabi-card neo-clay relative flex flex-col border-2 border-[#804e30]/60 bg-[#eee4cf]/92 p-6 text-[#1a120c] backdrop-blur-md ${
              focusMode === 'both' ? 'lg:col-span-5' : ''
            }`}
          >
            {/* Subtle corner paper pins / filigree */}
            <span className="pointer-events-none absolute left-2.5 top-2.5 h-5 w-5 border-l border-t border-[#804e30]/55" />
            <span className="pointer-events-none absolute right-2.5 top-2.5 h-5 w-5 border-r border-t border-[#804e30]/55" />

            <div className="mb-4 flex items-center justify-between border-b border-[#804e30]/25 pb-2.5">
              <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#804e30]">
                01 · Parchment Intake
              </span>
              <span className="rounded bg-[#f7dedb] px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-[#7f231c]">
                Raw Request
              </span>
            </div>

            <div className="relative flex-1 rounded-[10px] border border-[#804e30]/30 bg-[#f8f2e4] p-5 text-[15px] leading-[1.95] text-[#271c14] shadow-inner">
              “Hey! I need a{' '}
              <InkHighlight replayKey={replayKey} color="#cdeedd" textColor="#184f32" delay={0.2}>
                portfolio site
              </InkHighlight>{' '}
              for my photography business. Should have a{' '}
              <InkHighlight replayKey={replayKey} color="#cdeedd" textColor="#184f32" delay={0.45}>
                homepage, gallery, about &amp; contact page
              </InkHighlight>
              . I want a{' '}
              <InkHighlight replayKey={replayKey} color="#cdeedd" textColor="#184f32" delay={0.65}>
                dark theme
              </InkHighlight>
              , image slider, and a{' '}
              <InkHighlight replayKey={replayKey} color="#f7e3b6" textColor="#754608" delay={1.0}>
                booking option
              </InkHighlight>
              . Make it{' '}
              <InkHighlight replayKey={replayKey} color="#f7e3b6" textColor="#754608" delay={1.2}>
                premium-looking
              </InkHighlight>{' '}
              and{' '}
              <InkHighlight replayKey={replayKey} color="#f7e3b6" textColor="#754608" delay={1.38}>
                launch ASAP
              </InkHighlight>
              . Oh and{' '}
              <InkHighlight replayKey={replayKey} color="#f5d4cf" textColor="#7a1e18" delay={1.75}>
                no user accounts needed
              </InkHighlight>
              , though everyone needs a{' '}
              <InkHighlight replayKey={replayKey} color="#f5d4cf" textColor="#7a1e18" delay={1.9}>
                personal dashboard
              </InkHighlight>{' '}
              to see saved bookings.”

              {/* Handwritten margin annotation for MISSING decisions */}
              <motion.div
                key={`missing-stamp-${replayKey}`}
                initial={{ opacity: 0, scale: 1.35, rotate: -6 }}
                whileInView={{ opacity: 1, scale: 1, rotate: -3 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ delay: 1.65, type: 'spring', stiffness: 220, damping: 16 }}
                className="mt-4 inline-flex items-center gap-1.5 rounded border-2 border-[#a83c32]/80 bg-[#fdece9]/95 px-2.5 py-1 font-mono text-[10px] font-extrabold uppercase tracking-wider text-[#8c231b] shadow-sm"
              >
                <MessageSquareWarning className="h-3.5 w-3.5" />
                Missing: payments · slots · copy owner · deadline
              </motion.div>

              <motion.p
                key={`handnote-${replayKey}`}
                initial={{ opacity: 0, y: 6 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ delay: 1.15, duration: 0.55 }}
                className="mt-2.5 text-lg italic text-[#6b4f32]"
                style={{ fontFamily: "'Pinyon Script', cursive" }}
              >
                Ask before building — never turn wishes into facts.
              </motion.p>
            </div>

            {/* Sequential Classification Legend */}
            <div className="mt-4 flex flex-wrap gap-2 font-mono text-[10px]">
              <motion.span
                key={`leg1-${replayKey}`}
                initial={{ opacity: 0.35 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
                transition={{ delay: 0.25, duration: 0.4 }}
                className="rounded bg-[#cdeedd] px-2 py-0.5 font-bold text-[#184f32]"
              >
                1. FACT (Green ink)
              </motion.span>
              <motion.span
                key={`leg2-${replayKey}`}
                initial={{ opacity: 0.35 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
                transition={{ delay: 1.0, duration: 0.4 }}
                className="rounded bg-[#f7e3b6] px-2 py-0.5 font-bold text-[#754608]"
              >
                2. UNCLEAR (Amber)
              </motion.span>
              <motion.span
                key={`leg3-${replayKey}`}
                initial={{ opacity: 0.35 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
                transition={{ delay: 1.65, duration: 0.4 }}
                className="rounded bg-[#f5d4cf] px-2 py-0.5 font-bold text-[#7a1e18]"
              >
                3. MISSING (Red stamp)
              </motion.span>
            </div>
          </motion.div>
        )}

        {/* CENTER: Animated Transformation Arrow */}
        {focusMode === 'both' && (
          <div className="flex items-center justify-center py-2 lg:col-span-1">
            <motion.div
              animate={{ x: [0, 5, 0] }}
              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
              className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#cb922a] bg-[#2c221b] text-[#cb922a] shadow-xl"
              title="BriefReady 3-Tag Engine"
            >
              <ArrowRight className="h-5 w-5 rotate-90 lg:rotate-0" />
            </motion.div>
          </div>
        )}

        {/* RIGHT: Structured Blueprint Specification */}
        {(focusMode === 'both' || focusMode === 'after') && (
          <motion.div
            initial={{ opacity: 0, x: 24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.55, delay: 0.1 }}
            className={`wabi-card relative flex flex-col overflow-hidden border-2 border-[#8c7054]/80 bg-[#1a1410]/94 p-6 text-[#f3e7d0] shadow-2xl backdrop-blur-md ${
              focusMode === 'both' ? 'lg:col-span-5' : ''
            }`}
            style={{
              backgroundImage:
                'linear-gradient(rgba(203,146,42,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(203,146,42,0.05) 1px, transparent 1px)',
              backgroundSize: '26px 26px',
            }}
          >
            <div className="mb-4 flex items-center justify-between border-b border-[#804e30]/45 pb-2.5">
              <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#cb922a]">
                02 · Structured Blueprint
              </span>
              <span className="rounded border border-[#4dba8f]/50 bg-[#1f422c] px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-[#a7f0cb]">
                Traceable
              </span>
            </div>

            <div className="space-y-2.5">
              {AFTER_ITEMS.map((item) => (
                <motion.div
                  key={`${replayKey}-${item.status}`}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.45, delay: item.delay }}
                  className="rounded-[8px] border border-[#804e30]/45 bg-[#261d17]/90 p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-bold text-[#f7efe0]">
                      <item.icon className="h-4 w-4 shrink-0 text-[#cb922a]" />
                      {item.title}
                    </div>
                    <span className={`shrink-0 rounded border px-2 py-0.5 font-mono text-[9px] font-bold uppercase ${item.badge}`}>
                      {item.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#d6cbb6]/85">{item.detail}</p>
                  <p className="mt-1 font-mono text-[10px] italic text-[#cb922a]/90">{item.quote}</p>
                </motion.div>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#804e30]/35 pt-3 font-mono text-[10px] text-[#d6cbb6]/80">
              <span>+ Sitemap · Checklist · PDF · Gmail Link</span>
              <span className="font-bold text-[#a7f0cb]">10–14 questions ready</span>
            </div>
          </motion.div>
        )}
      </div>

      {/* Bottom CTA */}
      <div className="mt-10 flex justify-center">
        <button
          type="button"
          onClick={onStart}
          disabled={loading}
          className="neo-ink-btn inline-flex items-center gap-2 rounded-[6px] border border-[#271c14] bg-[#2c221b] px-7 py-3 text-sm font-bold text-[#f3e7d0] transition hover:bg-[#1a120c] hover:shadow-[0_0_24px_rgba(203,146,42,0.4)] disabled:opacity-60"
        >
          {loading ? 'Opening...' : 'Transform Your First Client Brief'}
          <ArrowRight className="h-4 w-4 text-[#cb922a]" />
        </button>
      </div>
    </section>
  );
};
