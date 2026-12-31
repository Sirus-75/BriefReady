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
      await new Promise((r) => window.setTimeout(r, 980));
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
          enteringStudio={enteringStudio}
          error={authError}
        />

        {/* Subtle golden aperture flash as the real 3D cube camera zooms inside */}
        <AnimatePresence>
          {enteringStudio && (
            <motion.div
              key="portal-iris"
              initial={{ opacity: 0 }}
              animate={{ opacity: [0, 0, 0.85] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.95, times: [0, 0.62, 1], ease: 'easeIn' }}
              className="pointer-events-none fixed inset-0 z-[100]"
              style={{
                background:
                  'radial-gradient(circle at 70% 48%, rgba(243,231,208,0.92) 0%, rgba(169,148,120,0.96) 55%, rgba(20,15,11,0.98) 100%)',
              }}
              aria-hidden="true"
            />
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
