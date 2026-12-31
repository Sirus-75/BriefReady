import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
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
  Plus,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { api } from '../lib/api';
import type { AuthUser, BriefBundle, ProjectRecord, RequirementStatus } from '../lib/types';
import { SeasonalBackdrop, type Season, type TimeOfDay } from './SeasonalBackdrop';
import { FrogMascot, type FrogMascotState } from './ui/ai-agent-mascot';
import { GlassReveal21st } from './ui/liquid-glass-logo-reveal';

interface WorkspaceViewProps {
  user: AuthUser;
  projects: ProjectRecord[];
  activeBundle: BriefBundle | null;
  onRefreshProjects: () => Promise<void>;
  onSelectProject: (projectId: string) => Promise<void>;
  onBundleChange: (bundle: BriefBundle) => void;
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
  const [seasonOverride, setSeasonOverride] = useState<Season | undefined>(undefined);
  const [timeOverride, setTimeOverride] = useState<TimeOfDay | undefined>(undefined);

  // Share via Resend email state
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [inviteMessage, setInviteMessage] = useState('');
  const [generatedLink, setGeneratedLink] = useState<string | null>(null);

  // In-person / Manual answer state
  const [manualAnswers, setManualAnswers] = useState<Record<string, string>>({});
  const [manualNote, setManualNote] = useState('Phone call / in-person meeting');
  const [manualExtra, setManualExtra] = useState('');

  const brief = activeBundle?.brief ?? null;
  const project = activeBundle?.project ?? null;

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

  const handleCreateAndAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || rawRequest.trim().length < 15) {
      showNotice('err', 'Please add a project title and at least 15 characters of the client request.');
      return;
    }
    setBusy(true);
    setMascotState('thinking');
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
      {/* Seasonal Tree with Falling Leaves Backdrop (from ProofOfBug) */}
      <SeasonalBackdrop seasonOverride={seasonOverride} timeOverride={timeOverride} />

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
          {/* Live Environment & Seasonal Theme Switcher (desktop header) */}
          <div className="hidden items-center gap-1 rounded-[7px] border border-[#804e30]/55 bg-[#d6cbb6]/85 p-0.5 font-mono text-[10px] font-bold sm:flex">
            {(
              [
                { id: undefined, label: 'Auto' },
                { id: 'day' as const, label: 'Day' },
                { id: 'night' as const, label: 'Night' },
              ]
            ).map((t) => (
              <button
                key={t.label}
                type="button"
                onClick={() => setTimeOverride(t.id)}
                className={`rounded-[5px] px-2 py-1 transition ${
                  timeOverride === t.id ? 'bg-[#362b24] text-[#f3e7d0]' : 'text-[#271c14] hover:bg-[#f3e7d0]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="hidden items-center gap-1 rounded-[7px] border border-[#804e30]/55 bg-[#d6cbb6]/85 p-0.5 font-mono text-[10px] font-bold md:flex">
            {(
              [
                { id: undefined, label: 'Auto' },
                { id: 'spring' as const, label: 'Spring' },
                { id: 'summer' as const, label: 'Summer' },
                { id: 'autumn' as const, label: 'Autumn' },
                { id: 'winter' as const, label: 'Winter' },
              ]
            ).map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => setSeasonOverride(s.id)}
                className={`rounded-[5px] px-2 py-1 transition ${
                  seasonOverride === s.id ? 'bg-[#362b24] text-[#f3e7d0]' : 'text-[#271c14] hover:bg-[#f3e7d0]'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowIntake(true)}
            className="neo-ink-btn wabi-pill inline-flex items-center gap-1.5 border border-[#804e30] bg-[#362b24] px-3 py-1.5 text-xs font-bold text-[#f3e7d0]"
          >
            <Plus className="h-3.5 w-3.5 text-[#cb922a]" />
            New Brief
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="wabi-pill inline-flex items-center gap-1 border border-[#804e30]/70 bg-[#d6cbb6] px-2.5 py-1.5 text-xs font-semibold text-[#271c14] hover:bg-[#e2d7c2]"
            title="Sign out"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Exit</span>
          </button>
        </div>
      </header>

      {/* Notice toast */}
      {notice && (
        <div className="mx-auto max-w-[1360px] px-4 pt-3 sm:px-6">
          <div
            className={`wabi-pill border px-4 py-2 text-sm font-medium ${
              notice.type === 'ok'
                ? 'border-[#4dba8f]/50 bg-[#1f422c] text-[#d9f5e6]'
                : 'border-[#d66a5c]/60 bg-[#5a221c] text-[#f7dedb]'
            }`}
          >
            {notice.text}
          </div>
        </div>
      )}

      <div className="relative z-10 mx-auto grid max-w-[1360px] grid-cols-1 gap-5 px-3.5 py-4 sm:gap-6 sm:px-6 sm:py-6 lg:grid-cols-12">
        {/* Mobile-only sleek Environment & Season Switcher row */}
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1 md:hidden">
          <div className="flex shrink-0 items-center gap-1 rounded-[7px] border border-[#804e30]/55 bg-[#d6cbb6]/85 p-0.5 font-mono text-[10px] font-bold backdrop-blur-sm">
            {([
              { id: undefined, label: 'Auto' },
              { id: 'day' as const, label: 'Day' },
              { id: 'night' as const, label: 'Night' },
            ]).map((t) => (
              <button
                key={t.label}
                type="button"
                onClick={() => setTimeOverride(t.id)}
                className={`rounded-[5px] px-2.5 py-1 transition ${
                  timeOverride === t.id ? 'bg-[#362b24] text-[#f3e7d0]' : 'text-[#271c14]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex shrink-0 items-center gap-1 rounded-[7px] border border-[#804e30]/55 bg-[#d6cbb6]/85 p-0.5 font-mono text-[10px] font-bold backdrop-blur-sm">
            {([
              { id: undefined, label: 'Auto' },
              { id: 'spring' as const, label: 'Spring' },
              { id: 'summer' as const, label: 'Summer' },
              { id: 'autumn' as const, label: 'Autumn' },
              { id: 'winter' as const, label: 'Winter' },
            ]).map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => setSeasonOverride(s.id)}
                className={`rounded-[5px] px-2.5 py-1 transition ${
                  seasonOverride === s.id ? 'bg-[#362b24] text-[#f3e7d0]' : 'text-[#271c14]'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
        {/* Optional Liquid Glass Logo Reveal Card */}
        {showGlassPreview && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6 backdrop-blur-sm" onClick={() => setShowGlassPreview(false)}>
            <div className="wabi-card overflow-hidden border-2 border-[#cb922a]/70 bg-[#05070b] shadow-2xl" onClick={(e) => e.stopPropagation()}>
              <GlassReveal21st look="dark" background="#05070b" className="h-[340px] w-[340px] sm:h-[420px] sm:w-[420px]" />
              <div className="flex items-center justify-between border-t border-[#804e30]/50 px-4 py-2 font-mono text-xs text-[#d6cbb6]">
                <span>Liquid Glass Reveal · click mark to replay</span>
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
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setShowIntake(false);
                      void onSelectProject(p.id);
                    }}
                    className={`wabi-card w-full border p-3 text-left transition ${
                      active
                        ? 'border-[#cb922a] bg-[#362b24] text-[#f3e7d0]'
                        : 'border-[#804e30]/45 bg-[#151a24] text-[#d6cbb6] hover:border-[#804e30]'
                    }`}
                  >
                    <div className="truncate text-sm font-bold">{p.title}</div>
                    <div className="mt-1 flex items-center justify-between font-mono text-[10px] opacity-80">
                      <span className="uppercase">{p.status.replace('_', ' ')}</span>
                      <span>v{p.current_version}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Main Workspace Panel */}
        <main className="lg:col-span-9">
          {showIntake || !project || !brief ? (
            <form
              onSubmit={handleCreateAndAnalyze}
              className="wabi-card neo-clay border-2 border-[#804e30]/75 bg-[#d6cbb6]/68 p-6 text-[#271c14] backdrop-blur-md"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#804e30]">
                    Stage 01 · Intake &amp; Analysis
                  </span>
                  <h2 className="font-display text-2xl font-extrabold">Paste a client request</h2>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#4b3d33]">
                    Project Title
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={160}
                    placeholder="e.g., Photography Portfolio Website"
                    className="neo-clay-inset wabi-pill w-full border border-[#804e30]/55 bg-[#f3e7d0]/72 px-3.5 py-2.5 text-sm text-[#271c14] backdrop-blur-sm focus:border-[#804e30] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#4b3d33]">
                    Original Client Request (Saved Unchanged)
                  </label>
                  <textarea
                    value={rawRequest}
                    onChange={(e) => setRawRequest(e.target.value)}
                    maxLength={15000}
                    rows={6}
                    placeholder="Paste the exact email, WhatsApp chat, or note the client sent..."
                    className="neo-clay-inset wabi-card w-full border border-[#804e30]/55 bg-[#f3e7d0]/72 px-3.5 py-2.5 text-sm leading-relaxed text-[#271c14] backdrop-blur-sm focus:border-[#804e30] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#4b3d33]">
                    Optional Freelancer Context
                  </label>
                  <input
                    type="text"
                    value={contextNotes}
                    onChange={(e) => setContextNotes(e.target.value)}
                    maxLength={5000}
                    placeholder="Optional background (e.g., budget expectations, industry)"
                    className="neo-clay-inset wabi-pill w-full border border-[#804e30]/55 bg-[#f3e7d0]/72 px-3.5 py-2 text-sm text-[#271c14] backdrop-blur-sm focus:border-[#804e30] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="neo-ink-btn wabi-pill inline-flex items-center gap-2 border border-[#804e30] bg-[#362b24] px-6 py-3 text-sm font-bold text-[#f3e7d0] transition hover:bg-[#271c14] disabled:opacity-60"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin text-[#cb922a]" /> : <Sparkles className="h-4 w-4 text-[#cb922a]" />}
                  {busy ? 'Analyzing Request...' : 'Analyze & Build Evidence-Backed Brief'}
                </button>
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
                    <div className="mb-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#804e30]">
                      Original Client Request (Unchanged Source Truth)
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed">{project.original_request}</p>
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {brief.requirements.map((r) => (
                      <div key={r.id} className="wabi-card border border-[#804e30]/50 bg-[#151a24] p-4">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-bold text-[#f3e7d0]">{r.title}</h3>
                          <span className={`wabi-pill shrink-0 border px-2 py-0.5 font-mono text-[10px] font-bold ${STATUS_BADGE[r.status]}`}>
                            {r.status}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#d6cbb6]/85">{r.description}</p>
                        {r.source_quote && (
                          <blockquote className="mt-2.5 border-l-2 border-[#cb922a] pl-2.5 font-mono text-[11px] italic text-[#cb922a]">
                            “{r.source_quote}”
                          </blockquote>
                        )}
                        <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-[#a99478]">
                          <span>{r.category}</span>
                          <span>source: {r.source_type.replace('_', ' ')}</span>
                        </div>
                      </div>
                    ))}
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
    </div>
  );
};
