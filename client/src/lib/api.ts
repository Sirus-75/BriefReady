import type { AuthUser, BriefBundle, ClientPortalData, ProjectRecord, StructuredBrief } from './types';

const TOKEN_KEY = 'briefready_session_token';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({ error: `Request failed (${res.status})` }));
    throw new Error(errBody.error || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  async guestLogin(display_name?: string): Promise<{ token: string; user: AuthUser }> {
    const data = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/guest', {
      method: 'POST',
      body: JSON.stringify(display_name ? { display_name } : {}),
    });
    setStoredToken(data.token);
    return data;
  },

  async me(): Promise<{ user: AuthUser }> {
    return apiFetch<{ user: AuthUser }>('/api/auth/me');
  },

  async listProjects(): Promise<{ projects: ProjectRecord[] }> {
    return apiFetch<{ projects: ProjectRecord[] }>('/api/projects');
  },

  async createProject(payload: {
    title: string;
    original_request: string;
    context_notes?: string;
  }): Promise<{ project: ProjectRecord }> {
    return apiFetch<{ project: ProjectRecord }>('/api/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async deleteProject(projectId: string): Promise<{ ok: boolean; deleted_id: string }> {
    return apiFetch(`/api/projects/${projectId}`, {
      method: 'DELETE',
    });
  },

  async analyzeProject(projectId: string): Promise<{ project: ProjectRecord; brief: StructuredBrief }> {
    return apiFetch<{ project: ProjectRecord; brief: StructuredBrief }>(`/api/projects/${projectId}/analyze`, {
      method: 'POST',
    });
  },

  async getBrief(projectId: string): Promise<BriefBundle> {
    return apiFetch<BriefBundle>(`/api/projects/${projectId}/brief`);
  },

  async patchBrief(
    projectId: string,
    payload: Partial<{
      title: string;
      overview: string;
      requirements: StructuredBrief['requirements'];
      questions: StructuredBrief['questions'];
      blueprint_pages: StructuredBrief['blueprint_pages'];
      contradictions: StructuredBrief['contradictions'];
      deliverables: StructuredBrief['deliverables'];
      status: ProjectRecord['status'];
    }>
  ): Promise<{ project: ProjectRecord; brief: StructuredBrief }> {
    return apiFetch(`/api/projects/${projectId}/brief`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async createInvitation(
    projectId: string,
    payload: {
      recipient_name: string;
      recipient_email: string;
      message?: string;
      selected_question_ids?: string[];
      send_email: boolean;
    }
  ): Promise<{ invitation: { review_code: string }; review_url: string; email_delivery_mode: 'resend' | 'preview_only' }> {
    return apiFetch(`/api/projects/${projectId}/invitations`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async submitManualAnswers(
    projectId: string,
    payload: {
      answers: Array<{ question_id: string; answer: string }>;
      requirement_feedback: Array<{ requirement_id: string; action: 'confirm' | 'correct' | 'reject'; note?: string }>;
      contradiction_notes: Array<{ contradiction_id: string; resolution: string }>;
      additional_requests?: string;
      source_note?: string;
    }
  ): Promise<{ project: ProjectRecord; brief: StructuredBrief }> {
    return apiFetch(`/api/projects/${projectId}/manual-answers`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getReviewPortal(code: string): Promise<ClientPortalData> {
    return apiFetch<ClientPortalData>(`/api/review/${encodeURIComponent(code)}`);
  },

  async submitReviewPortal(
    code: string,
    payload: {
      answers: Array<{ question_id: string; answer: string }>;
      requirement_feedback: Array<{ requirement_id: string; action: 'confirm' | 'correct' | 'reject'; note?: string }>;
      contradiction_notes: Array<{ contradiction_id: string; resolution: string }>;
      additional_requests?: string;
      idempotency_key: string;
    }
  ): Promise<{ ok: boolean; message: string; version_number: number; changes_recorded: number }> {
    return apiFetch(`/api/review/${encodeURIComponent(code)}/submit`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async downloadPdf(projectId: string, filename: string): Promise<void> {
    const token = getStoredToken();
    const res = await fetch(`/api/projects/${projectId}/pdf`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error('Failed to generate PDF.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  },
};
