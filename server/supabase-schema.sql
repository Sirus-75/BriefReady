-- =============================================================================
-- BriefReady — Supabase / PostgreSQL Schema with Row-Level Security (RLS)
-- =============================================================================
-- Run this SQL inside the Supabase SQL Editor.
-- Note:
--   1. Freelancer workspace tables enforce strict owner_id = auth.uid() RLS.
--   2. Public client portal requests go ONLY through the BriefReady Express API
--      (using the backend-only service_role key), never directly from browser.
--   3. change_events is append-only (audit log cannot be updated or deleted).
-- =============================================================================

create extension if not exists pgcrypto;

-- 1. Users (maps to Supabase Auth or guest session owners)
create table if not exists public.users (
  id text primary key,
  name text not null,
  email text,
  role text not null default 'freelancer' check (role in ('freelancer', 'guest')),
  created_at timestamptz not null default now()
);

-- 2. Projects
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null references public.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  original_request text not null check (char_length(original_request) between 10 and 15000),
  context_notes text check (context_notes is null or char_length(context_notes) <= 5000),
  status text not null default 'draft' check (status in ('draft', 'analyzed', 'awaiting_client', 'reviewed', 'approved')),
  current_version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Brief Versions (Living Brief snapshots)
create table if not exists public.brief_versions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  version_number int not null,
  content_json jsonb not null,
  summary text not null default '',
  created_by text not null,
  created_at timestamptz not null default now(),
  unique (project_id, version_number)
);

-- 4. Requirements (3-tag evidence-backed inventory)
create table if not exists public.requirements (
  id text not null,
  project_id uuid not null references public.projects(id) on delete cascade,
  version_id uuid references public.brief_versions(id) on delete set null,
  title text not null,
  description text not null,
  category text not null check (category in ('page', 'feature', 'design', 'content', 'constraint', 'timeline', 'role', 'integration')),
  status text not null check (status in ('Confirmed', 'Unclear', 'Missing')),
  source_quote text,
  source_type text not null check (source_type in ('original_request', 'client_answer', 'freelancer_edit', 'ai_suggestion')),
  page_or_module text,
  confidence real not null default 0.8,
  unresolved_question text,
  created_at timestamptz not null default now(),
  primary key (project_id, id)
);

-- 5. Clarification Questions
create table if not exists public.questions (
  id text not null,
  project_id uuid not null references public.projects(id) on delete cascade,
  text text not null,
  why_it_matters text not null default '',
  priority text not null check (priority in ('high', 'medium', 'low')),
  related_requirement_id text,
  selected_for_client boolean not null default true,
  answer_status text not null default 'open' check (answer_status in ('open', 'answered', 'skipped')),
  answer_text text,
  answer_source text check (answer_source is null or answer_source in ('client_portal', 'freelancer_manual')),
  answered_at timestamptz,
  primary key (project_id, id)
);

-- 6. Invitations (simple code now; token_hash column ready for magic-link upgrade)
create table if not exists public.invitations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  review_code text not null unique,
  recipient_name text not null default 'Client',
  recipient_email text not null,
  message text,
  channel text not null default 'email' check (channel in ('email', 'in_person')),
  token_hash text,
  expires_at timestamptz,
  revoked_at timestamptz,
  status text not null default 'draft' check (status in ('draft', 'sent', 'opened', 'submitted', 'expired')),
  email_sent_id text,
  created_at timestamptz not null default now()
);

-- 7. Client Responses
create table if not exists public.client_responses (
  id uuid primary key default gen_random_uuid(),
  invitation_id uuid not null references public.invitations(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  submitted_by text not null check (submitted_by in ('client_portal', 'freelancer_manual')),
  payload_json jsonb not null,
  idempotency_key text,
  submitted_at timestamptz not null default now(),
  unique (invitation_id, idempotency_key)
);

-- 8. Change Events (append-only audit log + Scope Radar history)
create table if not exists public.change_events (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  actor text not null,
  change_type text not null,
  summary text not null,
  details_json jsonb,
  created_at timestamptz not null default now()
);

-- Indexes for fast lookups
create index if not exists idx_projects_owner on public.projects(owner_id);
create index if not exists idx_invitations_code on public.invitations(review_code);
create index if not exists idx_change_events_project on public.change_events(project_id, created_at desc);

-- =============================================================================
-- ROW-LEVEL SECURITY (RLS) & SECURITY POLICIES
-- =============================================================================
alter table public.users enable row level security;
alter table public.projects enable row level security;
alter table public.brief_versions enable row level security;
alter table public.requirements enable row level security;
alter table public.questions enable row level security;
alter table public.invitations enable row level security;
alter table public.client_responses enable row level security;
alter table public.change_events enable row level security;

-- Users: read/update only own row
create policy "users_select_own" on public.users
  for select using (id = auth.uid()::text);
create policy "users_update_own" on public.users
  for update using (id = auth.uid()::text);

-- Projects: strict ownership isolation (IDOR protection at DB level)
create policy "projects_select_own" on public.projects
  for select using (owner_id = auth.uid()::text);
create policy "projects_insert_own" on public.projects
  for insert with check (owner_id = auth.uid()::text);
create policy "projects_update_own" on public.projects
  for update using (owner_id = auth.uid()::text);
create policy "projects_delete_own" on public.projects
  for delete using (owner_id = auth.uid()::text);

-- Child tables: accessible only when parent project belongs to auth.uid()
create policy "brief_versions_owner_all" on public.brief_versions
  for all using (
    exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()::text)
  );

create policy "requirements_owner_all" on public.requirements
  for all using (
    exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()::text)
  );

create policy "questions_owner_all" on public.questions
  for all using (
    exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()::text)
  );

create policy "invitations_owner_all" on public.invitations
  for all using (
    exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()::text)
  );

create policy "client_responses_owner_select" on public.client_responses
  for select using (
    exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()::text)
  );

-- Change events: owner can read & insert, NOBODY can update or delete (immutable audit trail)
create policy "change_events_owner_select" on public.change_events
  for select using (
    exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()::text)
  );
create policy "change_events_owner_insert" on public.change_events
  for insert with check (
    exists (select 1 from public.projects p where p.id = project_id and p.owner_id = auth.uid()::text)
  );
