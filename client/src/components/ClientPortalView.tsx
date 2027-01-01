import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, FileText, Loader2, Send, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';
import type { ClientPortalData } from '../lib/types';
import { InfiniteLoopFooter } from './InfiniteLoopFooter';

interface ClientPortalViewProps {
  reviewCode: string;
}

export const ClientPortalView: React.FC<ClientPortalViewProps> = ({ reviewCode }) => {
  const [data, setData] = useState<ClientPortalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<Record<string, { action: 'confirm' | 'correct' | 'reject'; note: string }>>({});
  const [conflicts, setConflicts] = useState<Record<string, string>>({});
  const [additional, setAdditional] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getReviewPortal(reviewCode)
      .then((res) => {
        if (!active) return;
        setData(res);
        if (res.already_submitted) {
          setSubmittedMsg('This review has already been submitted. Thank you!');
        }
      })
      .catch((err: Error) => {
        if (!active) return;
        setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reviewCode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || submittedMsg) return;
    setSubmitting(true);
    setError(null);
    try {
      const idempotencyKey = `sub_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      const res = await api.submitReviewPortal(reviewCode, {
        answers: Object.entries(answers)
          .filter(([, v]) => v.trim())
          .map(([question_id, answer]) => ({ question_id, answer })),
        requirement_feedback: Object.entries(feedback).map(([requirement_id, v]) => ({
          requirement_id,
          action: v.action,
          ...(v.note.trim() ? { note: v.note.trim() } : {}),
        })),
        contradiction_notes: Object.entries(conflicts)
          .filter(([, v]) => v.trim())
          .map(([contradiction_id, resolution]) => ({ contradiction_id, resolution })),
        ...(additional.trim() ? { additional_requests: additional.trim() } : {}),
        idempotency_key: idempotencyKey,
      });
      setSubmittedMsg(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0b0f17] text-[#f3e7d0]">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#cb922a]" />
        Loading your secure project review...
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0b0f17] px-6 text-[#f3e7d0]">
        <div className="wabi-card max-w-md border-2 border-[#804e30] bg-[#d6cbb6] p-6 text-[#271c14]">
          <AlertTriangle className="mb-2 h-6 w-6 text-[#7f231c]" />
          <h2 className="font-display text-xl font-bold">Unable to open review</h2>
          <p className="mt-2 text-sm">{error}</p>
        </div>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="wabi-grid-bg min-h-screen px-4 py-8 text-[#f3e7d0]">
      <div className="mx-auto max-w-3xl">
        <div className="wabi-card mb-6 border-2 border-[#804e30] bg-[#362b24] p-6">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#cb922a]">
              BriefReady Client Review Portal
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#d6cbb6]/80">
              <ShieldCheck className="h-3.5 w-3.5 text-[#4dba8f]" />
              Single-submit protected
            </span>
          </div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">{data.project.title}</h1>
          <p className="mt-2 text-sm text-[#d6cbb6]">
            Hi {data.invitation.recipient_name},{' '}
            {data.invitation.message || 'please confirm the requirements below and answer the open questions so we can finalize scope together.'}
          </p>
        </div>

        {submittedMsg ? (
          <div className="wabi-card border-2 border-[#4dba8f]/60 bg-[#e3efe6] p-8 text-center text-[#1f422c]">
            <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-[#1f5132]" />
            <h2 className="font-display text-2xl font-bold">Response Received</h2>
            <p className="mt-2 text-sm">{submittedMsg}</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Original Request */}
            <section className="wabi-card border border-[#804e30] bg-[#d6cbb6] p-5 text-[#271c14]">
              <h2 className="mb-2 flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#804e30]">
                <FileText className="h-4 w-4" />
                Your Original Request (Saved Unchanged)
              </h2>
              <p className="whitespace-pre-wrap text-sm leading-relaxed">{data.project.original_request}</p>
            </section>

            {/* Contradictions */}
            {data.contradictions.filter((c) => !c.resolved).length > 0 && (
              <section className="wabi-card border-2 border-[#d66a5c] bg-[#f7dedb] p-5 text-[#271c14]">
                <h2 className="mb-3 flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#7f231c]">
                  <AlertTriangle className="h-4 w-4" />
                  Conflicts to Resolve
                </h2>
                <div className="space-y-4">
                  {data.contradictions
                    .filter((c) => !c.resolved)
                    .map((c) => (
                      <div key={c.id} className="rounded border border-[#7f231c]/30 bg-white/70 p-3.5">
                        <div className="font-bold">{c.title}</div>
                        <div className="mt-1 grid gap-1 text-xs text-[#4b3d33]">
                          <div>Statement A: “{c.statement_a}”</div>
                          <div>Statement B: “{c.statement_b}”</div>
                        </div>
                        <label className="mt-2 block text-xs font-semibold">{c.resolution_question}</label>
                        <textarea
                          value={conflicts[c.id] || ''}
                          onChange={(e) => setConflicts((p) => ({ ...p, [c.id]: e.target.value }))}
                          maxLength={1500}
                          rows={2}
                          className="mt-1.5 w-full rounded border border-[#804e30]/50 bg-[#faf4e8] px-3 py-2 text-sm focus:outline-none"
                          placeholder="Clarify which direction we should follow..."
                        />
                      </div>
                    ))}
                </div>
              </section>
            )}

            {/* Requirements Review */}
            <section className="wabi-card border border-[#804e30] bg-[#d6cbb6] p-5 text-[#271c14]">
              <h2 className="mb-3 font-mono text-xs font-bold uppercase tracking-wider text-[#804e30]">
                Confirm or Correct Requirements
              </h2>
              <div className="space-y-3">
                {data.requirements.map((r) => {
                  const sel = feedback[r.id]?.action;
                  return (
                    <div key={r.id} className="rounded border border-[#804e30]/35 bg-[#f3e7d0] p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-semibold">{r.title}</div>
                        <span className="rounded bg-[#362b24] px-2 py-0.5 font-mono text-[10px] font-bold text-[#f3e7d0]">
                          {r.status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#4b3d33]">{r.description}</p>
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {(['confirm', 'correct', 'reject'] as const).map((act) => (
                          <button
                            key={act}
                            type="button"
                            onClick={() =>
                              setFeedback((p) => ({
                                ...p,
                                [r.id]: { action: act, note: p[r.id]?.note || '' },
                              }))
                            }
                            className={`rounded border px-2.5 py-1 text-xs font-semibold capitalize transition ${
                              sel === act
                                ? 'border-[#362b24] bg-[#362b24] text-[#f3e7d0]'
                                : 'border-[#804e30]/40 bg-white/60 text-[#271c14] hover:bg-white'
                            }`}
                          >
                            {act}
                          </button>
                        ))}
                      </div>
                      {(sel === 'correct' || sel === 'reject') && (
                        <input
                          type="text"
                          value={feedback[r.id]?.note || ''}
                          onChange={(e) =>
                            setFeedback((p) => ({
                              ...p,
                              [r.id]: { action: sel, note: e.target.value },
                            }))
                          }
                          maxLength={1500}
                          placeholder="Add correction or reason..."
                          className="mt-2 w-full rounded border border-[#804e30]/50 bg-white px-3 py-1.5 text-xs focus:outline-none"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Open Questions */}
            <section className="wabi-card border border-[#804e30] bg-[#d6cbb6] p-5 text-[#271c14]">
              <h2 className="mb-3 font-mono text-xs font-bold uppercase tracking-wider text-[#804e30]">
                Questions for You
              </h2>
              <div className="space-y-4">
                {data.questions.map((q, idx) => (
                  <div key={q.id} className="rounded border border-[#804e30]/35 bg-[#f3e7d0] p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <label className="text-sm font-semibold">
                        {idx + 1}. {q.text}
                      </label>
                      <span className="shrink-0 rounded bg-[#804e30]/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#804e30]">
                        {q.priority}
                      </span>
                    </div>
                    {q.why_it_matters && (
                      <p className="mt-1 text-xs text-[#6b5b4e]">{q.why_it_matters}</p>
                    )}
                    <textarea
                      value={answers[q.id] || ''}
                      onChange={(e) => setAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                      maxLength={5000}
                      rows={2}
                      placeholder="Write your answer..."
                      className="mt-2 w-full rounded border border-[#804e30]/45 bg-white px-3 py-2 text-sm focus:border-[#804e30] focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            </section>

            {/* Additional Scope Notes */}
            <section className="wabi-card border border-[#804e30] bg-[#d6cbb6] p-5 text-[#271c14]">
              <h2 className="mb-2 font-mono text-xs font-bold uppercase tracking-wider text-[#804e30]">
                Anything Else to Add? (Optional)
              </h2>
              <textarea
                value={additional}
                onChange={(e) => setAdditional(e.target.value)}
                maxLength={4000}
                rows={3}
                placeholder="Any new pages, deadlines, references, or constraints..."
                className="w-full rounded border border-[#804e30]/45 bg-[#f3e7d0] px-3 py-2 text-sm focus:border-[#804e30] focus:outline-none"
              />
            </section>

            {error && (
              <div className="rounded border border-[#7f231c]/40 bg-[#f7dedb] p-3 text-sm font-medium text-[#7f231c]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="neo-ink-btn wabi-card flex w-full items-center justify-center gap-2 border-2 border-[#804e30] bg-[#362b24] py-3.5 text-base font-bold text-[#f3e7d0] transition hover:bg-[#271c14] disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5 text-[#cb922a]" />}
              {submitting ? 'Submitting...' : 'Submit Review Answers'}
            </button>
          </form>
        )}
      </div>
      <InfiniteLoopFooter tone="dark" />
    </div>
  );
};
