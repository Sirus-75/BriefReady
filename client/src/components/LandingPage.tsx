import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, FileSearch, GitCompare, MailOpen, ShieldCheck, Send, Sparkles } from 'lucide-react';
import { BriefPuzzleCube } from './ui/brief-puzzle-cube';

interface LandingPageProps {
  onGuestLogin: (displayName: string) => Promise<void>;
  loading: boolean;
  error: string | null;
  onReplayLetter?: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onGuestLogin,
  loading,
  error,
  onReplayLetter,
}) => {
  const [name, setName] = useState('Guest Freelancer');

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    await onGuestLogin(name.trim() || 'Guest Freelancer');
  };

  return (
    <div className="wabi-grid-bg min-h-screen w-full text-[#f3e7d0]">
      {/* Top Bar */}
      <header className="mx-auto flex max-w-[1280px] items-center justify-between px-6 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md border border-[#cb922a]/70 bg-[#362b24] text-[#cb922a]">
            <FileSearch className="h-4 w-4" />
          </div>
          <div>
            <span className="font-display text-xl font-extrabold tracking-tight text-[#f3e7d0]">
              BriefReady
            </span>
            <span className="ml-2 hidden font-mono text-[10px] uppercase tracking-widest text-[#cb922a] sm:inline">
              Infinite Loop ∞
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {onReplayLetter && (
            <button
              type="button"
              onClick={onReplayLetter}
              className="wabi-pill inline-flex items-center gap-1.5 border border-[#804e30]/70 bg-[#151a24]/90 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#d6cbb6] transition hover:border-[#cb922a] hover:text-[#cb922a]"
            >
              <MailOpen className="h-3.5 w-3.5 text-[#cb922a]" />
              Letter
            </button>
          )}
          <span className="wabi-pill inline-flex items-center gap-1.5 border border-[#804e30]/70 bg-[#362b24]/90 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#cb922a]">
            <ShieldCheck className="h-3.5 w-3.5" />
            BuildX Final
          </span>
        </div>
      </header>

      {/* Hero Section */}
      <main className="mx-auto max-w-[1280px] px-6 pb-20 pt-6 lg:pt-12">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          {/* Left: Pitch + Guest Login Entry */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
            className="lg:col-span-7"
          >
            <div className="wabi-pill mb-5 inline-flex items-center gap-2 border border-[#804e30] bg-[#d6cbb6] px-3.5 py-1 font-mono text-[11px] font-semibold text-[#271c14]">
              <Sparkles className="h-3.5 w-3.5 text-[#804e30]" />
              Evidence-Backed Requirement Intelligence
            </div>

            <h1 className="font-display text-4xl font-extrabold leading-[1.12] tracking-tight text-[#f3e7d0] sm:text-5xl lg:text-6xl">
              Don&apos;t build on assumptions.
              <span className="mt-2 block text-[#cb922a]">
                Build on a brief everyone understands.
              </span>
            </h1>

            <p className="mt-6 max-w-2xl text-base leading-relaxed text-[#d6cbb6]/90 sm:text-lg">
              Paste a vague client message. BriefReady separates{' '}
              <span className="font-semibold text-[#7ce0b2]">Confirmed</span> facts (with exact quotes),{' '}
              <span className="font-semibold text-[#f5c76b]">Unclear</span> wording, and{' '}
              <span className="font-semibold text-[#f29b91]">Missing</span> decisions — then lets
              your client clarify everything via email + PDF or in person.
            </p>

            {/* Guest Login Card (Wabi-Sabi Parchment) */}
            <form
              onSubmit={handleStart}
              className="wabi-card neo-clay mt-8 max-w-lg border-2 border-[#804e30] bg-[#d6cbb6] p-5 text-[#271c14]"
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#804e30]">
                  Start as Guest Freelancer
                </span>
                <span className="font-mono text-[10px] text-[#4b3d33]">
                  Private isolated workspace
                </span>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={80}
                  placeholder="Your display name"
                  className="neo-clay-inset wabi-pill flex-1 border border-[#804e30]/60 bg-[#f3e7d0] px-3.5 py-2.5 text-sm font-medium text-[#271c14] placeholder-[#6b5b4e] focus:border-[#804e30] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="neo-ink-btn wabi-pill inline-flex items-center justify-center gap-2 border border-[#804e30] bg-[#362b24] px-5 py-2.5 text-sm font-bold text-[#f3e7d0] transition hover:bg-[#271c14] disabled:opacity-60"
                >
                  {loading ? 'Opening...' : 'Enter Workspace'}
                  <ArrowRight className="h-4 w-4 text-[#cb922a]" />
                </button>
              </div>

              {error && (
                <p className="mt-2.5 rounded border border-[#7f231c]/40 bg-[#f7dedb] px-3 py-1.5 text-xs font-medium text-[#7f231c]">
                  {error}
                </p>
              )}

              <p className="mt-3 flex items-center gap-1.5 text-[11px] text-[#4b3d33]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#1f5132]" />
                Signed session token · Ownership isolation · Strict Zod validation · Helmet CSP
              </p>
            </form>
          </motion.div>

          {/* Right: Interactive 3D BriefPuzzleCube (replaces character mascot) */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.65, delay: 0.1 }}
            className="flex justify-center lg:col-span-5"
          >
            <BriefPuzzleCube />
          </motion.div>
        </div>

        {/* 3 Core Pillars */}
        <section className="mt-16 grid grid-cols-1 gap-5 md:grid-cols-3">
          {[
            {
              icon: FileSearch,
              title: 'Evidence-Backed 3-Tag Engine',
              desc: 'Every Confirmed or Unclear requirement links directly to the client’s exact words. AI suggestions never quietly turn into facts.',
            },
            {
              icon: Send,
              title: 'Email + PDF Portal & In-Person Entry',
              desc: 'Send a branded summary email with an attached PDF and review link via Resend — or record answers yourself during a call.',
            },
            {
              icon: GitCompare,
              title: 'Scope Radar & Version History',
              desc: 'Client responses generate a clear diff and append-only audit log. Nothing becomes the agreed baseline without freelancer sign-off.',
            },
          ].map((item) => (
            <div
              key={item.title}
              className="wabi-card border border-[#804e30]/60 bg-[#151a24]/90 p-5 backdrop-blur-sm"
            >
              <div className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded border border-[#804e30]/70 bg-[#362b24] text-[#cb922a]">
                <item.icon className="h-4 w-4" />
              </div>
              <h3 className="font-display text-lg font-bold text-[#f3e7d0]">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#d6cbb6]/75">{item.desc}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
};
