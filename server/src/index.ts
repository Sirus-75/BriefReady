import 'dotenv/config';
import crypto from 'node:crypto';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { ZodError } from 'zod';
import { createSessionToken, requireAuth } from './auth.js';
import { generateBriefPdfBuffer, sendClientSummaryEmail } from './email.js';
import { AiConfigurationError, AiUpstreamError, analyzeClientRequest, applyClientFeedbackToBrief } from './gemini.js';
import {
  CreateInvitationRequestSchema,
  CreateProjectRequestSchema,
  GuestLoginRequestSchema,
  ManualClientAnswerRequestSchema,
  PatchBriefRequestSchema,
  SubmitClientReviewRequestSchema,
} from './schemas.js';
import {
  addChangeEvent,
  createInvitation,
  createProject,
  DatabaseConfigurationError,
  deleteProjectById,
  ensureUser,
  getInvitationByCode,
  getLatestBriefVersion,
  getProjectById,
  isSupabaseActive,
  listBriefVersions,
  listChangeEvents,
  listInvitationsByProject,
  listProjectsByOwner,
  markInvitationOpened,
  markInvitationSubmitted,
  saveBriefVersion,
  updateProject,
} from './store.js';

const app = express();
const PORT = Number(process.env.PORT || 4000);
const APP_BASE_URL = (process.env.APP_BASE_URL || 'http://localhost:5173').replace(/\/$/, '');

const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

// Trust proxy on Vercel/Render so rate limiting sees real client IPs
app.set('trust proxy', 1);

// 1. Security Headers (CSP, X-Frame-Options, X-Content-Type-Options, HSTS, Referrer-Policy)
app.use(
  helmet({
    frameguard: { action: 'deny' },
    noSniff: true,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    hsts: process.env.NODE_ENV === 'production' ? { maxAge: 63072000, includeSubDomains: true, preload: true } : false,
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'blob:'],
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
      },
    },
  })
);

// 2. Strict CORS Allowlist (with safe same-origin + Vercel preview support)
const dynamicOrigins = [
  ...allowedOrigins,
  ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
  ...(process.env.VERCEL_PROJECT_PRODUCTION_URL ? [`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`] : []),
  ...(process.env.APP_BASE_URL ? [process.env.APP_BASE_URL.replace(/\/$/, '')] : []),
];

app.use((req: Request, res: Response, next: NextFunction) => {
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();

  // Check if the request originates from the exact same host (e.g., Vercel monorepo /api rewrite)
  let isSameHost = false;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      isSameHost = originHost === host;
    } catch {
      isSameHost = false;
    }
  }

  const isLocalDev = Boolean(origin && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin));
  const isBriefReadyVercel = Boolean(origin && /^https:\/\/brief-?ready[a-z0-9-]*\.vercel\.app$/i.test(origin));
  const isAllowed = !origin || isSameHost || isLocalDev || isBriefReadyVercel || dynamicOrigins.includes(origin);

  cors({
    origin: (_reqOrigin, callback) => {
      if (isAllowed) {
        callback(null, true);
        return;
      }
      callback(new Error('Origin not allowed by CORS policy.'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })(req, res, next);
});

// 3. Body size cap (prevents oversized payload attacks)
app.use(express.json({ limit: '250kb' }));

// 4. Rate Limiting
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 90,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down and try again shortly.' },
});

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 12,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'AI analysis rate limit reached. Please wait a minute before retrying.' },
});

const publicPortalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Rate limit exceeded on review portal. Please wait a moment.' },
});

app.use('/api', apiLimiter);

// Safe helper to enforce project ownership (prevents IDOR)
async function getOwnedProjectOrRespond(projectId: string, userId: string, res: Response) {
  const project = await getProjectById(projectId);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return null;
  }
  if (project.owner_id !== userId) {
    res.status(403).json({ error: 'Forbidden: you do not have access to this project.' });
    return null;
  }
  return project;
}

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: 'briefready-api',
    database: isSupabaseActive() ? 'supabase' : 'not_configured',
    gemini_configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    resend_configured: Boolean(process.env.RESEND_API_KEY?.trim()),
    security: {
      helmet: true,
      cors_allowlist: true,
      strict_zod_validation: true,
      rate_limiting: true,
      replay_protection: true,
      guest_auth_ownership: true,
    },
  });
});

// --- Auth: Lightweight Guest Login ---
app.post('/api/auth/guest', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = GuestLoginRequestSchema.parse(req.body ?? {});
    const id = `guest_${crypto.randomUUID()}`;
    const name = parsed.display_name || 'Guest Freelancer';
    await ensureUser(id, name, 'guest');
    const token = createSessionToken({ id, name, role: 'guest' });
    res.status(201).json({
      token,
      user: { id, name, role: 'guest' },
    });
  } catch (err) {
    next(err);
  }
});

app.get('/api/auth/me', requireAuth, (req: Request, res: Response) => {
  res.json({ user: req.user });
});

// --- Projects (Protected: Ownership enforced) ---
app.get('/api/projects', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const projects = await listProjectsByOwner(req.user!.id);
    res.json({ projects });
  } catch (err) {
    next(err);
  }
});

app.post('/api/projects', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const parsed = CreateProjectRequestSchema.parse(req.body);
    const project = await createProject({
      owner_id: req.user!.id,
      title: parsed.title,
      original_request: parsed.original_request,
      context_notes: parsed.context_notes,
    });
    await addChangeEvent({
      project_id: project.id,
      actor: req.user!.name,
      change_type: 'project_created',
      summary: 'Original client request saved unchanged.',
    });
    res.status(201).json({ project });
  } catch (err) {
    next(err);
  }
});

app.delete('/api/projects/:id', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const project = await getOwnedProjectOrRespond(String(req.params.id), req.user!.id, res);
    if (!project) return;
    await deleteProjectById(project.id);
    res.json({ ok: true, deleted_id: project.id });
  } catch (err) {
    next(err);
  }
});

app.post('/api/projects/:id/analyze', requireAuth, aiLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const project = await getOwnedProjectOrRespond(String(req.params.id), req.user!.id, res);
    if (!project) return;

    const { brief, mode } = await analyzeClientRequest(
      project.original_request,
      project.context_notes ?? undefined
    );
    await updateProject(project.id, { status: 'analyzed', ai_mode: mode });
    const version = await saveBriefVersion({
      project_id: project.id,
      content_json: brief,
      summary: mode === 'gemini' ? 'Initial Gemini AI evidence-backed analysis.' : 'Initial local evidence-backed extraction.',
      created_by: mode === 'gemini' ? 'BriefReady Gemini AI' : 'BriefReady Local Engine',
    });
    await addChangeEvent({
      project_id: project.id,
      actor: mode === 'gemini' ? 'Gemini AI' : 'Local Engine',
      change_type: 'analysis_completed',
      summary: `Extracted ${brief.requirements.length} requirement(s), ${brief.questions.length} question(s), and ${brief.contradictions.length} conflict(s).`,
    });

    const refreshed = await getProjectById(project.id);
    res.json({ project: refreshed, version, brief });
  } catch (err) {
    next(err);
  }
});

app.get('/api/projects/:id/brief', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const project = await getOwnedProjectOrRespond(String(req.params.id), req.user!.id, res);
    if (!project) return;
    const [latestVersion, versions, events, invitations] = await Promise.all([
      getLatestBriefVersion(project.id),
      listBriefVersions(project.id),
      listChangeEvents(project.id),
      listInvitationsByProject(project.id),
    ]);
    res.json({
      project,
      brief: latestVersion?.content_json ?? null,
      latest_version: latestVersion,
      versions,
      events,
      invitations,
    });
  } catch (err) {
    next(err);
  }
});

app.patch('/api/projects/:id/brief', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const project = await getOwnedProjectOrRespond(String(req.params.id), req.user!.id, res);
    if (!project) return;
    const parsed = PatchBriefRequestSchema.parse(req.body);
    const latest = await getLatestBriefVersion(project.id);
    if (!latest) {
      res.status(400).json({ error: 'Analyze the project first before editing the brief.' });
      return;
    }

    const updatedBrief = {
      ...latest.content_json,
      ...(parsed.overview !== undefined ? { overview: parsed.overview } : {}),
      ...(parsed.requirements !== undefined ? { requirements: parsed.requirements } : {}),
      ...(parsed.questions !== undefined ? { questions: parsed.questions } : {}),
      ...(parsed.blueprint_pages !== undefined ? { blueprint_pages: parsed.blueprint_pages } : {}),
      ...(parsed.contradictions !== undefined ? { contradictions: parsed.contradictions } : {}),
      ...(parsed.deliverables !== undefined ? { deliverables: parsed.deliverables } : {}),
    };

    const version = await saveBriefVersion({
      project_id: project.id,
      content_json: updatedBrief,
      summary: parsed.status === 'approved' ? 'Baseline approved by freelancer.' : 'Manual edit by freelancer.',
      created_by: req.user!.name,
    });

    if (parsed.title || parsed.status) {
      await updateProject(project.id, {
        ...(parsed.title ? { title: parsed.title } : {}),
        ...(parsed.status ? { status: parsed.status } : {}),
      });
    }

    await addChangeEvent({
      project_id: project.id,
      actor: req.user!.name,
      change_type: parsed.status === 'approved' ? 'baseline_approved' : 'freelancer_edit',
      summary: parsed.status === 'approved' ? 'Freelancer marked this brief as the approved baseline.' : 'Freelancer updated brief specification.',
    });

    const refreshed = await getProjectById(project.id);
    res.json({ project: refreshed, version, brief: updatedBrief });
  } catch (err) {
    next(err);
  }
});

// Download PDF summary of the current brief
app.get('/api/projects/:id/pdf', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const project = await getOwnedProjectOrRespond(String(req.params.id), req.user!.id, res);
    if (!project) return;
    const latest = await getLatestBriefVersion(project.id);
    if (!latest) {
      res.status(400).json({ error: 'No brief version available yet.' });
      return;
    }

    const pdfBuffer = await generateBriefPdfBuffer({
      title: project.title,
      originalRequest: project.original_request,
      versionNumber: latest.version_number,
      brief: latest.content_json,
    });

    const safeFile = project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'briefready';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFile}-v${latest.version_number}.pdf"`);
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});

// Send Client Invitation (Resend Branded Summary Email + PDF attached + simple portal link)
app.post('/api/projects/:id/invitations', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const project = await getOwnedProjectOrRespond(String(req.params.id), req.user!.id, res);
    if (!project) return;
    const latest = await getLatestBriefVersion(project.id);
    if (!latest) {
      res.status(400).json({ error: 'Analyze the project first before inviting the client.' });
      return;
    }

    const parsed = CreateInvitationRequestSchema.parse(req.body);
    const selectedIds =
      parsed.selected_question_ids && parsed.selected_question_ids.length > 0
        ? parsed.selected_question_ids
        : latest.content_json.questions.filter((q) => q.selected_for_client).map((q) => q.id);

    const pdfBuffer = await generateBriefPdfBuffer({
      title: project.title,
      originalRequest: project.original_request,
      versionNumber: latest.version_number,
      brief: latest.content_json,
    });

    const inv = await createInvitation({
      project_id: project.id,
      recipient_name: parsed.recipient_name,
      recipient_email: parsed.recipient_email,
      message: parsed.message,
      channel: 'email',
      selected_question_ids: selectedIds,
      email_sent_id: null,
      email_delivery_mode: 'preview_only',
      status: 'sent',
    });

    const reqOrigin = req.headers.origin?.toString().trim();
    const fwdHost = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim();
    const fwdProto = (req.headers['x-forwarded-proto'] || 'https').toString().split(',')[0].trim();
    const resolvedBaseUrl = (
      process.env.APP_BASE_URL?.trim() ||
      reqOrigin ||
      (fwdHost && !fwdHost.startsWith('localhost') && !fwdHost.startsWith('127.0.0.1') ? `${fwdProto}://${fwdHost}` : '') ||
      (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '') ||
      (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '') ||
      APP_BASE_URL
    ).replace(/\/$/, '');

    const reviewUrl = `${resolvedBaseUrl}/?review=${encodeURIComponent(inv.review_code)}`;

    // Resend email sending is paused for now (freelancer sends via Gmail/mailto + downloaded PDF).
    // Kept cleanly in server/src/email.ts so it can be re-enabled later.
    const emailResult: { id: string | null; mode: 'resend' | 'preview_only' } = {
      id: null,
      mode: 'preview_only',
    };

    await updateProject(project.id, { status: 'awaiting_client' });
    await addChangeEvent({
      project_id: project.id,
      actor: req.user!.name,
      change_type: 'invitation_created',
      summary:
        emailResult.mode === 'resend'
          ? `Sent branded summary email + PDF to ${parsed.recipient_email}.`
          : `Created review link for ${parsed.recipient_name} (${parsed.recipient_email}).`,
    });

    res.status(201).json({
      invitation: inv,
      review_url: reviewUrl,
      email_delivery_mode: emailResult.mode,
    });
  } catch (err) {
    next(err);
  }
});

// In-person / Manual Client Answers entered directly by the freelancer
app.post('/api/projects/:id/manual-answers', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const project = await getOwnedProjectOrRespond(String(req.params.id), req.user!.id, res);
    if (!project) return;
    const latest = await getLatestBriefVersion(project.id);
    if (!latest) {
      res.status(400).json({ error: 'Analyze the project first before recording client answers.' });
      return;
    }

    const parsed = ManualClientAnswerRequestSchema.parse(req.body);
    const { updated, diffs } = applyClientFeedbackToBrief({
      current: latest.content_json,
      answers: parsed.answers,
      requirement_feedback: parsed.requirement_feedback,
      contradiction_notes: parsed.contradiction_notes,
      additional_requests: parsed.additional_requests,
      source: 'freelancer_manual',
    });

    const version = await saveBriefVersion({
      project_id: project.id,
      content_json: updated,
      summary: `Client answers recorded in person / manually by ${req.user!.name}.`,
      created_by: req.user!.name,
    });
    await updateProject(project.id, { status: 'reviewed' });
    await addChangeEvent({
      project_id: project.id,
      actor: req.user!.name,
      change_type: 'manual_client_update',
      summary: `${diffs.length} update(s) recorded manually${parsed.source_note ? ` (${parsed.source_note})` : ''}.`,
      details_json: diffs,
    });

    const refreshed = await getProjectById(project.id);
    res.json({ project: refreshed, version, brief: updated, diffs });
  } catch (err) {
    next(err);
  }
});

app.get('/api/projects/:id/versions', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const project = await getOwnedProjectOrRespond(String(req.params.id), req.user!.id, res);
    if (!project) return;
    const versions = await listBriefVersions(project.id);
    const events = await listChangeEvents(project.id);
    res.json({ versions, events });
  } catch (err) {
    next(err);
  }
});

// --- Public Client Review Portal (Rate-limited + replay/double-submit protected) ---
app.get('/api/review/:code', publicPortalLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const code = String(req.params.code).trim();
    if (!code || code.length < 6 || code.length > 64) {
      res.status(400).json({ error: 'Invalid review link.' });
      return;
    }

    const inv = await getInvitationByCode(code);
    if (!inv) {
      res.status(404).json({ error: 'Review link not found.' });
      return;
    }
    const project = await getProjectById(inv.project_id);
    const latest = await getLatestBriefVersion(inv.project_id);
    if (!project || !latest) {
      res.status(404).json({ error: 'Associated project brief was not found.' });
      return;
    }

    await markInvitationOpened(code);

    const visibleQuestions =
      inv.selected_question_ids.length > 0
        ? latest.content_json.questions.filter((q) => inv.selected_question_ids.includes(q.id))
        : latest.content_json.questions;

    res.json({
      invitation: {
        recipient_name: inv.recipient_name,
        message: inv.message,
        status: inv.status,
      },
      project: {
        title: project.title,
        project_type: latest.content_json.project_type,
        overview: latest.content_json.overview,
        original_request: project.original_request,
      },
      requirements: latest.content_json.requirements,
      questions: visibleQuestions,
      contradictions: latest.content_json.contradictions,
      already_submitted: inv.status === 'submitted',
    });
  } catch (err) {
    next(err);
  }
});

app.post('/api/review/:code/submit', publicPortalLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const code = String(req.params.code).trim();
    const inv = await getInvitationByCode(code);
    if (!inv) {
      res.status(404).json({ error: 'Review link not found.' });
      return;
    }
    if (inv.status === 'submitted') {
      res.status(409).json({ error: 'This review has already been submitted. Duplicate submission blocked.' });
      return;
    }

    const parsed = SubmitClientReviewRequestSchema.parse(req.body);
    const accepted = await markInvitationSubmitted(inv, parsed.idempotency_key);
    if (!accepted) {
      res.status(409).json({ error: 'Duplicate submission detected and blocked.' });
      return;
    }

    const project = await getProjectById(inv.project_id);
    const latest = await getLatestBriefVersion(inv.project_id);
    if (!project || !latest) {
      res.status(404).json({ error: 'Project brief not found.' });
      return;
    }

    const { updated, diffs } = applyClientFeedbackToBrief({
      current: latest.content_json,
      answers: parsed.answers,
      requirement_feedback: parsed.requirement_feedback,
      contradiction_notes: parsed.contradiction_notes,
      additional_requests: parsed.additional_requests,
      source: 'client_portal',
    });

    const version = await saveBriefVersion({
      project_id: project.id,
      content_json: updated,
      summary: `Client (${inv.recipient_name}) submitted review responses via portal.`,
      created_by: `Client: ${inv.recipient_name}`,
    });
    await updateProject(project.id, { status: 'reviewed' });
    await addChangeEvent({
      project_id: project.id,
      actor: `Client (${inv.recipient_name})`,
      change_type: 'client_portal_submitted',
      summary: `${diffs.length} change(s) received from client portal — awaiting freelancer approval.`,
      details_json: diffs,
    });

    res.status(200).json({
      ok: true,
      message: 'Thank you! Your responses have been recorded and sent to the freelancer.',
      version_number: version.version_number,
      changes_recorded: diffs.length,
    });
  } catch (err) {
    next(err);
  }
});

// Centralized Error Handler (clean messages, never leak stack traces)
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof ZodError) {
    res.status(422).json({
      error: 'Validation failed: invalid or unexpected fields submitted.',
      issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
    return;
  }
  if (err instanceof AiConfigurationError || err instanceof DatabaseConfigurationError) {
    res.status(503).json({ error: err.message });
    return;
  }
  if (err instanceof AiUpstreamError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }
  if (err instanceof Error && err.message.includes('CORS')) {
    res.status(403).json({ error: err.message });
    return;
  }
  console.error('[SERVER_ERROR]', err);
  res.status(500).json({ error: 'Internal server error. Please try again.' });
});

// Export app for Vercel serverless functions; listen when run directly
export default app;
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`BriefReady API running on http://localhost:${PORT}`);
    console.log(`  Database: ${isSupabaseActive() ? 'Supabase (PostgreSQL + RLS)' : 'In-memory dev store'}`);
    console.log(`  Gemini AI: ${process.env.GEMINI_API_KEY?.trim() ? 'Configured' : 'Local fallback mode'}`);
    console.log(`  Resend Email: ${process.env.RESEND_API_KEY?.trim() ? 'Configured' : 'Preview-link mode'}`);
  });
}
