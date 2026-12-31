import { z } from 'zod';

// =============================================================================
// Strict Input Validation Schemas (Zod .strict() — TypeScript equivalent of Pydantic)
// Rejects unknown fields, enforces exact types, and caps lengths to prevent abuse.
// =============================================================================

export const RequirementStatusSchema = z.enum(['Confirmed', 'Unclear', 'Missing']);
export const RequirementCategorySchema = z.enum([
  'page',
  'feature',
  'design',
  'content',
  'constraint',
  'timeline',
  'role',
  'integration',
]);
export const SourceTypeSchema = z.enum([
  'original_request',
  'client_answer',
  'freelancer_edit',
  'ai_suggestion',
]);
export const PrioritySchema = z.enum(['high', 'medium', 'low']);

export const RequirementImportanceSchema = z.enum(['required', 'optional', 'not_applicable']);

export const RequirementItemSchema = z
  .object({
    id: z.string().min(1).max(64),
    title: z.string().min(1).max(200),
    description: z.string().min(1).max(1200),
    category: RequirementCategorySchema,
    status: RequirementStatusSchema,
    importance: RequirementImportanceSchema.default('required'),
    source_quote: z.string().max(600).nullable().optional(),
    source_type: SourceTypeSchema,
    page_or_module: z.string().max(120).nullable().optional(),
    confidence: z.number().min(0).max(1).default(0.8),
    unresolved_question: z.string().max(500).nullable().optional(),
  })
  .strict();

export const QuestionItemSchema = z
  .object({
    id: z.string().min(1).max(64),
    text: z.string().min(5).max(500),
    why_it_matters: z.string().max(400).default(''),
    priority: PrioritySchema,
    related_requirement_id: z.string().max(64).nullable().optional(),
    selected_for_client: z.boolean().default(true),
    answer_status: z.enum(['open', 'answered', 'skipped']).default('open'),
    answer_text: z.string().max(5000).nullable().optional(),
    answer_source: z.enum(['client_portal', 'freelancer_manual']).nullable().optional(),
    answered_at: z.string().nullable().optional(),
  })
  .strict();

export const BlueprintPageSchema = z
  .object({
    name: z.string().min(1).max(100),
    purpose: z.string().min(1).max(400),
    status: z.enum(['Confirmed', 'Proposed']),
    sections: z.array(z.string().max(140)).max(20).default([]),
    interactions: z.array(z.string().max(200)).max(15).default([]),
    content_needed: z.array(z.string().max(200)).max(15).default([]),
    open_decisions: z.array(z.string().max(250)).max(15).default([]),
  })
  .strict();

export const ContradictionSchema = z
  .object({
    id: z.string().min(1).max(64),
    title: z.string().min(1).max(200),
    statement_a: z.string().min(1).max(500),
    statement_b: z.string().min(1).max(500),
    resolution_question: z.string().min(1).max(400),
    resolved: z.boolean().default(false),
    resolution_note: z.string().max(1000).nullable().optional(),
  })
  .strict();

export const DeliverableItemSchema = z
  .object({
    id: z.string().min(1).max(64),
    label: z.string().min(1).max(240),
    status: z.enum(['Confirmed', 'To be confirmed', 'Suggested']),
    done: z.boolean().default(false),
  })
  .strict();

export const StructuredBriefSchema = z
  .object({
    overview: z.string().min(1).max(2500),
    project_type: z.string().min(1).max(120),
    requirements: z.array(RequirementItemSchema).max(60),
    questions: z.array(QuestionItemSchema).max(30),
    blueprint_pages: z.array(BlueprintPageSchema).max(25),
    contradictions: z.array(ContradictionSchema).max(15).default([]),
    deliverables: z.array(DeliverableItemSchema).max(40),
    assumptions_warning: z.string().max(600).default(
      'Only items marked Confirmed are backed by explicit client text. Suggested items require human approval.'
    ),
  })
  .strict();

export const ScopeDiffItemSchema = z
  .object({
    type: z.enum(['added', 'updated', 'resolved', 'conflict', 'unchanged']),
    label: z.string().min(1).max(200),
    detail: z.string().min(1).max(600),
    source: z.enum(['client_portal', 'freelancer_manual', 'ai_reanalysis']),
  })
  .strict();

// --- Request Body Schemas (.strict() rejects unexpected fields) ---

export const GuestLoginRequestSchema = z
  .object({
    display_name: z.string().trim().min(1).max(80).optional(),
  })
  .strict();

export const CreateProjectRequestSchema = z
  .object({
    title: z.string().trim().min(2).max(160),
    original_request: z.string().trim().min(15, 'Please paste at least a short client request (15+ chars).').max(15000),
    context_notes: z.string().trim().max(5000).optional(),
  })
  .strict();

export const PatchBriefRequestSchema = z
  .object({
    title: z.string().trim().min(2).max(160).optional(),
    overview: z.string().trim().min(1).max(2500).optional(),
    requirements: z.array(RequirementItemSchema).max(60).optional(),
    questions: z.array(QuestionItemSchema).max(30).optional(),
    blueprint_pages: z.array(BlueprintPageSchema).max(25).optional(),
    contradictions: z.array(ContradictionSchema).max(15).optional(),
    deliverables: z.array(DeliverableItemSchema).max(40).optional(),
    status: z.enum(['draft', 'analyzed', 'awaiting_client', 'reviewed', 'approved']).optional(),
  })
  .strict();

export const CreateInvitationRequestSchema = z
  .object({
    recipient_name: z.string().trim().min(1).max(120).default('Client'),
    recipient_email: z.string().trim().email('Please enter a valid email address.').max(254),
    message: z.string().trim().max(2000).optional(),
    selected_question_ids: z.array(z.string().max(64)).max(30).optional(),
    send_email: z.boolean().default(true),
  })
  .strict();

export const ClientAnswerItemSchema = z
  .object({
    question_id: z.string().min(1).max(64),
    answer: z.string().trim().max(5000),
  })
  .strict();

export const RequirementFeedbackItemSchema = z
  .object({
    requirement_id: z.string().min(1).max(64),
    action: z.enum(['confirm', 'correct', 'reject']),
    note: z.string().trim().max(1500).optional(),
  })
  .strict();

export const SubmitClientReviewRequestSchema = z
  .object({
    answers: z.array(ClientAnswerItemSchema).max(30).default([]),
    requirement_feedback: z.array(RequirementFeedbackItemSchema).max(60).default([]),
    contradiction_notes: z
      .array(
        z
          .object({
            contradiction_id: z.string().min(1).max(64),
            resolution: z.string().trim().min(1).max(1500),
          })
          .strict()
      )
      .max(15)
      .default([]),
    additional_requests: z.string().trim().max(4000).optional(),
    idempotency_key: z.string().trim().min(8).max(128).optional(),
  })
  .strict();

export const ManualClientAnswerRequestSchema = SubmitClientReviewRequestSchema.extend({
  source_note: z.string().trim().max(300).optional(),
}).strict();

export type RequirementItem = z.infer<typeof RequirementItemSchema>;
export type QuestionItem = z.infer<typeof QuestionItemSchema>;
export type BlueprintPage = z.infer<typeof BlueprintPageSchema>;
export type ContradictionItem = z.infer<typeof ContradictionSchema>;
export type DeliverableItem = z.infer<typeof DeliverableItemSchema>;
export type StructuredBrief = z.infer<typeof StructuredBriefSchema>;
export type ScopeDiffItem = z.infer<typeof ScopeDiffItemSchema>;
