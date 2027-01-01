import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ClientPortalView } from './components/ClientPortalView';
import { EnvelopeIntro } from './components/EnvelopeIntro';
import { LandingPage } from './components/LandingPage';
import { WorkspaceView } from './components/WorkspaceView';
import { api, getStoredToken, setStoredToken } from './lib/api';
import type { AuthUser, BriefBundle, ProjectRecord } from './lib/types';

export default function App() {
  // Check if URL is a public client review portal link (?review=CODE)
  const reviewCode = new URLSearchParams(window.location.search).get('review');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [letterOpened, setLetterOpened] = useState(() => {
    try {
      return sessionStorage.getItem('briefready_letter_opened') === '1';
    } catch {
      return false;
    }
  });
  const [booting, setBooting] = useState(() => !reviewCode && Boolean(getStoredToken()));
  const [authLoading, setAuthLoading] = useState(false);
  const [enteringStudio, setEnteringStudio] = useState(false);
  const [showLandingView, setShowLandingView] = useState(false);
  const [returningToLanding, setReturningToLanding] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [activeBundle, setActiveBundle] = useState<BriefBundle | null>(null);

  const loadProjects = useCallback(async () => {
    const res = await api.listProjects();
    setProjects(res.projects);
    return res.projects;
  }, []);

  const selectProject = useCallback(async (projectId: string) => {
    const bundle = await api.getBrief(projectId);
    setActiveBundle(bundle);
  }, []);

  useEffect(() => {
    if (reviewCode) {
      setBooting(false);
      return;
    }
    const token = getStoredToken();
    if (!token) {
      setBooting(false);
      return;
    }
    api
      .me()
      .then(({ user: u }) => {
        setUser(u);
        setBooting(false);
        // Load projects and latest brief in the background so the Studio renders immediately
        void loadProjects()
          .then((list) => {
            if (list.length > 0) return selectProject(list[0].id);
            return undefined;
          })
          .catch(() => {
            // non-fatal background load
          });
      })
      .catch(() => {
        setStoredToken(null);
        setBooting(false);
      });
  }, [reviewCode, loadProjects, selectProject]);

  if (reviewCode) {
    return <ClientPortalView reviewCode={reviewCode} />;
  }

  const handleGuestLogin = async (displayName: string) => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      // If already signed in and returning from Landing Page, preserve existing session & projects!
      const u = user ?? (await api.guestLogin(displayName)).user;
      // Play cinematic portal transition into the live dynamic Studio environment
      setEnteringStudio(true);
      const list = await loadProjects();
      if (list.length > 0 && !activeBundle) {
        await selectProject(list[0].id);
      }
      await new Promise((r) => window.setTimeout(r, 1380));
      setUser(u);
      setShowLandingView(false);
    } catch (err) {
      setEnteringStudio(false);
      setAuthError(err instanceof Error ? err.message : 'Unable to start guest session.');
    } finally {
      setAuthLoading(false);
      window.setTimeout(() => setEnteringStudio(false), 680);
    }
  };

  const handleReturnToLanding = () => {
    setReturningToLanding(true);
    window.setTimeout(() => {
      setShowLandingView(true);
      setReturningToLanding(false);
    }, 520);
  };

  const handleLogout = () => {
    setStoredToken(null);
    setUser(null);
    setShowLandingView(false);
    setProjects([]);
    setActiveBundle(null);
  };

  if (booting) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#0b0f17] font-mono text-sm text-[#d6cbb6]">
        {/* Stylish antique-gold "B" crest with shooting stars clipped strictly over the letter */}
        <div className="relative flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border border-[#cb922a]/40 bg-[#14110d] shadow-[0_0_28px_rgba(203,146,42,0.18)]">
          <span
            className="relative z-10 select-none text-5xl font-bold leading-none text-[#e9c982]"
            style={{
              fontFamily: "'Cinzel Decorative', Georgia, serif",
              textShadow: '0 0 18px rgba(203,146,42,0.45)',
            }}
          >
            B
          </span>

          {/* Shooting star streaks strictly inside the B crest bounds */}
          <motion.span
            aria-hidden="true"
            initial={{ x: -52, y: 28, opacity: 0 }}
            animate={{ x: 56, y: -32, opacity: [0, 1, 0] }}
            transition={{ duration: 1.45, repeat: Infinity, repeatDelay: 0.9, ease: 'easeOut' }}
            className="pointer-events-none absolute z-20 h-[2px] w-10 -rotate-[30deg] rounded-full bg-gradient-to-r from-transparent via-[#fff2cf] to-[#cb922a]"
          />
          <motion.span
            aria-hidden="true"
            initial={{ x: -46, y: -18, opacity: 0 }}
            animate={{ x: 50, y: 24, opacity: [0, 0.95, 0] }}
            transition={{ duration: 1.2, delay: 0.95, repeat: Infinity, repeatDelay: 1.35, ease: 'easeOut' }}
            className="pointer-events-none absolute z-20 h-[1.5px] w-7 rotate-[24deg] rounded-full bg-gradient-to-r from-transparent via-[#fff7e2] to-[#e9c982]"
          />
          <motion.span
            aria-hidden="true"
            animate={{ opacity: [0.3, 1, 0.3], scale: [0.8, 1.2, 0.8] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute right-4 top-4 z-20 h-1.5 w-1.5 rounded-full bg-[#fff2cf] shadow-[0_0_8px_#cb922a]"
          />
        </div>
        <span className="tracking-wider text-[#d6cbb6]/90">Loading BriefReady...</span>
      </div>
    );
  }

  if (!user || showLandingView) {
    if (!letterOpened) {
      return (
        <EnvelopeIntro
          onAccept={() => {
            try {
              sessionStorage.setItem('briefready_letter_opened', '1');
            } catch {
              // ignore storage error
            }
            setLetterOpened(true);
          }}
        />
      );
    }
    return (
      <>
        <LandingPage
          onGuestLogin={handleGuestLogin}
          loading={authLoading}
          enteringStudio={enteringStudio}
          error={authError}
        />

        {/* Cinematic portal wash with liquid-glass Infinite Loop Studio emblem */}
        <AnimatePresence>
          {enteringStudio && (
            <motion.div
              key="portal-iris"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 0, 0.96] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.05, times: [0, 0.42, 1], ease: 'easeInOut' }}
              className="pointer-events-none fixed inset-0 z-[100] flex flex-col items-center justify-center"
              style={{
                background:
                  'radial-gradient(circle at 68% 48%, rgba(243,231,208,0.88) 0%, rgba(169,148,120,0.92) 48%, rgba(20,15,11,0.98) 100%)',
              }}
              aria-hidden="true"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.72, y: 12 }}
                animate={{ opacity: [0, 0, 1, 1], scale: [0.72, 0.84, 1.02, 1], y: [12, 8, 0, 0] }}
                exit={{ opacity: 0, scale: 1.08 }}
                transition={{ duration: 1.15, times: [0, 0.36, 0.82, 1], ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col items-center gap-4"
              >
                {/* Liquid-glass tile matching GlassRevealInfiniteLoop */}
                <div
                  className="relative flex h-28 w-28 sm:h-32 sm:w-32 items-center justify-center overflow-hidden rounded-[30px] border border-white/25"
                  style={{
                    background:
                      'linear-gradient(155deg, rgba(16,20,30,0.92) 0%, rgba(5,7,11,0.96) 58%, rgba(24,20,14,0.92) 100%)',
                    boxShadow:
                      'inset 0 1.5px 1px rgba(255,255,255,0.45), inset 0 -10px 22px rgba(203,146,42,0.16), 0 0 0 1px rgba(233,201,130,0.22), 0 22px 54px rgba(0,0,0,0.65), 0 0 42px rgba(233,201,130,0.26)',
                    backdropFilter: 'blur(14px) saturate(160%)',
                    WebkitBackdropFilter: 'blur(14px) saturate(160%)',
                  }}
                >
                  {/* Chromatic prism rim highlight */}
                  <div
                    className="pointer-events-none absolute inset-0 rounded-[30px]"
                    style={{
                      background:
                        'radial-gradient(circle at 18% 12%, rgba(255,244,214,0.38) 0%, rgba(160,205,255,0.14) 24%, transparent 52%), radial-gradient(circle at 86% 88%, rgba(233,201,130,0.28) 0%, rgba(110,165,255,0.12) 28%, transparent 55%)',
                    }}
                  />
                  {/* Diagonal glass sheen sweep */}
                  <motion.span
                    initial={{ x: '-140%' }}
                    animate={{ x: '160%' }}
                    transition={{ duration: 1.0, delay: 0.42, ease: 'easeInOut' }}
                    className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent"
                  />
                  {/* Exact Infinite Loop ∞ mark in antique gold */}
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 240 120"
                    className="relative z-10 h-14 w-24 sm:h-16 sm:w-28"
                    style={{ filter: 'drop-shadow(0 0 12px rgba(233,201,130,0.55))' }}
                  >
                    <path
                      fill="none"
                      stroke="#e9c982"
                      strokeWidth="22"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M62 28c-20 0-36 14.3-36 32s16 32 36 32c24 0 42-21 58-32 16-11 34-32 58-32 20 0 36 14.3 36 32s-16 32-36 32c-24 0-42-21-58-32-16-11-34-32-58-32z"
                    />
                  </svg>
                </div>

                <div className="text-center">
                  <div
                    className="text-xs sm:text-sm font-semibold tracking-[0.28em] text-[#fff3d6]"
                    style={{
                      fontFamily: "'Cinzel Decorative', Georgia, serif",
                      textShadow: '0 2px 12px rgba(0,0,0,0.65)',
                    }}
                  >
                    INFINITE LOOP
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.34em] text-[#e9c982]/85">
                    Studio
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </>
    );
  }

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key="workspace-stage"
        initial={{ opacity: 0, scale: 0.985 }}
        animate={{ opacity: returningToLanding ? 0 : 1, scale: returningToLanding ? 0.97 : 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
        className="relative"
      >
        {/* Warm mist transition when returning to the Landing Page */}
        <AnimatePresence>
          {returningToLanding && (
            <motion.div
              key="return-curtain"
              initial={{ opacity: 0, y: '100%' }}
              animate={{ opacity: 0.96, y: '0%' }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-none fixed inset-0 z-[100] flex items-center justify-center"
              style={{
                background: 'linear-gradient(180deg, rgba(20,15,11,0.96) 0%, #a99478 65%, #e8dfd0 100%)',
              }}
              aria-hidden="true"
            >
              <span className="font-mono text-xs uppercase tracking-[0.3em] text-[#fff3d6]">
                Returning to Showcase...
              </span>
            </motion.div>
          )}
        </AnimatePresence>
        {/* Seasonal Mist Curtain sweeping gently upward to reveal the tree & studio */}
        <motion.div
          aria-hidden="true"
          initial={{ y: '0%', opacity: 0.96 }}
          animate={{ y: '-105%', opacity: 0 }}
          transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none fixed inset-0 z-[90]"
          style={{
            background:
              'linear-gradient(180deg, #a99478 0%, #c9baa0 52%, rgba(232,223,208,0.85) 82%, transparent 100%)',
          }}
        />
        <WorkspaceView
          user={user}
          projects={projects}
          activeBundle={activeBundle}
          onRefreshProjects={async () => {
            await loadProjects();
          }}
          onSelectProject={selectProject}
          onBundleChange={setActiveBundle}
          onReturnToLanding={handleReturnToLanding}
          onLogout={handleLogout}
        />
      </motion.div>
    </AnimatePresence>
  );
}
