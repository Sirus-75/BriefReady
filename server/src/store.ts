import crypto from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { StructuredBrief } from './schemas.js';

export type ProjectStatus = 'draft' | 'analyzed' | 'awaiting_client' | 'reviewed' | 'approved';
export type InvitationStatus = 'draft' | 'sent' | 'opened' | 'submitted' | 'expired';

export interface ProjectRecord {
  id: string;
  owner_id: string;
  title: string;
  original_request: string;
  context_notes: string | null;
  status: ProjectStatus;
  current_version: number;
  ai_mode: 'gemini' | 'local_fallback' | null;
  created_at: string;
  updated_at: string;
}

export interface BriefVersionRecord {
  id: string;
  project_id: string;
  version_number: number;
  content_json: StructuredBrief;
  summary: string;
  created_by: string;
  created_at: string;
}

export interface InvitationRecord {
  id: string;
  project_id: string;
  review_code: string;
  recipient_name: string;
  recipient_email: string;
  message: string | null;
  channel: 'email' | 'in_person';
  status: InvitationStatus;
  selected_question_ids: string[];
  email_sent_id: string | null;
  email_delivery_mode: 'resend' | 'preview_only';
  created_at: string;
  submitted_at: string | null;
}

export interface ChangeEventRecord {
  id: string;
  project_id: string;
  actor: string;
  change_type: string;
  summary: string;
  details_json: unknown;
  created_at: string;
}

interface MemoryState {
  users: Map<string, { id: string; name: string; role: 'freelancer' | 'guest'; created_at: string }>;
  projects: Map<string, ProjectRecord>;
  versions: Map<string, BriefVersionRecord[]>;
  invitations: Map<string, InvitationRecord>;
  invitationsByCode: Map<string, string>;
  submittedKeys: Set<string>;
  events: Map<string, ChangeEventRecord[]>;
}

const mem: MemoryState = {
  users: new Map(),
  projects: new Map(),
  versions: new Map(),
  invitations: new Map(),
  invitationsByCode: new Map(),
  submittedKeys: new Set(),
  events: new Map(),
};

let supabase: SupabaseClient | null = null;
const supabaseUrl = process.env.SUPABASE_URL?.trim();
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
if (supabaseUrl && supabaseKey) {
  supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export class DatabaseConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DatabaseConfigurationError';
  }
}

function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new DatabaseConfigurationError('Database and API are not connected.');
  }
  return supabase;
}

export function isSupabaseActive(): boolean {
  return Boolean(supabase);
}

export async function ensureUser(id: string, name: string, role: 'freelancer' | 'guest'): Promise<void> {
  const db = requireSupabase();
  if (!mem.users.has(id)) {
    mem.users.set(id, { id, name, role, created_at: new Date().toISOString() });
  }
  await db.from('users').upsert({ id, name, role }, { onConflict: 'id' });
}

export async function createProject(params: {
  owner_id: string;
  title: string;
  original_request: string;
  context_notes?: string;
}): Promise<ProjectRecord> {
  const db = requireSupabase();
  const now = new Date().toISOString();
  const project: ProjectRecord = {
    id: crypto.randomUUID(),
    owner_id: params.owner_id,
    title: params.title,
    original_request: params.original_request,
    context_notes: params.context_notes?.trim() || null,
    status: 'draft',
    current_version: 0,
    ai_mode: null,
    created_at: now,
    updated_at: now,
  };
  mem.projects.set(project.id, project);

  await db.from('projects').insert({
    id: project.id,
    owner_id: project.owner_id,
    title: project.title,
    original_request: project.original_request,
    context_notes: project.context_notes,
    status: project.status,
    current_version: project.current_version,
  });
  return project;
}

export async function listProjectsByOwner(owner_id: string): Promise<ProjectRecord[]> {
  if (supabase) {
    const { data } = await supabase
      .from('projects')
      .select('*')
      .eq('owner_id', owner_id)
      .order('updated_at', { ascending: false });
    if (data && data.length > 0) {
      return data.map((row) => ({
        ...(row as ProjectRecord),
        ai_mode: mem.projects.get(row.id as string)?.ai_mode ?? null,
      }));
    }
  }
  return Array.from(mem.projects.values())
    .filter((p) => p.owner_id === owner_id)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

const deletingProjects = new Set<string>();
const projectCacheGen = new Map<string, number>();

export async function getProjectById(projectId: string): Promise<ProjectRecord | null> {
  if (deletingProjects.has(projectId)) return null;
  const cached = mem.projects.get(projectId);
  if (cached) return cached;
  const gen = projectCacheGen.get(projectId) ?? 0;
  if (supabase) {
    const { data, error } = await supabase.from('projects').select('*').eq('id', projectId).maybeSingle();
    if (error) {
      throw new Error(`Database error reading project: ${error.message}`);
    }
    if (data) {
      // Do not repopulate cache if a deletion started or completed while this read was in flight
      if (deletingProjects.has(projectId) || (projectCacheGen.get(projectId) ?? 0) !== gen) {
        return null;
      }
      const rec = { ...(data as ProjectRecord), ai_mode: null };
      mem.projects.set(rec.id, rec);
      return rec;
    }
  }
  return null;
}

export async function deleteProjectById(projectId: string): Promise<void> {
  const db = requireSupabase();
  deletingProjects.add(projectId);
  projectCacheGen.set(projectId, (projectCacheGen.get(projectId) ?? 0) + 1);
  try {
    const { error } = await db.from('projects').delete().eq('id', projectId);
    if (error) {
      throw new Error(`Database error deleting project: ${error.message}`);
    }
    // Invalidate caches only after confirmed database deletion
    projectCacheGen.set(projectId, (projectCacheGen.get(projectId) ?? 0) + 1);
    mem.projects.delete(projectId);
    mem.versions.delete(projectId);
    mem.events.delete(projectId);
  } finally {
    deletingProjects.delete(projectId);
  }
}

export async function updateProject(
  projectId: string,
  patch: Partial<Pick<ProjectRecord, 'title' | 'status' | 'current_version' | 'ai_mode'>>
): Promise<ProjectRecord | null> {
  const existing = await getProjectById(projectId);
  if (!existing) return null;
  const updated: ProjectRecord = {
    ...existing,
    ...patch,
    updated_at: new Date().toISOString(),
  };
  mem.projects.set(projectId, updated);
  if (supabase) {
    await supabase
      .from('projects')
      .update({
        title: updated.title,
        status: updated.status,
        current_version: updated.current_version,
        updated_at: updated.updated_at,
      })
      .eq('id', projectId);
  }
  return updated;
}

export async function saveBriefVersion(params: {
  project_id: string;
  content_json: StructuredBrief;
  summary: string;
  created_by: string;
}): Promise<BriefVersionRecord> {
  const list = mem.versions.get(params.project_id) ?? [];
  const version_number = list.length + 1;
  const version: BriefVersionRecord = {
    id: crypto.randomUUID(),
    project_id: params.project_id,
    version_number,
    content_json: params.content_json,
    summary: params.summary,
    created_by: params.created_by,
    created_at: new Date().toISOString(),
  };
  list.push(version);
  mem.versions.set(params.project_id, list);

  await updateProject(params.project_id, { current_version: version_number });

  if (supabase) {
    await supabase.from('brief_versions').insert({
      id: version.id,
      project_id: version.project_id,
      version_number: version.version_number,
      content_json: version.content_json,
      summary: version.summary,
      created_by: version.created_by,
    });
  }
  return version;
}

export async function getLatestBriefVersion(projectId: string): Promise<BriefVersionRecord | null> {
  const list = await listBriefVersions(projectId);
  if (list.length === 0) return null;
  return list[list.length - 1];
}

export async function listBriefVersions(projectId: string): Promise<BriefVersionRecord[]> {
  const cached = mem.versions.get(projectId);
  if (cached && cached.length > 0) return cached;
  if (supabase) {
    const { data } = await supabase
      .from('brief_versions')
      .select('*')
      .eq('project_id', projectId)
      .order('version_number', { ascending: true });
    if (data && data.length > 0) {
      const typed = data as BriefVersionRecord[];
      mem.versions.set(projectId, typed);
      return typed;
    }
  }
  return [];
}

export async function addChangeEvent(params: {
  project_id: string;
  actor: string;
  change_type: string;
  summary: string;
  details_json?: unknown;
}): Promise<ChangeEventRecord> {
  const ev: ChangeEventRecord = {
    id: crypto.randomUUID(),
    project_id: params.project_id,
    actor: params.actor,
    change_type: params.change_type,
    summary: params.summary,
    details_json: params.details_json ?? null,
    created_at: new Date().toISOString(),
  };
  const list = mem.events.get(params.project_id) ?? [];
  list.unshift(ev);
  mem.events.set(params.project_id, list);

  if (supabase) {
    await supabase.from('change_events').insert({
      id: ev.id,
      project_id: ev.project_id,
      actor: ev.actor,
      change_type: ev.change_type,
      summary: ev.summary,
      details_json: ev.details_json,
    });
  }
  return ev;
}

export async function listChangeEvents(projectId: string): Promise<ChangeEventRecord[]> {
  const cached = mem.events.get(projectId);
  if (cached && cached.length > 0) return cached;
  if (supabase) {
    const { data } = await supabase
      .from('change_events')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false });
    if (data && data.length > 0) {
      const typed = data as ChangeEventRecord[];
      mem.events.set(projectId, typed);
      return typed;
    }
  }
  return [];
}

export async function createInvitation(params: {
  project_id: string;
  recipient_name: string;
  recipient_email: string;
  message?: string;
  channel: 'email' | 'in_person';
  selected_question_ids: string[];
  email_sent_id: string | null;
  email_delivery_mode: 'resend' | 'preview_only';
  status: InvitationStatus;
}): Promise<InvitationRecord> {
  const review_code = crypto.randomBytes(12).toString('base64url');
  const inv: InvitationRecord = {
    id: crypto.randomUUID(),
    project_id: params.project_id,
    review_code,
    recipient_name: params.recipient_name,
    recipient_email: params.recipient_email,
    message: params.message ?? null,
    channel: params.channel,
    status: params.status,
    selected_question_ids: params.selected_question_ids,
    email_sent_id: params.email_sent_id,
    email_delivery_mode: params.email_delivery_mode,
    created_at: new Date().toISOString(),
    submitted_at: null,
  };
  mem.invitations.set(inv.id, inv);
  mem.invitationsByCode.set(inv.review_code, inv.id);

  if (supabase) {
    await supabase.from('invitations').insert({
      id: inv.id,
      project_id: inv.project_id,
      review_code: inv.review_code,
      recipient_name: inv.recipient_name,
      recipient_email: inv.recipient_email,
      message: inv.message,
      channel: inv.channel,
      status: inv.status,
      email_sent_id: inv.email_sent_id,
    });
  }
  return inv;
}

export async function getInvitationByCode(code: string): Promise<InvitationRecord | null> {
  const id = mem.invitationsByCode.get(code);
  if (id) return mem.invitations.get(id) ?? null;
  if (supabase) {
    const { data } = await supabase.from('invitations').select('*').eq('review_code', code).maybeSingle();
    if (data) {
      const inv: InvitationRecord = {
        ...(data as InvitationRecord),
        selected_question_ids: [],
        email_delivery_mode: data.email_sent_id ? 'resend' : 'preview_only',
        submitted_at: null,
      };
      mem.invitations.set(inv.id, inv);
      mem.invitationsByCode.set(inv.review_code, inv.id);
      return inv;
    }
  }
  return null;
}

export async function listInvitationsByProject(projectId: string): Promise<InvitationRecord[]> {
  return Array.from(mem.invitations.values())
    .filter((i) => i.project_id === projectId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function markInvitationOpened(code: string): Promise<void> {
  const inv = await getInvitationByCode(code);
  if (!inv || inv.status !== 'sent') return;
  inv.status = 'opened';
  if (supabase) {
    await supabase.from('invitations').update({ status: 'opened' }).eq('id', inv.id);
  }
}

export async function markInvitationSubmitted(inv: InvitationRecord, idempotencyKey?: string): Promise<boolean> {
  // Replay / double-submit protection
  if (inv.status === 'submitted') return false;
  if (idempotencyKey) {
    const composite = `${inv.id}:${idempotencyKey}`;
    if (mem.submittedKeys.has(composite)) return false;
    mem.submittedKeys.add(composite);
  }
  inv.status = 'submitted';
  inv.submitted_at = new Date().toISOString();
  if (supabase) {
    await supabase.from('invitations').update({ status: 'submitted' }).eq('id', inv.id);
  }
  return true;
}
