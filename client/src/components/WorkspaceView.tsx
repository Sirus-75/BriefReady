import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  FileSearch,
  GitCompare,
  Layers,
  Loader2,
  LogOut,
  Mail,
  MessageSquarePlus,
  Pencil,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import type {
  AuthUser,
  BriefBundle,
  ProjectRecord,
  RequirementCategory,
  RequirementImportance,
  RequirementItem,
  RequirementStatus,
} from '../lib/types';
import { InfiniteLoopFooter } from './InfiniteLoopFooter';
import { SeasonalBackdrop } from './SeasonalBackdrop';
import { FrogMascot, type FrogMascotState } from './ui/ai-agent-mascot';
import { GlassRevealInfiniteLoop } from './ui/liquid-glass-logo-reveal';
import { ShinyButton } from './ui/shiny-button';

interface WorkspaceViewProps {
  user: AuthUser;
  projects: ProjectRecord[];
  activeBundle: BriefBundle | null;
  onRefreshProjects: () => Promise<void>;
  onSelectProject: (projectId: string) => Promise<void>;
  onBundleChange: (bundle: BriefBundle) => void;
  onReturnToLanding: () => void;
  onLogout: () => void;
}

type TabKey = 'requirements' | 'blueprint' | 'questions' | 'share' | 'history';

const STATUS_BADGE: Record<RequirementStatus, string> = {
  Confirmed: 'bg-[#1f422c] text-[#a7f0cb] border-[#4dba8f]/50',
  Unclear: 'bg-[#5c3d14] text-[#f9ebd2] border-[#cb922a]/60',
  Missing: 'bg-[#5a221c] text-[#f7dedb] border-[#d66a5c]/60',
};

export const WorkspaceView: React.FC<WorkspaceViewProps> = ({
  user,
  projects,
  activeBundle,
  onRefreshProjects,
  onSelectProject,
  onBundleChange,
  onReturnToLanding,
  onLogout,
}) => {
  const [tab, setTab] = useState<TabKey>('requirements');
  const [showIntake, setShowIntake] = useState(projects.length === 0);
  const [title, setTitle] = useState('');
  const [rawRequest, setRawRequest] = useState('');
  const [contextNotes, setContextNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [showGlassPreview, setShowGlassPreview] = useState(false);
  const [showStamp, setShowStamp] = useState(false);
  const [mascotState, setMascotState] = useState<FrogMascotState>('idle');

  // 15-second cooldown between AI analyses to respect Gemini Free-tier RPM limits
  const ANALYZE_COOLDOWN_SEC = 15;
  const [cooldownLeft, setCooldownLeft] = useState(() => {
    try {
      const last = Number(sessionStorage.getItem('briefready_last_analyze_at') || '0');
      const rem = Math.ceil((last + 15000 - Date.now()) / 1000);
      return rem > 0 ? rem : 0;
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    if (cooldownLeft <= 0) return;
    const id = window.setInterval(() => {
      setCooldownLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [cooldownLeft > 0]);

  const startAnalyzeCooldown = () => {
    try {
      sessionStorage.setItem('briefready_last_analyze_at', String(Date.now()));
    } catch {
      // ignore storage error
    }
    setCooldownLeft(ANALYZE_COOLDOWN_SEC);
  };

  // Share via Resend email state
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [inviteMessage, setInviteMessage] = useState('');
  const [generatedLink, setGeneratedLink] = useState<string | null>(null);

  // In-person / Manual answer state
  const [manualAnswers, setManualAnswers] = useState<Record<string, string>>({});
  const [manualNote, setManualNote] = useState('Phone call / in-person meeting');
  const [manualExtra, setManualExtra] = useState('');

  // Inline requirement editor state
  const [editingReqId, setEditingReqId] = useState<string | null>(null);
  const [showAddReq, setShowAddReq] = useState(false);
  const [reqDraft, setReqDraft] = useState<{
    title: string;
    description: string;
    category: RequirementCategory;
    status: RequirementStatus;
    importance: RequirementImportance;
  }>({
    title: '',
    description: '',
    category: 'feature',
    status: 'Confirmed',
    importance: 'required',
  });

  const brief = activeBundle?.brief ?? null;
  const project = activeBundle?.project ?? null;
  const activeProjectIdRef = useRef<string | null>(project?.id ?? null);
  useEffect(() => {
    activeProjectIdRef.current = project?.id ?? null;
  }, [project?.id]);

  const counts = useMemo(() => {
    const reqs = brief?.requirements ?? [];
    return {
      confirmed: reqs.filter((r) => r.status === 'Confirmed').length,
      unclear: reqs.filter((r) => r.status === 'Unclear').length,
      missing: reqs.filter((r) => r.status === 'Missing').length,
      conflicts: (brief?.contradictions ?? []).filter((c) => !c.resolved).length,
    };
  }, [brief]);

  const showNotice = (type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 5000);
  };

  const handleDeleteProject = async (target: ProjectRecord, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm(`Delete "${target.title}"? This removes it permanently.`)) return;
    setBusy(true);
    try {
      await api.deleteProject(target.id);
      await onRefreshProjects();
      if (project?.id === target.id) {
        setShowIntake(true);
        setTitle('');
        setRawRequest('');
        setContextNotes('');
      }
      showNotice('ok', `Deleted "${target.title}".`);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Failed to delete project.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRequirementEdit = async (reqId: string) => {
    if (!project || !brief || !reqDraft.title.trim()) return;
    const targetProjectId = project.id;
    setBusy(true);
    try {
      const nextReqs = brief.requirements.map((r) =>
        r.id === reqId
          ? {
              ...r,
              title: reqDraft.title.trim(),
              description: reqDraft.description.trim() || r.description,
              category: reqDraft.category,
              status: reqDraft.status,
              importance: reqDraft.importance,
              source_type: 'freelancer_edit' as const,
            }
          : r
      );
      await api.patchBrief(targetProjectId, { requirements: nextReqs });
      const refreshed = await api.getBrief(targetProjectId);
      if (activeProjectIdRef.current === targetProjectId) {
        onBundleChange(refreshed);
        setEditingReqId(null);
      }
      showNotice('ok', 'Requirement updated.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Failed to update requirement.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddRequirement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !brief || !reqDraft.title.trim()) return;
    const targetProjectId = project.id;
    setBusy(true);
    try {
      const newReq: RequirementItem = {
        id: `req-m-${Date.now().toString(36)}`,
        title: reqDraft.title.trim(),
        description: reqDraft.description.trim() || 'Added manually by freelancer.',
        category: reqDraft.category,
        status: reqDraft.status,
        importance: reqDraft.importance,
        source_quote: null,
        source_type: 'freelancer_edit',
        page_or_module: 'Global',
        confidence: 1,
        unresolved_question: null,
      };
      await api.patchBrief(targetProjectId, { requirements: [newReq, ...brief.requirements] });
      const refreshed = await api.getBrief(targetProjectId);
      if (activeProjectIdRef.current === targetProjectId) {
        onBundleChange(refreshed);
        setShowAddReq(false);
        setReqDraft({ title: '', description: '', category: 'feature', status: 'Confirmed', importance: 'required' });
      }
      showNotice('ok', 'Requirement added to brief.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Failed to add requirement.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteRequirement = async (reqId: string) => {
    if (!project || !brief || busy) return;
    const targetProjectId = project.id;
    setBusy(true);
    try {
      const nextReqs = brief.requirements.filter((r) => r.id !== reqId);
      await api.patchBrief(targetProjectId, { requirements: nextReqs });
      const refreshed = await api.getBrief(targetProjectId);
      if (activeProjectIdRef.current === targetProjectId) {
        onBundleChange(refreshed);
      }
      showNotice('ok', 'Requirement removed.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Failed to delete requirement.');
    } finally {
      setBusy(false);
    }
  };

  const handleScopeAdditionDecision = async (reqId: string, action: 'accept' | 'dismiss') => {
    if (!project || !brief || busy) return;
    const targetProjectId = project.id;
    setBusy(true);
    try {
      const nextReqs =
        action === 'accept'
          ? brief.requirements.map((r) =>
              r.id === reqId
                ? { ...r, status: 'Confirmed' as const, importance: 'required' as const, unresolved_question: null }
                : r
            )
          : brief.requirements.filter((r) => r.id !== reqId);
      await api.patchBrief(targetProjectId, { requirements: nextReqs });
      const refreshed = await api.getBrief(targetProjectId);
      if (activeProjectIdRef.current === targetProjectId) {
        onBundleChange(refreshed);
      }
      showNotice(
        'ok',
        action === 'accept' ? 'Scope addition accepted into Confirmed brief.' : 'Scope addition dismissed.'
      );
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Failed to update scope addition.');
    } finally {
      setBusy(false);
    }
  };

  const handleAnalyzeExistingDraft = async (existingProject: ProjectRecord) => {
    if (cooldownLeft > 0) {
      showNotice('err', `Please wait ${cooldownLeft}s before analyzing again (protects API rate limit).`);
      return;
    }
    setBusy(true);
    setMascotState('thinking');
    startAnalyzeCooldown();
    try {
      await api.analyzeProject(existingProject.id);
      await onRefreshProjects();
      await onSelectProject(existingProject.id);
      setShowIntake(false);
      setTab('requirements');
      setMascotState('done');
      setShowStamp(true);
      window.setTimeout(() => setShowStamp(false), 2600);
      showNotice('ok', 'Draft analyzed with evidence quotes!');
    } catch (err) {
      setMascotState('limit');
      showNotice('err', err instanceof Error ? err.message : 'Failed to analyze draft.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateAndAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || rawRequest.trim().length < 15) {
      showNotice('err', 'Please add a project title and at least 15 characters of the client request.');
      return;
    }
    if (cooldownLeft > 0) {
      showNotice('err', `Please wait ${cooldownLeft}s before analyzing again (protects API rate limit).`);
      return;
    }
    setBusy(true);
    setMascotState('thinking');
    startAnalyzeCooldown();
    try {
      const { project: created } = await api.createProject({
        title: title.trim(),
        original_request: rawRequest.trim(),
        ...(contextNotes.trim() ? { context_notes: contextNotes.trim() } : {}),
      });
      await api.analyzeProject(created.id);
      await onRefreshProjects();
      await onSelectProject(created.id);
      setShowIntake(false);
      setTitle('');
      setRawRequest('');
      setContextNotes('');
      setTab('requirements');
      setMascotState('done');
      setShowStamp(true);
      window.setTimeout(() => setShowStamp(false), 2600);
      showNotice('ok', 'Brief analyzed with evidence quotes! Review and select questions for your client.');
    } catch (err) {
      setMascotState('limit');
      showNotice('err', err instanceof Error ? err.message : 'Failed to analyze brief.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyMarkdown = async () => {
    if (!project || !brief) return;
    const lines = [
      `# ${project.title} (${brief.project_type})`,
      `Version: v${project.current_version} | Status: ${project.status}`,
      '',
      '## Original Client Request (Unchanged)',
      project.original_request,
      '',
      '## Overview',
      brief.overview,
      '',
      '## Requirements',
      ...brief.requirements.map(
        (r) => `- [${r.status}] **${r.title}**: ${r.description}${r.source_quote ? ` (Evidence: "${r.source_quote}")` : ''}`
      ),
      '',
      '## Questions for Client',
      ...brief.questions.map((q, i) => `${i + 1}. [${q.priority.toUpperCase()}] ${q.text}${q.answer_text ? ` → **Answer:** ${q.answer_text}` : ''}`),
      '',
      '## Deliverables Checklist',
      ...brief.deliverables.map((d) => `- [${d.done ? 'x' : ' '}] ${d.label} (${d.status})`),
    ];
    await navigator.clipboard.writeText(lines.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    showNotice('ok', 'Structured brief copied to clipboard as Markdown.');
  };

  const handleDownloadPdf = async () => {
    if (!project) return;
    try {
      const safe = project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'briefready';
      await api.downloadPdf(project.id, `${safe}-v${project.current_version}.pdf`);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'PDF download failed.');
    }
  };

  const handleToggleDeliverable = async (id: string) => {
    if (!project || !brief) return;
    const nextDeliverables = brief.deliverables.map((d) => (d.id === id ? { ...d, done: !d.done } : d));
    const res = await api.patchBrief(project.id, { deliverables: nextDeliverables });
    const refreshed = await api.getBrief(project.id);
    onBundleChange(refreshed);
    if (res) showNotice('ok', 'Deliverable checklist updated.');
  };

  const handleToggleQuestionSelected = async (id: string) => {
    if (!project || !brief) return;
    const nextQuestions = brief.questions.map((q) =>
      q.id === id ? { ...q, selected_for_client: !q.selected_for_client } : q
    );
    await api.patchBrief(project.id, { questions: nextQuestions });
    const refreshed = await api.getBrief(project.id);
    onBundleChange(refreshed);
  };

  const handleApproveBaseline = async () => {
    if (!project) return;
    setBusy(true);
    try {
      await api.patchBrief(project.id, { status: 'approved' });
      const refreshed = await api.getBrief(project.id);
      onBundleChange(refreshed);
      await onRefreshProjects();
      showNotice('ok', 'Brief locked as Approved Baseline (version saved to audit trail).');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Approval failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleOpenInClientEmail = async (mode: 'gmail' | 'mailto') => {
    if (!project || !brief || !clientEmail.trim()) {
      showNotice('err', 'Please enter the client email address first.');
      return;
    }
    setBusy(true);
    try {
      const res = await api.createInvitation(project.id, {
        recipient_name: clientName.trim() || 'Client',
        recipient_email: clientEmail.trim(),
        ...(inviteMessage.trim() ? { message: inviteMessage.trim() } : {}),
        selected_question_ids: brief.questions.filter((q) => q.selected_for_client).map((q) => q.id),
        send_email: false,
      });
      setGeneratedLink(res.review_url);

      const openQs = brief.questions.filter((q) => q.selected_for_client && q.answer_status === 'open').length;
      const subject = `Please review your project brief: ${project.title}`;
      const body = [
        `Hi ${clientName.trim() || 'there'},`,
        '',
        inviteMessage.trim() ||
          `I’ve prepared a structured summary of your "${project.title}" project request using BriefReady.`,
        '',
        `• ${counts.confirmed} Confirmed requirements`,
        `• ${counts.unclear} Unclear items to clarify`,
        `• ${counts.missing} Missing decisions`,
        `• ${openQs} quick question(s) for you`,
        '',
        `Review & submit your answers directly here:`,
        res.review_url,
        '',
        `I’ve also downloaded the PDF specification summary to attach to this email.`,
        '',
        `Thanks,`,
        user.name,
      ].join('\n');

      // Download the polished PDF automatically so the freelancer can drag/attach it in 1 second
      const safe = project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'briefready';
      await api.downloadPdf(project.id, `${safe}-v${project.current_version}.pdf`);

      const targetUrl =
        mode === 'gmail'
          ? `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(clientEmail.trim())}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
          : `mailto:${encodeURIComponent(clientEmail.trim())}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

      window.open(targetUrl, mode === 'gmail' ? '_blank' : '_self', 'noopener,noreferrer');

      const refreshed = await api.getBrief(project.id);
      onBundleChange(refreshed);
      await onRefreshProjects();
      showNotice(
        'ok',
        mode === 'gmail'
          ? 'Opened Gmail Compose with your link & downloaded the PDF to attach!'
          : 'Opened your Email app with your link & downloaded the PDF to attach!'
      );
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Unable to prepare email draft.');
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshBrief = async () => {
    if (!project) return;
    setBusy(true);
    try {
      const refreshed = await api.getBrief(project.id);
      onBundleChange(refreshed);
      await onRefreshProjects();
      showNotice('ok', 'Synced latest client responses from database.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Unable to refresh brief.');
    } finally {
      setBusy(false);
    }
  };

  const handleRecordManualAnswers = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!project) return;
    const answersList = Object.entries(manualAnswers)
      .filter(([, v]) => v.trim())
      .map(([question_id, answer]) => ({ question_id, answer: answer.trim() }));
    if (answersList.length === 0 && !manualExtra.trim()) {
      showNotice('err', 'Enter at least one answer or additional scope note.');
      return;
    }
    setBusy(true);
    try {
      await api.submitManualAnswers(project.id, {
        answers: answersList,
        requirement_feedback: [],
        contradiction_notes: [],
        ...(manualExtra.trim() ? { additional_requests: manualExtra.trim() } : {}),
        source_note: manualNote.trim() || 'In-person / manual entry',
      });
      setManualAnswers({});
      setManualExtra('');
      const refreshed = await api.getBrief(project.id);
      onBundleChange(refreshed);
      await onRefreshProjects();
      setTab('history');
      showNotice('ok', 'Manual client answers saved & Scope Radar updated!');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Failed to save manual answers.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#0b0f17] text-[#f3e7d0]">
      {/* Seasonal Tree with Falling Leaves Backdrop (automatic real-time & season) */}
      <SeasonalBackdrop />

      {/* Animated BRIEF UNDERSTOOD Completion Stamp */}
      <AnimatePresence>
        {showStamp && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowStamp(false)}
            className="fixed inset-0 z-[100] flex cursor-pointer items-center justify-center bg-black/25 backdrop-blur-[2px]"
          >
            <motion.div
              initial={{ scale: 2.3, rotate: -22, opacity: 0 }}
              animate={{ scale: [2.3, 0.94, 1.02, 1], rotate: [-22, -10, -12, -11], opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col items-center rounded-[14px] border-[5px] border-[#1f5132] bg-[#f3e7d0]/95 px-10 py-6 text-center shadow-[0_24px_60px_rgba(0,0,0,0.45)]"
            >
              <div className="rounded-[8px] border-2 border-[#1f5132]/70 px-6 py-3">
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.35em] text-[#804e30]">
                  Evidence Verified
                </div>
                <div
                  className="mt-1 text-3xl font-extrabold tracking-[0.06em] text-[#1f5132] sm:text-4xl"
                  style={{ fontFamily: "'Shippori Mincho', serif" }}
                >
                  BRIEF UNDERSTOOD
                </div>
              </div>
              <span className="mt-2 font-mono text-[10px] uppercase tracking-widest text-[#5e4e41]">
                Click anywhere to continue
              </span>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Warm Wabi-Sabi Header (matches ProofOfBug) */}
      <header className="sticky top-0 z-30 flex min-h-14 flex-wrap items-center justify-between gap-2 border-b border-[#804e30]/70 bg-[#a99478]/92 px-4 py-2 text-[#271c14] backdrop-blur-sm sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowGlassPreview((v) => !v)}
            className="flex h-8 w-8 items-center justify-center rounded border border-[#804e30] bg-[#362b24] text-[#cb922a] transition hover:scale-105"
            title="Toggle Liquid Glass Reveal"
          >
            <FileSearch className="h-4 w-4" />
          </button>
          <span className="font-display text-lg font-extrabold tracking-tight">BriefReady</span>
          <span className="wabi-pill hidden items-center gap-1 border border-[#804e30]/60 bg-[#d6cbb6] px-2 py-0.5 font-mono text-[10px] font-bold uppercase md:inline-flex">
            <ShieldCheck className="h-3 w-3 text-[#1f5132]" />
            Guest: {user.name}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ShinyButton
            onClick={onReturnToLanding}
            fillColor="#140f0b"
            labelColor="#f3e7d0"
            accentColor="#38bdf8"
            accentSoftColor="#34d399"
            cornerRadius={8}
            className="px-3 py-1.5 text-xs font-bold"
            label="Return"
            title="Return to landing page (keeps your saved session)"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-[#38bdf8]" />
            <span>Return</span>
          </ShinyButton>
          <ShinyButton
            onClick={() => {
              setTitle('');
              setRawRequest('');
              setContextNotes('');
              setEditingReqId(null);
              setShowAddReq(false);
              setShowIntake(true);
            }}
            fillColor="#362b24"
            labelColor="#f3e7d0"
            accentColor="#cb922a"
            accentSoftColor="#a78bfa"
            cornerRadius={8}
            className="px-3 py-1.5 text-xs font-bold"
            label="New Brief"
          >
            <Plus className="h-3.5 w-3.5 text-[#e9c982]" />
            <span>New Brief</span>
          </ShinyButton>
          <ShinyButton
            onClick={onLogout}
            fillColor="#d6cbb6"
            labelColor="#271c14"
            accentColor="#f472b6"
            accentSoftColor="#38bdf8"
            cornerRadius={8}
            className="px-3 py-1.5 text-xs font-bold"
            label="Exit"
            title="Sign out"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Exit</span>
          </ShinyButton>
        </div>
      </header>

      {/* Notice toast (solid crisp contrast at Day & Night) */}
      {notice && (
        <div className="relative z-40 mx-auto max-w-[1360px] px-4 pt-3 sm:px-6">
          <div
            className={`wabi-pill border-2 px-4 py-2.5 text-sm font-semibold shadow-lg ${
              notice.type === 'ok'
                ? 'border-[#4dba8f] bg-[#1b402a] text-[#e9fff4]'
                : 'border-[#f29b91] bg-[#7f231c] text-white'
            }`}
          >
            {notice.text}
          </div>
        </div>
      )}

      <div className="relative z-10 mx-auto grid max-w-[1360px] grid-cols-1 gap-5 px-3.5 py-4 sm:gap-6 sm:px-6 sm:py-6 lg:grid-cols-12">
        {/* Optional Liquid Glass Logo Reveal Card */}
        {showGlassPreview && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6 backdrop-blur-sm" onClick={() => setShowGlassPreview(false)}>
            <div className="wabi-card overflow-hidden border-2 border-[#cb922a]/70 bg-[#05070b] shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <GlassRevealInfiniteLoop look="dark" background="#05070b" className="h-[340px] w-[340px] sm:h-[420px] sm:w-[420px]" />
              <div className="flex items-center justify-between border-t border-[#804e30]/50 px-4 py-2 font-mono text-xs text-[#d6cbb6]">
                <span>Infinite Loop ∞ · click mark to replay</span>
                <button type="button" onClick={() => setShowGlassPreview(false)} className="text-[#cb922a] hover:underline">
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Sidebar: Projects List + Live 3D Frogurt Companion */}
        <aside className="space-y-4 lg:col-span-3">
          <div className="wabi-card flex flex-col items-center border border-[#804e30]/55 bg-[#151a24]/58 p-3 backdrop-blur-md">
            <FrogMascot
              state={busy ? 'thinking' : rawRequest.trim().length > 0 ? 'working' : mascotState}
              size={158}
              name="Frogurt"
              followPointer
              statusLabels={{
                idle: 'Ready to brief',
                thinking: 'Analyzing…',
                working: 'Reading draft…',
                done: 'Brief ready!',
                limit: 'Needs attention',
              }}
            />
          </div>

          <div className="wabi-pill inline-block border border-[#804e30]/40 bg-[#d6cbb6]/80 px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#271c14] backdrop-blur-sm">
            Your Projects ({projects.length})
          </div>
          {projects.length === 0 ? (
            <div className="wabi-card border border-[#804e30]/45 bg-[#151a24]/65 p-4 text-xs text-[#f3e7d0]/85 backdrop-blur-md">
              No projects yet. Paste a vague client request to generate your first evidence-backed brief.
            </div>
          ) : (
            <div className="space-y-2">
              {projects.map((p) => {
                const active = p.id === project?.id && !showIntake;
                return (
                  <div
                    key={p.id}
                    className={`wabi-card group flex w-full items-center justify-between gap-2 border p-3 text-left transition ${
                      active
                        ? 'border-[#cb922a] bg-[#362b24] text-[#f3e7d0]'
                        : 'border-[#804e30]/45 bg-[#151a24] text-[#d6cbb6] hover:border-[#804e30]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setShowIntake(false);
                        setTitle(p.title);
                        setRawRequest(p.original_request);
                        setContextNotes(p.context_notes ?? '');
                        void onSelectProject(p.id);
                      }}
                      className="min-w-0 flex-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#cb922a] rounded"
                    >
                      <div className="truncate text-sm font-bold">{p.title}</div>
                      <div className="mt-1 flex items-center justify-between font-mono text-[10px] opacity-80">
                        <span className="uppercase">{p.status.replace('_', ' ')}</span>
                        <span>v{p.current_version}</span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => void handleDeleteProject(p, e)}
                      className="shrink-0 rounded p-1.5 text-[#a99478] opacity-70 transition hover:bg-[#7f231c] hover:text-white hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#cb922a]"
                      title="Delete project"
                      aria-label={`Delete ${p.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </aside>

        {/* Main Workspace Panel */}
        <main className="lg:col-span-9">
          {showIntake || !project || !brief ? (
            <form
              onSubmit={(e) => {
                if (!showIntake && project && !brief) {
                  e.preventDefault();
                  void handleAnalyzeExistingDraft(project);
                } else {
                  void handleCreateAndAnalyze(e);
                }
              }}
              className="wabi-card neo-clay border-2 border-[#6e4023]/80 bg-[#efe6d5]/88 p-6 text-[#140f0b] backdrop-blur-md"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#5c3518]">
                    {!showIntake && project && !brief
                      ? `Saved Draft (v0) · Ready to Analyze`
                      : 'Stage 01 · Intake & Analysis'}
                  </span>
                  <h2 className="font-display text-2xl font-extrabold text-[#140f0b]">
                    {!showIntake && project && !brief ? project.title : 'Paste a client request'}
                  </h2>
                </div>
                {!showIntake && project && !brief && (
                  <button
                    type="button"
                    onClick={() => {
                      setTitle('');
                      setRawRequest('');
                      setContextNotes('');
                      setShowIntake(true);
                    }}
                    className="wabi-pill border border-[#6e4023]/70 bg-[#faf5ea] px-3 py-1 font-mono text-[10px] font-bold text-[#140f0b] hover:bg-white"
                  >
                    + Start Blank
                  </button>
                )}
              </div>

              <div className="space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#1f160f]">
                    Project Title
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={160}
                    placeholder="e.g., Photography Portfolio Website"
                    className="neo-clay-inset wabi-pill w-full border border-[#6e4023]/60 bg-[#faf5ea]/92 px-3.5 py-2.5 text-sm font-medium text-[#140f0b] placeholder-[#5e4e41] backdrop-blur-sm focus:border-[#5c3518] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#1f160f]">
                    Original Client Request (Saved Unchanged)
                  </label>
                  <textarea
                    value={rawRequest}
                    onChange={(e) => setRawRequest(e.target.value)}
                    maxLength={15000}
                    rows={6}
                    placeholder="Paste the exact email, WhatsApp chat, or note the client sent..."
                    className="neo-clay-inset wabi-card w-full border border-[#6e4023]/60 bg-[#faf5ea]/92 px-3.5 py-2.5 text-sm font-medium leading-relaxed text-[#140f0b] placeholder-[#5e4e41] backdrop-blur-sm focus:border-[#5c3518] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#1f160f]">
                    Optional Freelancer Context
                  </label>
                  <input
                    type="text"
                    value={contextNotes}
                    onChange={(e) => setContextNotes(e.target.value)}
                    maxLength={5000}
                    placeholder="Optional background (e.g., budget expectations, industry)"
                    className="neo-clay-inset wabi-pill w-full border border-[#6e4023]/60 bg-[#faf5ea]/92 px-3.5 py-2 text-sm font-medium text-[#140f0b] placeholder-[#5e4e41] backdrop-blur-sm focus:border-[#5c3518] focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={busy || cooldownLeft > 0}
                    className="neo-ink-btn wabi-pill inline-flex items-center gap-2 border border-[#804e30] bg-[#362b24] px-6 py-3 text-sm font-bold text-[#f3e7d0] transition hover:bg-[#271c14] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {busy ? (
                      <Loader2 className="h-4 w-4 animate-spin text-[#cb922a]" />
                    ) : (
                      <Sparkles className="h-4 w-4 text-[#cb922a]" />
                    )}
                    {busy
                      ? 'Analyzing Request...'
                      : cooldownLeft > 0
                        ? `Wait ${cooldownLeft}s to Analyze Again`
                        : 'Analyze & Build Evidence-Backed Brief'}
                  </button>
                  {cooldownLeft > 0 && !busy && (
                    <span className="font-mono text-[11px] font-semibold text-[#6b4423]">
                      15s pacing protects API rate limits
                    </span>
                  )}
                </div>
              </div>
            </form>
          ) : (
            <div className="space-y-5">
              {/* Project Header Bar */}
              <div className="wabi-card border border-[#804e30]/70 bg-[#151a24] p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="mb-1 flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-[#cb922a]">
                      <span>{brief.project_type}</span>
                      <span>·</span>
                      <span>v{project.current_version}</span>
                      <span>·</span>
                      <span>{project.ai_mode === 'gemini' ? 'Gemini AI' : 'Local Evidence Engine'}</span>
                    </div>
                    <h1 className="font-display text-2xl font-extrabold text-[#f3e7d0] sm:text-3xl">
                      {project.title}
                    </h1>
                    <p className="mt-2 max-w-2xl text-sm text-[#d6cbb6]/85">{brief.overview}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyMarkdown}
                      className="wabi-pill inline-flex items-center gap-1.5 border border-[#804e30] bg-[#d6cbb6] px-3 py-1.5 text-xs font-bold text-[#271c14] hover:bg-[#e2d7c2]"
                    >
                      {copied ? <Check className="h-3.5 w-3.5 text-[#1f5132]" /> : <Copy className="h-3.5 w-3.5" />}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadPdf}
                      className="wabi-pill inline-flex items-center gap-1.5 border border-[#804e30] bg-[#d6cbb6] px-3 py-1.5 text-xs font-bold text-[#271c14] hover:bg-[#e2d7c2]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      PDF
                    </button>
                    <button
                      type="button"
                      onClick={handleApproveBaseline}
                      disabled={busy || project.status === 'approved'}
                      className="neo-ink-btn wabi-pill inline-flex items-center gap-1.5 border border-[#cb922a] bg-[#362b24] px-3.5 py-1.5 text-xs font-bold text-[#f3e7d0] disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#4dba8f]" />
                      {project.status === 'approved' ? 'Approved Baseline' : 'Approve Baseline'}
                    </button>
                  </div>
                </div>

                {/* Summary Stat Pills */}
                <div className="mt-4 flex flex-wrap gap-2 font-mono text-[11px] font-bold">
                  <span className="wabi-pill border border-[#4dba8f]/50 bg-[#1f422c] px-2.5 py-1 text-[#a7f0cb]">
                    {counts.confirmed} Confirmed
                  </span>
                  <span className="wabi-pill border border-[#cb922a]/50 bg-[#5c3d14] px-2.5 py-1 text-[#f9ebd2]">
                    {counts.unclear} Unclear
                  </span>
                  <span className="wabi-pill border border-[#d66a5c]/50 bg-[#5a221c] px-2.5 py-1 text-[#f7dedb]">
                    {counts.missing} Missing
                  </span>
                  {counts.conflicts > 0 && (
                    <span className="wabi-pill inline-flex items-center gap-1 border border-[#d66a5c] bg-[#7f231c] px-2.5 py-1 text-white">
                      <AlertTriangle className="h-3 w-3" />
                      {counts.conflicts} Conflict{counts.conflicts > 1 ? 's' : ''}
                    </span>
                  )}
                </div>
              </div>

              {/* Navigation Tabs (smooth horizontal swipe on mobile) */}
              <div className="no-scrollbar flex flex-nowrap gap-2 overflow-x-auto border-b border-[#804e30]/40 pb-2 sm:flex-wrap">
                {(
                  [
                    { id: 'requirements', label: '3-Tag Requirements', icon: FileSearch },
                    { id: 'blueprint', label: 'Visual Blueprint', icon: Layers },
                    { id: 'questions', label: 'Questions & Conflicts', icon: MessageSquarePlus },
                    { id: 'share', label: 'Send / Collect Answers', icon: Mail },
                    { id: 'history', label: 'Scope Radar & History', icon: GitCompare },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTab(t.id)}
                    className={`wabi-pill inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border px-3 py-1.5 text-xs font-bold transition ${
                      tab === t.id
                        ? 'border-[#cb922a] bg-[#362b24] text-[#f3e7d0]'
                        : 'border-[#804e30]/40 bg-[#151a24] text-[#d6cbb6]/80 hover:border-[#804e30]'
                    }`}
                  >
                    <t.icon className="h-3.5 w-3.5 text-[#cb922a]" />
                    {t.label}
                  </button>
                ))}
              </div>

              {/* TAB 1: Requirements */}
              {tab === 'requirements' && (
                <div className="space-y-4">
                  <div className="wabi-card border border-[#804e30]/50 bg-[#d6cbb6] p-4 text-[#271c14]">
                    <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#804e30]">
                        Original Client Request (Unchanged Source Truth)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingReqId(null);
                          setReqDraft({
                            title: '',
                            description: '',
                            category: 'feature',
                            status: 'Confirmed',
                            importance: 'required',
                          });
                          setShowAddReq((v) => !v);
                        }}
                        className="wabi-pill inline-flex items-center gap-1 border border-[#804e30] bg-[#362b24] px-2.5 py-1 font-mono text-[10px] font-bold text-[#f3e7d0]"
                      >
                        <Plus className="h-3 w-3 text-[#cb922a]" />
                        Add Requirement
                      </button>
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed">{project.original_request}</p>
                  </div>

                  {/* Add Requirement inline form */}
                  {showAddReq && (
                    <form
                      onSubmit={(e) => void handleAddRequirement(e)}
                      className="wabi-card space-y-2.5 border-2 border-[#cb922a]/70 bg-[#efe6d5] p-4 text-[#271c14]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#804e30]">
                          New Requirement
                        </span>
                        <button type="button" onClick={() => setShowAddReq(false)}>
                          <X className="h-4 w-4 text-[#5e4e41]" />
                        </button>
                      </div>
                      <input
                        type="text"
                        required
                        value={reqDraft.title}
                        onChange={(e) => setReqDraft((d) => ({ ...d, title: e.target.value }))}
                        placeholder="Requirement title"
                        className="w-full rounded border border-[#804e30]/50 bg-white px-3 py-1.5 text-sm focus:outline-none"
                      />
                      <textarea
                        rows={2}
                        value={reqDraft.description}
                        onChange={(e) => setReqDraft((d) => ({ ...d, description: e.target.value }))}
                        placeholder="Details or acceptance criteria..."
                        className="w-full rounded border border-[#804e30]/50 bg-white px-3 py-1.5 text-xs focus:outline-none"
                      />
                      <div className="flex flex-wrap gap-2">
                        <select
                          value={reqDraft.status}
                          onChange={(e) => setReqDraft((d) => ({ ...d, status: e.target.value as RequirementStatus }))}
                          className="rounded border border-[#804e30]/50 bg-white px-2.5 py-1 text-xs font-semibold"
                        >
                          <option value="Confirmed">Confirmed</option>
                          <option value="Unclear">Unclear</option>
                          <option value="Missing">Missing</option>
                        </select>
                        <select
                          value={reqDraft.importance}
                          onChange={(e) =>
                            setReqDraft((d) => ({ ...d, importance: e.target.value as RequirementImportance }))
                          }
                          className="rounded border border-[#804e30]/50 bg-white px-2.5 py-1 text-xs font-semibold"
                        >
                          <option value="required">Required</option>
                          <option value="optional">Optional</option>
                          <option value="not_applicable">N/A</option>
                        </select>
                        <select
                          value={reqDraft.category}
                          onChange={(e) =>
                            setReqDraft((d) => ({ ...d, category: e.target.value as RequirementCategory }))
                          }
                          className="rounded border border-[#804e30]/50 bg-white px-2.5 py-1 text-xs font-semibold"
                        >
                          {(['page', 'feature', 'design', 'content', 'constraint', 'timeline', 'role', 'integration'] as const).map(
                            (c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            )
                          )}
                        </select>
                        <button
                          type="submit"
                          disabled={busy}
                          className="ml-auto rounded bg-[#362b24] px-4 py-1 text-xs font-bold text-[#f3e7d0]"
                        >
                          Save
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {brief.requirements.map((r) => {
                      const isEditing = editingReqId === r.id;
                      return (
                        <div key={r.id} className="wabi-card border border-[#804e30]/50 bg-[#151a24] p-4">
                          {isEditing ? (
                            <div className="space-y-2 text-[#271c14]">
                              <input
                                type="text"
                                value={reqDraft.title}
                                onChange={(e) => setReqDraft((d) => ({ ...d, title: e.target.value }))}
                                className="w-full rounded border border-[#804e30]/60 bg-[#f3e7d0] px-2.5 py-1 text-sm font-bold focus:outline-none"
                              />
                              <textarea
                                rows={2}
                                value={reqDraft.description}
                                onChange={(e) => setReqDraft((d) => ({ ...d, description: e.target.value }))}
                                className="w-full rounded border border-[#804e30]/60 bg-[#f3e7d0] px-2.5 py-1 text-xs focus:outline-none"
                              />
                              <div className="flex flex-wrap gap-1.5">
                                <select
                                  value={reqDraft.status}
                                  onChange={(e) =>
                                    setReqDraft((d) => ({ ...d, status: e.target.value as RequirementStatus }))
                                  }
                                  className="rounded bg-[#f3e7d0] px-2 py-1 text-[11px] font-semibold"
                                >
                                  <option value="Confirmed">Confirmed</option>
                                  <option value="Unclear">Unclear</option>
                                  <option value="Missing">Missing</option>
                                </select>
                                <select
                                  value={reqDraft.importance}
                                  onChange={(e) =>
                                    setReqDraft((d) => ({ ...d, importance: e.target.value as RequirementImportance }))
                                  }
                                  className="rounded bg-[#f3e7d0] px-2 py-1 text-[11px] font-semibold"
                                >
                                  <option value="required">Required</option>
                                  <option value="optional">Optional</option>
                                  <option value="not_applicable">N/A</option>
                                </select>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleSaveRequirementEdit(r.id)}
                                  className="ml-auto rounded bg-[#1f5132] px-3 py-1 text-[11px] font-bold text-white"
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingReqId(null)}
                                  className="rounded bg-[#362b24] px-2.5 py-1 text-[11px] font-bold text-[#f3e7d0]"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-start justify-between gap-2">
                                <h3 className="font-bold text-[#f3e7d0]">{r.title}</h3>
                                <span
                                  className={`wabi-pill shrink-0 border px-2 py-0.5 font-mono text-[10px] font-bold ${STATUS_BADGE[r.status]}`}
                                >
                                  {r.status}
                                </span>
                              </div>
                              <p className="mt-1.5 text-xs leading-relaxed text-[#d6cbb6]/85">{r.description}</p>
                              {r.source_quote && (
                                <blockquote className="mt-2.5 border-l-2 border-[#cb922a] pl-2.5 font-mono text-[11px] italic text-[#cb922a]">
                                  “{r.source_quote}”
                                </blockquote>
                              )}
                              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[#a99478]">
                                <span>{r.category}</span>
                                <div className="flex items-center gap-1.5">
                                  {r.status !== 'Confirmed' && r.importance && (
                                    <span
                                      className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                                        r.importance === 'required'
                                          ? 'bg-[#804e30]/35 text-[#f9ebd2]'
                                          : r.importance === 'optional'
                                            ? 'bg-[#2c3442] text-[#c7d2e0]'
                                            : 'bg-[#242424] text-[#9e9e9e]'
                                      }`}
                                    >
                                      {r.importance === 'not_applicable' ? 'N/A' : r.importance}
                                    </span>
                                  )}
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => {
                                      setShowAddReq(false);
                                      setReqDraft({
                                        title: r.title,
                                        description: r.description,
                                        category: r.category,
                                        status: r.status,
                                        importance: r.importance ?? 'required',
                                      });
                                      setEditingReqId(r.id);
                                    }}
                                    className="rounded p-1 text-[#d6cbb6]/75 hover:bg-[#362b24] hover:text-[#cb922a] disabled:opacity-40"
                                    title="Edit requirement"
                                  >
                                    <Pencil className="h-3 w-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void handleDeleteRequirement(r.id)}
                                    className="rounded p-1 text-[#d6cbb6]/75 hover:bg-[#7f231c] hover:text-white disabled:opacity-40"
                                    title="Delete requirement"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </div>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 2: Visual Blueprint & Deliverables */}
              {tab === 'blueprint' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {brief.blueprint_pages.map((page) => (
                      <div key={page.name} className="wabi-card border border-[#804e30]/60 bg-[#d6cbb6] p-4 text-[#271c14]">
                        <div className="flex items-center justify-between gap-2 border-b border-[#804e30]/35 pb-2">
                          <h3 className="font-display text-lg font-extrabold">{page.name}</h3>
                          <span className="wabi-pill bg-[#362b24] px-2 py-0.5 font-mono text-[10px] font-bold text-[#f3e7d0]">
                            {page.status}
                          </span>
                        </div>
                        <p className="mt-2 text-xs text-[#4b3d33]">{page.purpose}</p>
                        <div className="mt-3">
                          <div className="font-mono text-[10px] font-bold uppercase text-[#804e30]">Sections</div>
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {page.sections.map((s) => (
                              <span key={s} className="rounded border border-[#804e30]/40 bg-[#f3e7d0] px-2 py-0.5 text-[11px] font-medium">
                                {s}
                              </span>
                            ))}
                          </div>
                        </div>
                        {page.open_decisions.length > 0 && (
                          <div className="mt-3 rounded border border-[#cb922a]/50 bg-[#f9ebd2] p-2 text-[11px] text-[#5c3d14]">
                            <strong>To clarify:</strong> {page.open_decisions.join(' · ')}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="wabi-card border border-[#804e30]/60 bg-[#151a24] p-5">
                    <h3 className="mb-3 flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#cb922a]">
                      <ClipboardCheck className="h-4 w-4" />
                      Editable Deliverables Checklist
                    </h3>
                    <div className="space-y-2">
                      {brief.deliverables.map((d) => (
                        <label
                          key={d.id}
                          className="flex cursor-pointer items-center justify-between gap-3 rounded border border-[#804e30]/35 bg-[#0b0f17] px-3 py-2 text-sm hover:border-[#804e30]"
                        >
                          <span className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              checked={d.done}
                              onChange={() => void handleToggleDeliverable(d.id)}
                              className="h-4 w-4 accent-[#cb922a]"
                            />
                            <span className={d.done ? 'line-through opacity-60' : ''}>{d.label}</span>
                          </span>
                          <span className="font-mono text-[10px] text-[#a99478]">{d.status}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: Questions & Conflicts */}
              {tab === 'questions' && (
                <div className="space-y-5">
                  {brief.contradictions.length > 0 && (
                    <div className="space-y-3">
                      <h3 className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#f29b91]">
                        <AlertTriangle className="h-4 w-4" />
                        Detected Contradictions
                      </h3>
                      {brief.contradictions.map((c) => (
                        <div key={c.id} className="wabi-card border-2 border-[#d66a5c] bg-[#f7dedb] p-4 text-[#271c14]">
                          <div className="flex items-center justify-between">
                            <div className="font-bold">{c.title}</div>
                            <span className="rounded bg-[#7f231c] px-2 py-0.5 font-mono text-[10px] font-bold text-white">
                              {c.resolved ? 'Resolved' : 'Needs Client Decision'}
                            </span>
                          </div>
                          <div className="mt-2 grid gap-1 text-xs">
                            <div><strong>A:</strong> “{c.statement_a}”</div>
                            <div><strong>B:</strong> “{c.statement_b}”</div>
                          </div>
                          <p className="mt-2 text-xs font-semibold text-[#7f231c]">{c.resolution_question}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="space-y-2.5">
                    <div className="font-mono text-xs font-bold uppercase tracking-wider text-[#cb922a]">
                      Impact-Ranked Questions (check to include in client review)
                    </div>
                    {brief.questions.map((q) => (
                      <div key={q.id} className="wabi-card border border-[#804e30]/50 bg-[#151a24] p-4">
                        <div className="flex items-start justify-between gap-3">
                          <label className="flex cursor-pointer items-start gap-2.5">
                            <input
                              type="checkbox"
                              checked={q.selected_for_client}
                              onChange={() => void handleToggleQuestionSelected(q.id)}
                              className="mt-1 h-4 w-4 accent-[#cb922a]"
                            />
                            <div>
                              <div className="text-sm font-semibold text-[#f3e7d0]">{q.text}</div>
                              {q.why_it_matters && (
                                <p className="mt-1 text-xs text-[#a99478]">{q.why_it_matters}</p>
                              )}
                              {q.answer_text && (
                                <div className="mt-2 rounded border border-[#4dba8f]/40 bg-[#1f422c] px-2.5 py-1.5 text-xs text-[#d9f5e6]">
                                  <strong>Answer ({q.answer_source === 'freelancer_manual' ? 'In Person' : 'Client Portal'}):</strong> {q.answer_text}
                                </div>
                              )}
                            </div>
                          </label>
                          <span className="wabi-pill shrink-0 border border-[#cb922a]/50 bg-[#362b24] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#cb922a]">
                            {q.priority}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* TAB 4: Send Email+PDF OR Record In-Person Answers */}
              {tab === 'share' && (
                <>
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  {/* Option A: Freelancer Email (Gmail / Email App) + PDF */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleOpenInClientEmail('gmail');
                    }}
                    className="wabi-card neo-clay border-2 border-[#804e30] bg-[#d6cbb6] p-5 text-[#271c14]"
                  >
                    <div className="mb-3 flex items-center gap-2">
                      <Mail className="h-4 w-4 text-[#804e30]" />
                      <h3 className="font-display text-lg font-extrabold">Send Email + PDF Summary</h3>
                    </div>
                    <p className="mb-4 text-xs text-[#4b3d33]">
                      Creates a live client review link, auto-downloads the <strong>PDF specification summary</strong>, and opens a pre-filled draft right from <strong>your own email account</strong>.
                    </p>
                    <div className="space-y-3">
                      <input
                        type="text"
                        value={clientName}
                        onChange={(e) => setClientName(e.target.value)}
                        maxLength={120}
                        placeholder="Client Name (e.g., Priya Sharma)"
                        className="wabi-pill w-full border border-[#804e30]/55 bg-[#f3e7d0] px-3 py-2 text-sm focus:outline-none"
                      />
                      <input
                        type="email"
                        required
                        value={clientEmail}
                        onChange={(e) => setClientEmail(e.target.value)}
                        maxLength={254}
                        placeholder="client@example.com"
                        className="wabi-pill w-full border border-[#804e30]/55 bg-[#f3e7d0] px-3 py-2 text-sm focus:outline-none"
                      />
                      <textarea
                        value={inviteMessage}
                        onChange={(e) => setInviteMessage(e.target.value)}
                        maxLength={2000}
                        rows={3}
                        placeholder="Optional personal note to your client..."
                        className="wabi-card w-full border border-[#804e30]/55 bg-[#f3e7d0] px-3 py-2 text-sm focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={busy}
                        className="neo-ink-btn wabi-pill flex w-full items-center justify-center gap-2 border border-[#804e30] bg-[#362b24] py-2.5 text-sm font-bold text-[#f3e7d0] disabled:opacity-60"
                      >
                        <ExternalLink className="h-4 w-4 text-[#cb922a]" />
                        Open in Gmail + Download PDF
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleOpenInClientEmail('mailto')}
                        className="wabi-pill flex w-full items-center justify-center gap-2 border border-[#804e30] bg-[#f3e7d0] px-3 py-2 text-xs font-bold text-[#271c14] transition hover:bg-white disabled:opacity-60"
                      >
                        <Mail className="h-3.5 w-3.5 text-[#804e30]" />
                        Open Default Email App + Download PDF
                      </button>
                      <p className="text-[11px] leading-snug text-[#5e4e41]">
                        Drag the downloaded PDF into your email draft and hit send — works with any client email from your own account.
                      </p>
                    </div>

                    {generatedLink && (
                      <div className="mt-4 rounded border border-[#1f5132]/40 bg-[#e3efe6] p-3 text-xs text-[#1f422c]">
                        <div className="font-bold">Client review portal link ready:</div>
                        <a
                          href={generatedLink}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-flex items-center gap-1 break-all font-mono underline"
                        >
                          {generatedLink}
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>
                      </div>
                    )}
                  </form>

                  {/* Option B: In-Person / Manual Answer Entry */}
                  <form
                    onSubmit={handleRecordManualAnswers}
                    className="wabi-card border-2 border-[#804e30]/70 bg-[#151a24] p-5 text-[#f3e7d0]"
                  >
                    <div className="mb-3 flex items-center gap-2">
                      <UserCheck className="h-4 w-4 text-[#cb922a]" />
                      <h3 className="font-display text-lg font-extrabold">Record In-Person Answers</h3>
                    </div>
                    <p className="mb-4 text-xs text-[#d6cbb6]/80">
                      Client replied on a call, in person, or via WhatsApp? Enter their answers right here to update the Living Brief &amp; Scope Radar.
                    </p>
                    <div className="space-y-3">
                      <input
                        type="text"
                        value={manualNote}
                        onChange={(e) => setManualNote(e.target.value)}
                        maxLength={300}
                        placeholder="Source note (e.g., Zoom call, WhatsApp)"
                        className="wabi-pill w-full border border-[#804e30]/55 bg-[#0b0f17] px-3 py-2 text-xs text-[#f3e7d0] focus:outline-none"
                      />
                      <div className="max-h-56 space-y-2.5 overflow-y-auto pr-1">
                        {brief.questions
                          .filter((q) => q.answer_status === 'open')
                          .map((q) => (
                            <div key={q.id}>
                              <label className="mb-1 block text-xs font-medium text-[#d6cbb6]">{q.text}</label>
                              <input
                                type="text"
                                value={manualAnswers[q.id] || ''}
                                onChange={(e) => setManualAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                                maxLength={5000}
                                placeholder="Client's answer..."
                                className="wabi-pill w-full border border-[#804e30]/45 bg-[#0b0f17] px-3 py-1.5 text-xs text-[#f3e7d0] focus:outline-none"
                              />
                            </div>
                          ))}
                      </div>
                      <textarea
                        value={manualExtra}
                        onChange={(e) => setManualExtra(e.target.value)}
                        maxLength={4000}
                        rows={2}
                        placeholder="Any new scope request mentioned verbally..."
                        className="wabi-card w-full border border-[#804e30]/45 bg-[#0b0f17] px-3 py-2 text-xs text-[#f3e7d0] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={busy}
                        className="wabi-pill flex w-full items-center justify-center gap-2 border border-[#cb922a] bg-[#cb922a] py-2.5 text-sm font-bold text-[#271c14] hover:bg-[#d6a039] disabled:opacity-60"
                      >
                        <UserCheck className="h-4 w-4" />
                        Save Manual Client Answers
                      </button>
                    </div>
                  </form>
                </div>

                {/* Live Visual Mail Draft & Tick-Box Answer Sheet (mirrors the email + client portal) */}
                <div className="wabi-card mt-5 border-2 border-[#804e30] bg-[#faf4e8] p-5 text-[#271c14] shadow-lg">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#804e30]/35 pb-3">
                    <div>
                      <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#804e30]">
                        Mail &amp; Client Portal Draft Preview
                      </div>
                      <h3 className="font-display text-xl font-extrabold">
                        {project.title} — Response Tick-Box Sheet
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`wabi-pill border px-2.5 py-1 font-mono text-[10px] font-bold uppercase ${
                          project.status === 'reviewed' || project.status === 'approved'
                            ? 'border-[#4dba8f]/60 bg-[#e3efe6] text-[#1f5132]'
                            : 'border-[#cb922a]/60 bg-[#f9ebd2] text-[#7a4b0b]'
                        }`}
                      >
                        {project.status === 'reviewed'
                          ? 'Updated from Client'
                          : project.status === 'approved'
                            ? 'Approved Baseline'
                            : 'Awaiting Response'}
                      </span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleRefreshBrief()}
                        className="wabi-pill border border-[#804e30] bg-[#d6cbb6] px-3 py-1 font-mono text-[10px] font-bold text-[#271c14] hover:bg-[#e2d7c2] disabled:opacity-60"
                      >
                        Refresh Live
                      </button>
                    </div>
                  </div>

                  {/* Requirement Tick Boxes */}
                  <div className="mt-4">
                    <div className="mb-2 font-mono text-[10px] font-bold uppercase tracking-wider text-[#804e30]">
                      Requirements Checklist (auto-checked when Confirmed)
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {brief.requirements.map((r) => {
                        const checked = r.status === 'Confirmed';
                        return (
                          <div
                            key={r.id}
                            className="flex items-start gap-2.5 rounded border border-[#804e30]/30 bg-[#f3e7d0]/70 px-3 py-2 text-xs"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              readOnly
                              className="mt-0.5 h-4 w-4 shrink-0 accent-[#1f5132]"
                            />
                            <div className="min-w-0">
                              <div className="font-bold text-[#271c14]">{r.title}</div>
                              <div className="font-mono text-[10px] text-[#5e4e41]">
                                {r.status} · {r.source_type.replace('_', ' ')}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Questions & Exact Mail Answers */}
                  <div className="mt-5">
                    <div className="mb-2 font-mono text-[10px] font-bold uppercase tracking-wider text-[#804e30]">
                      Mail Questions &amp; Live Answers
                    </div>
                    <div className="space-y-2">
                      {brief.questions
                        .filter((q) => q.selected_for_client)
                        .map((q, idx) => {
                          const answered = Boolean(q.answer_text);
                          return (
                            <div
                              key={q.id}
                              className="flex items-start gap-2.5 rounded border border-[#804e30]/30 bg-white/80 px-3 py-2.5 text-xs"
                            >
                              <input
                                type="checkbox"
                                checked={answered}
                                readOnly
                                className="mt-0.5 h-4 w-4 shrink-0 accent-[#1f5132]"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="font-semibold text-[#271c14]">
                                  {idx + 1}. {q.text}
                                </div>
                                {answered ? (
                                  <div className="mt-1 rounded border border-[#4dba8f]/40 bg-[#e3efe6] px-2 py-1 font-medium text-[#1f5132]">
                                    {q.answer_text}
                                    <span className="ml-2 font-mono text-[9px] uppercase opacity-75">
                                      ({q.answer_source === 'freelancer_manual' ? 'Manual' : 'Client Portal'})
                                    </span>
                                  </div>
                                ) : (
                                  <div className="mt-1 font-mono text-[10px] italic text-[#804e30]/75">
                                    Pending client reply…
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                </div>
                </>
              )}

              {/* TAB 5: Scope Radar & History */}
              {tab === 'history' && activeBundle && (
                <div className="space-y-4">
                  {/* Pending Client Scope Additions (1-click Accept / Dismiss) */}
                  {brief.requirements.filter(
                    (r) => r.page_or_module === 'Scope Addition' && r.status !== 'Confirmed'
                  ).length > 0 && (
                    <div className="wabi-card border-2 border-[#cb922a] bg-[#2a2016] p-5">
                      <h3 className="mb-3 font-mono text-xs font-bold uppercase tracking-wider text-[#cb922a]">
                        Pending Scope Additions (Needs Sign-Off)
                      </h3>
                      <div className="space-y-2.5">
                        {brief.requirements
                          .filter((r) => r.page_or_module === 'Scope Addition' && r.status !== 'Confirmed')
                          .map((r) => (
                            <div
                              key={r.id}
                              className="flex flex-wrap items-start justify-between gap-3 rounded border border-[#cb922a]/40 bg-[#151a24] p-3 text-xs"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="font-bold text-[#f3e7d0]">{r.title}</div>
                                <p className="mt-1 text-[#d6cbb6]/85">{r.description}</p>
                              </div>
                              <div className="flex shrink-0 items-center gap-2">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleScopeAdditionDecision(r.id, 'accept')}
                                  className="rounded border border-[#4dba8f]/60 bg-[#1f422c] px-3 py-1 font-mono text-[10px] font-bold text-[#d9f5e6] hover:bg-[#29593b]"
                                >
                                  Accept into Scope
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleScopeAdditionDecision(r.id, 'dismiss')}
                                  className="rounded border border-[#d66a5c]/60 bg-[#5a221c] px-3 py-1 font-mono text-[10px] font-bold text-[#f7dedb] hover:bg-[#7f231c]"
                                >
                                  Dismiss
                                </button>
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}

                  <div className="wabi-card border border-[#804e30]/60 bg-[#151a24] p-5">
                    <h3 className="mb-3 font-mono text-xs font-bold uppercase tracking-wider text-[#cb922a]">
                      Append-Only Audit Log &amp; Scope Radar ({activeBundle.events.length})
                    </h3>
                    <div className="space-y-2.5">
                      {activeBundle.events.map((ev) => (
                        <div key={ev.id} className="rounded border border-[#804e30]/35 bg-[#0b0f17] p-3 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-[#cb922a]">{ev.change_type.replace(/_/g, ' ')}</span>
                            <span className="font-mono text-[10px] text-[#a99478]">
                              {ev.actor} · {new Date(ev.created_at).toLocaleString()}
                            </span>
                          </div>
                          <p className="mt-1 text-[#d6cbb6]">{ev.summary}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>
      <InfiniteLoopFooter tone="dark" />
    </div>
  );
};
