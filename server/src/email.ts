import PDFDocument from 'pdfkit';
import { Resend } from 'resend';
import type { StructuredBrief } from './schemas.js';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function generateBriefPdfBuffer(params: {
  title: string;
  originalRequest: string;
  versionNumber: number;
  brief: StructuredBrief;
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 44, size: 'A4', bufferPages: true });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const W = doc.page.width;
    const M = 44;
    const CW = W - M * 2;
    const INK = '#1f1712';
    const ESPRESSO = '#2c221b';
    const GOLD = '#cb922a';
    const PARCHMENT = '#f5eee0';
    const MUTED = '#5e4e41';
    const BORDER = '#cbb99e';

    const ensureSpace = (needed: number) => {
      if (doc.y + needed > doc.page.height - 60) {
        doc.addPage();
        doc.y = 48;
      }
    };

    const drawSectionHeader = (num: string, label: string) => {
      ensureSpace(44);
      doc.moveDown(0.7);
      const y = doc.y;
      doc.rect(M, y, 4, 16).fill(GOLD);
      doc.fillColor(INK).font('Helvetica-Bold').fontSize(11).text(`${num}  ${label.toUpperCase()}`, M + 12, y + 2, {
        characterSpacing: 0.6,
      });
      doc.moveDown(0.35);
      doc.strokeColor(BORDER).lineWidth(0.75).moveTo(M, doc.y).lineTo(W - M, doc.y).stroke();
      doc.moveDown(0.45);
    };

    // === COVER BANNER ===
    doc.rect(0, 0, W, 118).fill(ESPRESSO);
    doc.rect(0, 114, W, 4).fill(GOLD);

    doc.fillColor(GOLD).font('Helvetica-Bold').fontSize(9).text('BRIEFREADY  ·  PROJECT SPECIFICATION', M, 28, {
      characterSpacing: 1.8,
    });
    doc.fillColor('#f7efe0').font('Helvetica-Bold').fontSize(22).text(params.title, M, 48, { width: CW - 100 });
    doc.fillColor('#d6cbb6').font('Helvetica').fontSize(10).text(
      `${params.brief.project_type}  ·  Version v${params.versionNumber}  ·  ${new Date().toLocaleDateString()}`,
      M,
      82
    );

    // Version badge on top-right
    doc.roundedRect(W - M - 74, 34, 74, 28, 5).fill('#3f3126');
    doc.fillColor(GOLD).font('Helvetica-Bold').fontSize(10).text(`REV v${params.versionNumber}`, W - M - 74, 43, {
      width: 74,
      align: 'center',
    });

    doc.y = 136;

    // === KPI SUMMARY CARDS ===
    const confirmed = params.brief.requirements.filter((r) => r.status === 'Confirmed').length;
    const unclear = params.brief.requirements.filter((r) => r.status === 'Unclear').length;
    const missing = params.brief.requirements.filter((r) => r.status === 'Missing').length;
    const conflicts = params.brief.contradictions.filter((c) => !c.resolved).length;
    const openQs = params.brief.questions.filter((q) => q.answer_status === 'open').length;

    const kpis = [
      { label: 'CONFIRMED', value: String(confirmed), bg: '#e4f2ea', fg: '#1c5a3a' },
      { label: 'UNCLEAR', value: String(unclear), bg: '#faefd6', fg: '#80520d' },
      { label: 'MISSING', value: String(missing), bg: '#f8e0dc', fg: '#87241d' },
      { label: 'CONFLICTS', value: String(conflicts), bg: '#f3e7d0', fg: conflicts > 0 ? '#87241d' : '#4a3d33' },
      { label: 'QUESTIONS', value: String(openQs), bg: '#e9e4db', fg: INK },
    ];
    const kpiGap = 8;
    const kpiW = (CW - kpiGap * (kpis.length - 1)) / kpis.length;
    const kpiY = doc.y;
    kpis.forEach((k, idx) => {
      const x = M + idx * (kpiW + kpiGap);
      doc.roundedRect(x, kpiY, kpiW, 48, 5).fillAndStroke(k.bg, BORDER);
      doc.fillColor(k.fg).font('Helvetica-Bold').fontSize(16).text(k.value, x, kpiY + 8, { width: kpiW, align: 'center' });
      doc.fillColor(MUTED).font('Helvetica-Bold').fontSize(7).text(k.label, x, kpiY + 30, { width: kpiW, align: 'center' });
    });
    doc.y = kpiY + 62;

    // === 01 OVERVIEW ===
    drawSectionHeader('01', 'Executive Summary & Original Request');
    doc.fillColor(INK).font('Helvetica').fontSize(9.8).text(params.brief.overview, M, doc.y, {
      width: CW,
      lineGap: 2.5,
    });
    doc.moveDown(0.6);

    const reqTextH = doc.heightOfString(params.originalRequest, { width: CW - 24, lineGap: 2 });
    ensureSpace(reqTextH + 34);
    const boxY = doc.y;
    doc.roundedRect(M, boxY, CW, reqTextH + 26, 5).fillAndStroke(PARCHMENT, BORDER);
    doc.fillColor('#804e30').font('Helvetica-Bold').fontSize(7.5).text('VERBATIM CLIENT REQUEST (SAVED UNCHANGED)', M + 12, boxY + 8);
    doc.fillColor(INK).font('Helvetica-Oblique').fontSize(9).text(`"${params.originalRequest}"`, M + 12, boxY + 20, {
      width: CW - 24,
      lineGap: 2,
    });
    doc.y = boxY + reqTextH + 34;

    // === 02 EVIDENCE-BACKED REQUIREMENTS ===
    drawSectionHeader('02', 'Evidence-Backed Requirements (3-Tag System)');
    const tagColors: Record<string, { bg: string; fg: string }> = {
      Confirmed: { bg: '#e4f2ea', fg: '#1c5a3a' },
      Unclear: { bg: '#faefd6', fg: '#80520d' },
      Missing: { bg: '#f8e0dc', fg: '#87241d' },
    };

    for (const r of params.brief.requirements) {
      const descH = doc.heightOfString(r.description, { width: CW - 24 });
      const quoteH = r.source_quote ? doc.heightOfString(`Evidence: "${r.source_quote}"`, { width: CW - 24 }) + 4 : 0;
      const cardH = Math.max(46, 28 + descH + quoteH + 10);
      ensureSpace(cardH + 10);
      const cy = doc.y;
      const tc = tagColors[r.status] ?? { bg: '#eee', fg: '#222' };

      doc.roundedRect(M, cy, CW, cardH, 4).fillAndStroke('#ffffff', '#dfd3c0');
      doc.roundedRect(M + 10, cy + 9, 66, 15, 3).fill(tc.bg);
      doc.fillColor(tc.fg).font('Helvetica-Bold').fontSize(7).text(r.status.toUpperCase(), M + 10, cy + 13, {
        width: 66,
        align: 'center',
      });
      doc.fillColor(INK).font('Helvetica-Bold').fontSize(9.5).text(r.title, M + 84, cy + 10, { width: CW - 160 });
      doc.fillColor(MUTED).font('Helvetica').fontSize(7.5).text(
        r.status !== 'Confirmed' && r.importance
          ? `${r.category.toUpperCase()} · ${r.importance === 'not_applicable' ? 'N/A' : r.importance.toUpperCase()}`
          : r.category.toUpperCase(),
        W - M - 110,
        cy + 12,
        { width: 100, align: 'right' }
      );

      doc.fillColor('#3a2e25').font('Helvetica').fontSize(8.5).text(r.description, M + 12, cy + 30, { width: CW - 24 });
      if (r.source_quote) {
        doc.fillColor('#7c521f').font('Helvetica-Oblique').fontSize(8).text(
          `Evidence: "${r.source_quote}"`,
          M + 12,
          cy + 33 + descH,
          { width: CW - 24 }
        );
      }
      doc.y = cy + cardH + 7;
    }

    // === 03 CONTRADICTIONS ===
    if (params.brief.contradictions.length > 0) {
      drawSectionHeader('03', 'Detected Contradictions & Conflicts');
      for (const c of params.brief.contradictions) {
        ensureSpace(72);
        const cy = doc.y;
        doc.roundedRect(M, cy, CW, 64, 4).fillAndStroke('#f8e0dc', '#d66a5c');
        doc.fillColor('#87241d').font('Helvetica-Bold').fontSize(9.5).text(c.title, M + 12, cy + 8);
        doc.fillColor(INK).font('Helvetica').fontSize(8).text(`A: "${c.statement_a}"`, M + 12, cy + 23, { width: CW - 24 });
        doc.text(`B: "${c.statement_b}"`, M + 12, cy + 35, { width: CW - 24 });
        doc.fillColor('#87241d').font('Helvetica-Bold').fontSize(8).text(
          c.resolved ? `Resolved: ${c.resolution_note}` : `Decision needed: ${c.resolution_question}`,
          M + 12,
          cy + 48,
          { width: CW - 24 }
        );
        doc.y = cy + 72;
      }
    }

    // === 04 CLIENT CLARIFICATION QUESTIONNAIRE ===
    drawSectionHeader(params.brief.contradictions.length > 0 ? '04' : '03', 'Client Clarification Questionnaire');
    params.brief.questions.forEach((q, idx) => {
      const qH = doc.heightOfString(`${idx + 1}. ${q.text}`, { width: CW - 66 });
      const ansH = q.answer_text ? doc.heightOfString(`Answer: ${q.answer_text}`, { width: CW - 24 }) + 6 : 22;
      const cardH = qH + ansH + 30;
      ensureSpace(cardH + 8);
      const cy = doc.y;
      const pBg = q.priority === 'high' ? '#f8e0dc' : q.priority === 'medium' ? '#faefd6' : '#e4f2ea';
      const pFg = q.priority === 'high' ? '#87241d' : q.priority === 'medium' ? '#80520d' : '#1c5a3a';

      doc.roundedRect(M, cy, CW, cardH, 4).fillAndStroke('#faf6ee', '#dfd3c0');
      doc.fillColor(INK).font('Helvetica-Bold').fontSize(9).text(`${idx + 1}. ${q.text}`, M + 10, cy + 9, { width: CW - 76 });
      doc.roundedRect(W - M - 58, cy + 8, 48, 14, 3).fill(pBg);
      doc.fillColor(pFg).font('Helvetica-Bold').fontSize(6.5).text(q.priority.toUpperCase(), W - M - 58, cy + 12, {
        width: 48,
        align: 'center',
      });
      if (q.why_it_matters) {
        doc.fillColor(MUTED).font('Helvetica-Oblique').fontSize(7.8).text(`Why it matters: ${q.why_it_matters}`, M + 10, cy + 13 + qH, {
          width: CW - 24,
        });
      }
      if (q.answer_text) {
        doc.fillColor('#1c5a3a').font('Helvetica-Bold').fontSize(8.2).text(`Answer: ${q.answer_text}`, M + 10, cy + 28 + qH, {
          width: CW - 24,
        });
      } else {
        doc.strokeColor('#c4b49c').lineWidth(0.6).moveTo(M + 10, cy + cardH - 10).lineTo(W - M - 12, cy + cardH - 10).stroke();
        doc.fillColor('#9a8974').font('Helvetica').fontSize(7).text('Client response:', M + 10, cy + cardH - 19);
      }
      doc.y = cy + cardH + 6;
    });

    // === 05 PAGE-BY-PAGE BLUEPRINT ===
    drawSectionHeader(params.brief.contradictions.length > 0 ? '05' : '04', 'Page-by-Page Website Blueprint');
    for (const p of params.brief.blueprint_pages) {
      ensureSpace(64);
      const cy = doc.y;
      const secs = p.sections.join('  ·  ') || 'To be confirmed';
      const openD = p.open_decisions.join(' · ') || 'None';
      doc.roundedRect(M, cy, CW, 56, 4).fillAndStroke('#ffffff', '#dfd3c0');
      doc.fillColor(INK).font('Helvetica-Bold').fontSize(9.5).text(p.name, M + 12, cy + 8);
      doc.fillColor(p.status === 'Confirmed' ? '#1c5a3a' : '#80520d').font('Helvetica-Bold').fontSize(7.5).text(
        p.status.toUpperCase(),
        W - M - 80,
        cy + 10,
        { width: 68, align: 'right' }
      );
      doc.fillColor(MUTED).font('Helvetica').fontSize(8).text(p.purpose, M + 12, cy + 22, { width: CW - 24 });
      doc.fillColor(INK).font('Helvetica').fontSize(7.8).text(`Sections: ${secs}`, M + 12, cy + 34, { width: CW - 24 });
      doc.fillColor('#7c521f').font('Helvetica-Oblique').fontSize(7.5).text(`Open decisions: ${openD}`, M + 12, cy + 44, { width: CW - 24 });
      doc.y = cy + 63;
    }

    // === 06 DELIVERABLES CHECKLIST ===
    drawSectionHeader(params.brief.contradictions.length > 0 ? '06' : '05', 'Deliverables Checklist');
    for (const d of params.brief.deliverables) {
      ensureSpace(20);
      const ry = doc.y;
      doc.rect(M + 6, ry + 1, 9, 9).stroke(ESPRESSO);
      if (d.done) {
        doc.fillColor('#1c5a3a').font('Helvetica-Bold').fontSize(8).text('✓', M + 7, ry);
      }
      doc.fillColor(INK).font('Helvetica').fontSize(8.8).text(d.label, M + 22, ry, { width: CW - 110 });
      doc.fillColor(MUTED).font('Helvetica-Bold').fontSize(7.5).text(d.status.toUpperCase(), W - M - 90, ry + 1, {
        width: 84,
        align: 'right',
      });
      doc.y = ry + 16;
    }

    // Footer with page numbers across every page
    const pages = doc.bufferedPageRange();
    for (let i = 0; i < pages.count; i++) {
      doc.switchToPage(i);
      const fy = doc.page.height - 32;
      doc.strokeColor(BORDER).lineWidth(0.5).moveTo(M, fy - 6).lineTo(W - M, fy - 6).stroke();
      doc.fillColor(MUTED).font('Helvetica').fontSize(7.5).text(
        'BriefReady — Don\'t build on assumptions. Build on a brief everyone understands.',
        M,
        fy
      );
      doc.text(`Page ${i + 1} of ${pages.count}`, W - M - 80, fy, { width: 80, align: 'right' });
    }

    doc.end();
  });
}

export async function sendClientSummaryEmail(params: {
  to: string;
  recipientName: string;
  freelancerName: string;
  projectTitle: string;
  reviewUrl: string;
  customMessage?: string;
  brief: StructuredBrief;
  pdfBuffer: Buffer;
}): Promise<{ id: string | null; mode: 'resend' | 'preview_only' }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail = process.env.RESEND_FROM_EMAIL?.trim() || 'BriefReady <onboarding@resend.dev>';

  const openQuestions = params.brief.questions.filter((q) => q.selected_for_client && q.answer_status === 'open');
  const confirmedCount = params.brief.requirements.filter((r) => r.status === 'Confirmed').length;
  const unclearCount = params.brief.requirements.filter((r) => r.status === 'Unclear').length;
  const missingCount = params.brief.requirements.filter((r) => r.status === 'Missing').length;

  const html = `
  <div style="font-family: 'Segoe UI', Arial, sans-serif; background:#f3e7d0; padding:32px; color:#271c14;">
    <div style="max-width:600px; margin:0 auto; background:#faf4e8; border:1px solid #804e30; border-radius:8px; overflow:hidden;">
      <div style="background:#362b24; color:#f3e7d0; padding:20px 28px;">
        <div style="font-size:12px; letter-spacing:2px; text-transform:uppercase; color:#cb922a;">BriefReady Review</div>
        <h1 style="margin:6px 0 0; font-size:22px;">${escapeHtml(params.projectTitle)}</h1>
      </div>
      <div style="padding:24px 28px;">
        <p style="margin:0 0 12px;">Hi ${escapeHtml(params.recipientName)},</p>
        <p style="margin:0 0 16px; line-height:1.5;">
          ${escapeHtml(
            params.customMessage ||
              `${params.freelancerName} prepared a structured summary of your project request. Please review what’s confirmed and answer ${openQuestions.length} quick question(s) so we can finalize the scope before building.`
          )}
        </p>

        <div style="display:flex; gap:12px; margin:16px 0; font-size:13px;">
          <span style="background:#e3efe6; color:#1f5132; padding:6px 10px; border-radius:4px;"><strong>${confirmedCount}</strong> Confirmed</span>
          <span style="background:#f9ebd2; color:#7a4b0b; padding:6px 10px; border-radius:4px;"><strong>${unclearCount}</strong> Unclear</span>
          <span style="background:#f7dedb; color:#7f231c; padding:6px 10px; border-radius:4px;"><strong>${missingCount}</strong> Missing</span>
        </div>

        <p style="margin:20px 0;">
          <a href="${escapeHtml(params.reviewUrl)}" style="display:inline-block; background:#362b24; color:#f3e7d0; text-decoration:none; padding:12px 22px; border-radius:6px; font-weight:600;">
            Review &amp; Answer in Client Portal →
          </a>
        </p>

        <p style="font-size:12px; color:#6b5b4e; margin-top:16px;">
          A full PDF specification summary is attached to this email. You can also reply directly to ${escapeHtml(params.freelancerName)} if you prefer to discuss the answers in person or on a call.
        </p>
      </div>
    </div>
  </div>`;

  if (!apiKey) {
    return { id: null, mode: 'preview_only' };
  }

  const resend = new Resend(apiKey);
  const result = await resend.emails.send({
    from: fromEmail,
    to: [params.to],
    subject: `Please review your project brief: ${params.projectTitle}`,
    html,
    attachments: [
      {
        filename: `${params.projectTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'briefready'}-summary.pdf`,
        content: params.pdfBuffer,
      },
    ],
  });

  if (result.error) {
    console.warn('[EMAIL] Resend error:', result.error);
    return { id: null, mode: 'preview_only' };
  }
  return { id: result.data?.id ?? null, mode: 'resend' };
}
