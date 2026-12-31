export type RequirementStatus = 'Confirmed' | 'Unclear' | 'Missing';
export type RequirementCategory =
  | 'page'
  | 'feature'
  | 'design'
  | 'content'
  | 'constraint'
  | 'timeline'
  | 'role'
  | 'integration';
export type SourceType = 'original_request' | 'client_answer' | 'freelancer_edit' | 'ai_suggestion';
export type Priority = 'high' | 'medium' | 'low';

export type RequirementImportance = 'required' | 'optional' | 'not_applicable';

export interface RequirementItem {
  id: string;
  title: string;
  description: string;
  category: RequirementCategory;
  status: RequirementStatus;
  importance?: RequirementImportance;
  source_quote?: string | null;
  source_type: SourceType;
  page_or_module?: string | null;
  confidence: number;
  unresolved_question?: string | null;
}

export interface QuestionItem {
  id: string;
  text: string;
  why_it_matters: string;
  priority: Priority;
  related_requirement_id?: string | null;
  selected_for_client: boolean;
  answer_status: 'open' | 'answered' | 'skipped';
  answer_text?: string | null;
  answer_source?: 'client_portal' | 'freelancer_manual' | null;
  answered_at?: string | null;
}

export interface BlueprintPage {
  name: string;
  purpose: string;
  status: 'Confirmed' | 'Proposed';
  sections: string[];
  interactions: string[];
  content_needed: string[];
  open_decisions: string[];
}

export interface ContradictionItem {
  id: string;
  title: string;
  statement_a: string;
  statement_b: string;
  resolution_question: string;
  resolved: boolean;
  resolution_note?: string | null;
}

export interface DeliverableItem {
  id: string;
  label: string;
  status: 'Confirmed' | 'To be confirmed' | 'Suggested';
  done: boolean;
}

export interface StructuredBrief {
  overview: string;
  project_type: string;
  requirements: RequirementItem[];
  questions: QuestionItem[];
  blueprint_pages: BlueprintPage[];
  contradictions: ContradictionItem[];
  deliverables: DeliverableItem[];
  assumptions_warning: string;
}

export interface AuthUser {
  id: string;
  name: string;
  role: 'freelancer' | 'guest';
}

export interface ProjectRecord {
  id: string;
  owner_id: string;
  title: string;
  original_request: string;
  context_notes: string | null;
  status: 'draft' | 'analyzed' | 'awaiting_client' | 'reviewed' | 'approved';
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

export interface ChangeEventRecord {
  id: string;
  project_id: string;
  actor: string;
  change_type: string;
  summary: string;
  details_json: unknown;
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
  status: 'draft' | 'sent' | 'opened' | 'submitted' | 'expired';
  email_delivery_mode: 'resend' | 'preview_only';
  created_at: string;
  submitted_at: string | null;
}

export interface BriefBundle {
  project: ProjectRecord;
  brief: StructuredBrief | null;
  latest_version: BriefVersionRecord | null;
  versions: BriefVersionRecord[];
  events: ChangeEventRecord[];
  invitations: InvitationRecord[];
}

export interface ClientPortalData {
  invitation: {
    recipient_name: string;
    message: string | null;
    status: string;
  };
  project: {
    title: string;
    project_type: string;
    overview: string;
    original_request: string;
  };
  requirements: RequirementItem[];
  questions: QuestionItem[];
  contradictions: ContradictionItem[];
  already_submitted: boolean;
}
