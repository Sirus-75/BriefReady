import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, ArrowRight, CheckCircle2, HelpCircle, MessageSquareWarning, Sparkles } from 'lucide-react';

interface BeforeAfterShowcaseProps {
  onStart: () => void;
  loading: boolean;
}

const AFTER_ITEMS = [
  {
    status: 'Confirmed' as const,
    title: 'Core pages & dark theme',
    detail: 'Home, Gallery, About, Contact, dark theme & image slider.',
    quote: '"homepage, gallery, about section and contact page... dark theme"',
    icon: CheckCircle2,
    badge: 'bg-[#1f422c] text-[#a7f0cb] border-[#4dba8f]/50',
  },
  {
    status: 'Unclear' as const,
    title: 'Subjective design & speed wording',
    detail: 'Needs reference sites, brand palette & exact launch deadline.',
    quote: '"premium-looking" · "launch ASAP"',
    icon: HelpCircle,
    badge: 'bg-[#5c3d14] text-[#f9ebd2] border-[#cb922a]/60',
  },
  {
    status: 'Missing' as const,
    title: 'Booking flow, payments & content owner',
    detail: 'Not stated whether bookings are instant or manual, or who supplies copy/photos.',
    quote: 'No direct evidence in client message',
    icon: MessageSquareWarning,
    badge: 'bg-[#5a221c] text-[#f7dedb] border-[#d66a5c]/60',
  },
  {
    status: 'Conflict' as const,
    title: 'No accounts vs. personal dashboard',
    detail: 'Flags incompatible requirements side by side for client decision.',
    quote: '"No user accounts" ↔ "personal dashboard"',
    icon: AlertTriangle,
    badge: 'bg-[#7f231c] text-white border-[#d66a5c]',
  },
];

export const BeforeAfterShowcase: React.FC<BeforeAfterShowcaseProps> = ({ onStart, loading }) => {
  const [focusMode, setFocusMode] = useState<'both' | 'before' | 'after'>('both');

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
          Before &amp; After Transformation
        </span>

        <h2
          className="max-w-3xl text-3xl font-extrabold leading-tight tracking-[-0.02em] text-[#1a120c] sm:text-4xl lg:text-[44px]"
          style={{ fontFamily: "'Shippori Mincho', serif" }}
        >
          From messy client message
          <br />
          to structured, traceable brief.
        </h2>

        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#2c221b]/90 sm:text-base">
          Watch how BriefReady separates explicit facts from vague wishes, missing decisions, and
          contradictions — without ever inventing assumptions.
        </p>

        {/* Interactive Focus Toggle */}
        <div className="mt-6 inline-flex rounded-[8px] border border-[#804e30]/35 bg-[#e3d9c6]/80 p-1 backdrop-blur-sm">
          {(
            [
              { id: 'before', label: 'Before (Raw Chat)' },
              { id: 'both', label: 'Side by Side' },
              { id: 'after', label: 'After (Structured)' },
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
      </motion.div>

      {/* Main Transformation Grid */}
      <div
        className={`mt-10 grid items-stretch gap-5 ${
          focusMode === 'both' ? 'grid-cols-1 lg:grid-cols-11' : 'mx-auto max-w-3xl grid-cols-1'
        }`}
      >
        {/* BEFORE: Messy Client Message */}
        {(focusMode === 'both' || focusMode === 'before') && (
          <motion.div
            initial={{ opacity: 0, x: -24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.55 }}
            className={`wabi-card neo-clay flex flex-col border-2 border-[#804e30]/55 bg-[#e6dcc8]/85 p-6 text-[#1a120c] backdrop-blur-md ${
              focusMode === 'both' ? 'lg:col-span-5' : ''
            }`}
          >
            <div className="mb-4 flex items-center justify-between border-b border-[#804e30]/25 pb-2.5">
              <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#7f231c]">
                Before · Raw WhatsApp / Email
              </span>
              <span className="rounded bg-[#f7dedb] px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-[#7f231c]">
                Unstructured
              </span>
            </div>

            <div className="flex-1 rounded-[10px] border border-[#804e30]/30 bg-[#f6efe0] p-5 text-[15px] leading-[1.85] text-[#271c14] shadow-inner">
              “Hey! I need a{' '}
              <mark className="rounded bg-[#d6f3e3] px-1 py-0.5 font-semibold text-[#1c5a3a]">
                portfolio site
              </mark>{' '}
              for my photography business. Should have a{' '}
              <mark className="rounded bg-[#d6f3e3] px-1 py-0.5 font-semibold text-[#1c5a3a]">
                homepage, gallery, about &amp; contact page
              </mark>
              . I want a{' '}
              <mark className="rounded bg-[#d6f3e3] px-1 py-0.5 font-semibold text-[#1c5a3a]">
                dark theme
              </mark>
              , image slider, and a{' '}
              <mark className="rounded bg-[#fae8c3] px-1 py-0.5 font-semibold text-[#7a4b0b]">
                booking option
              </mark>
              . Make it{' '}
              <mark className="rounded bg-[#fae8c3] px-1 py-0.5 font-semibold text-[#7a4b0b]">
                premium-looking
              </mark>{' '}
              and{' '}
              <mark className="rounded bg-[#fae8c3] px-1 py-0.5 font-semibold text-[#7a4b0b]">
                launch ASAP
              </mark>
              . Oh and{' '}
              <mark className="rounded bg-[#f7dedb] px-1 py-0.5 font-semibold text-[#7f231c]">
                no user accounts needed
              </mark>
              , though everyone needs a{' '}
              <mark className="rounded bg-[#f7dedb] px-1 py-0.5 font-semibold text-[#7f231c]">
                personal dashboard
              </mark>{' '}
              to see saved bookings.”
            </div>

            <div className="mt-4 flex flex-wrap gap-2 font-mono text-[10px]">
              <span className="rounded bg-[#d6f3e3] px-2 py-0.5 font-semibold text-[#1c5a3a]">Explicit fact</span>
              <span className="rounded bg-[#fae8c3] px-2 py-0.5 font-semibold text-[#7a4b0b]">Vague wording</span>
              <span className="rounded bg-[#f7dedb] px-2 py-0.5 font-semibold text-[#7f231c]">Contradiction</span>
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

        {/* AFTER: Structured BriefReady Output */}
        {(focusMode === 'both' || focusMode === 'after') && (
          <motion.div
            initial={{ opacity: 0, x: 24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.55, delay: 0.1 }}
            className={`wabi-card flex flex-col border-2 border-[#8c7054]/80 bg-[#1a1410]/92 p-6 text-[#f3e7d0] shadow-2xl backdrop-blur-md ${
              focusMode === 'both' ? 'lg:col-span-5' : ''
            }`}
          >
            <div className="mb-4 flex items-center justify-between border-b border-[#804e30]/45 pb-2.5">
              <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#cb922a]">
                After · Structured BriefReady Spec
              </span>
              <span className="rounded border border-[#4dba8f]/50 bg-[#1f422c] px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-[#a7f0cb]">
                Traceable
              </span>
            </div>

            <div className="space-y-2.5">
              {AFTER_ITEMS.map((item, idx) => (
                <motion.div
                  key={item.status}
                  initial={{ opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.4, delay: 0.12 + idx * 0.08 }}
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
              <span>+ Blueprint · Deliverables · PDF · Gmail Link</span>
              <span className="font-bold text-[#a7f0cb]">10–14 client questions ready</span>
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
          className="neo-ink-btn inline-flex items-center gap-2 rounded-[6px] border border-[#271c14] bg-[#2c221b] px-7 py-3 text-sm font-bold text-[#f3e7d0] transition hover:bg-[#1a120c] disabled:opacity-60"
        >
          {loading ? 'Opening...' : 'Transform Your First Client Brief'}
          <ArrowRight className="h-4 w-4 text-[#cb922a]" />
        </button>
      </div>
    </section>
  );
};
