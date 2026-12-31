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
  const [booting, setBooting] = useState(true);
  const [authLoading, setAuthLoading] = useState(false);
  const [enteringStudio, setEnteringStudio] = useState(false);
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
      .then(async ({ user: u }) => {
        setUser(u);
        const list = await loadProjects();
        if (list.length > 0) {
          await selectProject(list[0].id);
        }
      })
      .catch(() => {
        setStoredToken(null);
      })
      .finally(() => setBooting(false));
  }, [reviewCode, loadProjects, selectProject]);

  if (reviewCode) {
    return <ClientPortalView reviewCode={reviewCode} />;
  }

  const handleGuestLogin = async (displayName: string) => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const { user: u } = await api.guestLogin(displayName);
      // Play cinematic portal transition into the live dynamic Studio environment
      setEnteringStudio(true);
      const list = await loadProjects();
      if (list.length > 0) {
        await selectProject(list[0].id);
      }
      await new Promise((r) => window.setTimeout(r, 1050));
      setUser(u);
    } catch (err) {
      setEnteringStudio(false);
      setAuthError(err instanceof Error ? err.message : 'Unable to start guest session.');
    } finally {
      setAuthLoading(false);
      window.setTimeout(() => setEnteringStudio(false), 650);
    }
  };

  const handleLogout = () => {
    setStoredToken(null);
    setUser(null);
    setProjects([]);
    setActiveBundle(null);
  };

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0b0f17] font-mono text-sm text-[#d6cbb6]">
        Loading BriefReady...
      </div>
    );
  }

  if (!user) {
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
          error={authError}
        />

        {/* Cinematic Landing -> Studio Portal Transition */}
        <AnimatePresence>
          {enteringStudio && (
            <motion.div
              key="studio-portal"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45, ease: 'easeInOut' }}
              className="pointer-events-none fixed inset-0 z-[110] flex items-center justify-center overflow-hidden bg-[#0c0906]/90 backdrop-blur-md"
              aria-hidden="true"
            >
              {/* Rotating 3D-inspired classification portal ring zooming toward camera */}
              <motion.div
                initial={{ scale: 0.55, rotate: 0, opacity: 0.4 }}
                animate={{ scale: 2.35, rotate: 95, opacity: [0.4, 1, 0.9, 0] }}
                transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1] }}
                className="relative flex h-56 w-56 items-center justify-center rounded-2xl border-2 border-[#cb922a]/80 shadow-[0_0_80px_rgba(203,146,42,0.45)]"
              >
                <div className="absolute inset-4 rounded-xl border border-[#4dba8f]/55 rotate-12" />
                <div className="absolute inset-8 rounded-lg border border-[#d6cbb6]/50 -rotate-12" />
                <div className="h-16 w-16 rounded-md border border-[#cb922a] bg-[#2c221b]/80" />
              </motion.div>
              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: [0, 1, 1, 0], y: [12, 0, 0, -8] }}
                transition={{ duration: 1.0 }}
                className="absolute bottom-20 font-mono text-xs uppercase tracking-[0.35em] text-[#e9c982]"
              >
                Opening Studio…
              </motion.p>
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
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
        className="relative"
      >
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
          onLogout={handleLogout}
        />
      </motion.div>
    </AnimatePresence>
  );
}
