import { useCallback, useEffect, useState } from 'react';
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
      setUser(u);
      const list = await loadProjects();
      if (list.length > 0) {
        await selectProject(list[0].id);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to start guest session.');
    } finally {
      setAuthLoading(false);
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
      <LandingPage
        onGuestLogin={handleGuestLogin}
        loading={authLoading}
        error={authError}
        onReplayLetter={() => {
          try {
            sessionStorage.removeItem('briefready_letter_opened');
          } catch {
            // ignore storage error
          }
          setLetterOpened(false);
        }}
      />
    );
  }

  return (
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
  );
}
