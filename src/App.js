import { useState, useRef, useEffect } from "react";
import { auth } from "./firebase";
import { signInWithEmailAndPassword, signOut, onAuthStateChanged } from "firebase/auth";

// ─── API Routing ─────────────────────────────────────────────────────────────
// Two backend services: L7 (DSP/MLCC/AIDI) and L5 Data Engineer (1.5–7.3).
// The selected module determines which service handles the request.
const L7_API_URL = "https://kb-chatbot-api-937599122816.europe-west2.run.app";
const L5_API_URL = "https://kb-chatbot-api-l5-937599122816.europe-west2.run.app";

const L5_MODULES = ["1.5", "2.3", "3.3", "4.3", "5.3", "6.3", "7.3"];
const apiUrlFor = (moduleCode) => (L5_MODULES.includes(moduleCode) ? L5_API_URL : L7_API_URL);

// ─── Design Tokens ───────────────────────────────────────────────────────────
const T = {
  bg:          "#0d0f12",
  surface:     "#13171e",
  surface2:    "#1a1f28",
  border:      "#242a35",
  border2:     "#2e3645",
  accent:      "#3b82f6",
  accentDim:   "#1e3a5f",
  text:        "#e8eaf0",
  textMid:     "#8892a4",
  textDim:     "#4f5a6e",
  merit:       "#3b82f6",
  meritBg:     "#0f2342",
  meritBdr:    "#1e3a5f",
  pass:        "#10b981",
  passBg:      "#052e1c",
  passBdr:     "#0a4a2e",
  referral:    "#ef4444",
  referralBg:  "#2d0d0d",
  referralBdr: "#4a1515",
  gold:        "#f59e0b",
  goldBg:      "#1c1506",
  goldBdr:     "#3d2e0a",
};

const GRADE = {
  MERIT:    { color: T.merit,    bg: T.meritBg,    border: T.meritBdr },
  PASS:     { color: T.pass,     bg: T.passBg,     border: T.passBdr },
  REFERRAL: { color: T.referral, bg: T.referralBg, border: T.referralBdr },
};

// Maps overall_evaluation rating values → colour set
const RATING_COLORS = {
  STRONG:   { color: T.pass,     bg: T.passBg,     border: T.passBdr },
  ADEQUATE: { color: T.accent,   bg: T.meritBg,    border: T.meritBdr },
  MIXED:    { color: T.gold,     bg: T.goldBg,     border: T.goldBdr },
  WEAK:     { color: T.referral, bg: T.referralBg, border: T.referralBdr },
  HIGH:     { color: T.pass,     bg: T.passBg,     border: T.passBdr },
  MEDIUM:   { color: T.gold,     bg: T.goldBg,     border: T.goldBdr },
  LOW:      { color: T.referral, bg: T.referralBg, border: T.referralBdr },
};

const FEEDBACK_TYPES = [
  { value: "tag_feedback",    label: "TAG Feedback Report" },
  { value: "formal_letter",   label: "Formal Feedback Letter" },
  { value: "developmental",   label: "Developmental Summary" },
  { value: "action_plan",     label: "Learner Action Plan" },
  { value: "brief_summary",   label: "Brief Assessment Summary" },
];

const css = `
  @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@300;400;500;600&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  body {
    background: ${T.bg};
    color: ${T.text};
    font-family: 'IBM Plex Sans', sans-serif;
    font-size: 14px;
    line-height: 1.6;
    -webkit-font-smoothing: antialiased;
  }

  ::selection { background: ${T.accentDim}; color: ${T.text}; }
  ::-webkit-scrollbar { width: 4px; }
  ::-webkit-scrollbar-track { background: ${T.bg}; }
  ::-webkit-scrollbar-thumb { background: ${T.border2}; border-radius: 2px; }

  input, select, button, textarea { font-family: 'IBM Plex Sans', sans-serif; }

  .mono { font-family: 'IBM Plex Mono', monospace; }

  /* Login */
  .login-wrap {
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    background: ${T.bg};
    background-image:
      linear-gradient(rgba(59,130,246,0.03) 1px, transparent 1px),
      linear-gradient(90deg, rgba(59,130,246,0.03) 1px, transparent 1px);
    background-size: 40px 40px;
  }

  .login-card {
    width: 380px;
    background: ${T.surface};
    border: 1px solid ${T.border};
    padding: 40px;
    position: relative;
  }

  .login-card::before {
    content: '';
    position: absolute;
    top: 0; left: 0; right: 0;
    height: 2px;
    background: ${T.accent};
  }

  .login-label {
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: ${T.textMid};
    display: block;
    margin-bottom: 6px;
  }

  .login-input {
    width: 100%;
    padding: 10px 12px;
    background: ${T.bg};
    border: 1px solid ${T.border2};
    color: ${T.text};
    font-size: 14px;
    outline: none;
    transition: border-color 0.15s;
  }

  .login-input:focus { border-color: ${T.accent}; }

  .login-btn {
    width: 100%;
    padding: 11px;
    background: ${T.accent};
    color: #fff;
    border: none;
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    cursor: pointer;
    transition: opacity 0.15s;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }

  .login-btn:hover:not(:disabled) { opacity: 0.88; }
  .login-btn:disabled { opacity: 0.4; cursor: default; }

  .login-error {
    padding: 9px 12px;
    background: ${T.referralBg};
    border: 1px solid ${T.referralBdr};
    color: #f87171;
    font-size: 13px;
    margin-bottom: 16px;
    font-family: 'IBM Plex Mono', monospace;
  }

  /* Header */
  .header {
    background: ${T.surface};
    border-bottom: 1px solid ${T.border};
    padding: 0 32px;
    height: 52px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    position: sticky;
    top: 0;
    z-index: 100;
  }

  .header-left { display: flex; align-items: center; gap: 12px; }

  .header-logo {
    width: 6px; height: 6px;
    background: ${T.accent};
    border-radius: 50%;
    box-shadow: 0 0 8px ${T.accent};
  }

  .header-title {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.05em;
    color: ${T.text};
  }

  .header-divider { width: 1px; height: 20px; background: ${T.border2}; }

  .header-tag {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 11px;
    color: ${T.textDim};
    letter-spacing: 0.04em;
  }

  .header-right { display: flex; align-items: center; gap: 16px; }

  .header-email {
    font-size: 12px;
    color: ${T.textMid};
    font-family: 'IBM Plex Mono', monospace;
  }

  .signout-btn {
    padding: 5px 12px;
    background: transparent;
    border: 1px solid ${T.border2};
    color: ${T.textMid};
    font-size: 11px;
    font-weight: 500;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    cursor: pointer;
    transition: all 0.15s;
  }

  .signout-btn:hover { border-color: ${T.accent}; color: ${T.accent}; }

  /* Main layout */
  .main { max-width: 860px; margin: 0 auto; padding: 40px 24px; }

  /* Panel */
  .panel { background: ${T.surface}; border: 1px solid ${T.border}; margin-bottom: 20px; }

  .panel-header {
    padding: 14px 20px;
    border-bottom: 1px solid ${T.border};
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .panel-label {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: ${T.textMid};
  }

  .panel-body { padding: 20px; }

  /* Form */
  .field-label {
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: ${T.textMid};
    display: block;
    margin-bottom: 8px;
  }

  .select-input {
    width: 100%;
    padding: 9px 12px;
    background: ${T.bg};
    border: 1px solid ${T.border2};
    color: ${T.text};
    font-size: 14px;
    outline: none;
    cursor: pointer;
    appearance: none;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M0 0l5 6 5-6z' fill='%234f5a6e'/%3E%3C/svg%3E");
    background-repeat: no-repeat;
    background-position: right 12px center;
    transition: border-color 0.15s;
  }

  .select-input:focus { border-color: ${T.accent}; }

  .text-input {
    width: 100%;
    padding: 9px 12px;
    background: ${T.bg};
    border: 1px solid ${T.border2};
    color: ${T.text};
    font-size: 14px;
    outline: none;
    transition: border-color 0.15s;
  }

  .text-input:focus { border-color: ${T.accent}; }
  .text-input::placeholder { color: ${T.textDim}; }

  .dropzone {
    border: 1px dashed ${T.border2};
    padding: 9px 12px;
    cursor: pointer;
    transition: all 0.15s;
    background: ${T.bg};
    display: flex;
    align-items: center;
    min-height: 40px;
  }

  .dropzone:hover, .dropzone.active { border-color: ${T.accent}; }
  .dropzone-text { font-size: 13px; color: ${T.textDim}; }
  .dropzone-file { font-family: 'IBM Plex Mono', monospace; font-size: 12px; color: ${T.accent}; }

  .run-btn {
    width: 100%;
    margin-top: 16px;
    padding: 11px;
    background: ${T.accent};
    color: #fff;
    border: none;
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    cursor: pointer;
    transition: opacity 0.15s;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }

  .run-btn:hover:not(:disabled) { opacity: 0.88; }
  .run-btn:disabled { opacity: 0.35; cursor: default; }

  .error-box {
    margin-top: 12px;
    padding: 10px 14px;
    background: ${T.referralBg};
    border: 1px solid ${T.referralBdr};
    color: #f87171;
    font-size: 13px;
    font-family: 'IBM Plex Mono', monospace;
  }

  /* Results */
  .overall-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 20px;
    background: ${T.surface};
    border: 1px solid ${T.border};
    margin-bottom: 20px;
  }

  .overall-label {
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: ${T.textMid};
  }

  .overall-module {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 16px;
    font-weight: 600;
    color: ${T.text};
    margin-top: 2px;
  }

  .grade-badge {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.08em;
    padding: 6px 18px;
    border: 1px solid;
  }

  .stats-row {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 1px;
    background: ${T.border};
    border: 1px solid ${T.border};
    margin-bottom: 20px;
  }

  .stat-cell { background: ${T.surface}; padding: 20px; text-align: center; }

  .stat-value {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 28px;
    font-weight: 600;
    line-height: 1;
    margin-bottom: 6px;
  }

  .stat-label {
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: ${T.textDim};
  }

  .download-bar { display: flex; gap: 8px; padding: 16px 20px; }

  .dl-btn {
    flex: 1;
    padding: 8px;
    background: transparent;
    border: 1px solid ${T.border2};
    color: ${T.textMid};
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    cursor: pointer;
    transition: all 0.15s;
    font-family: 'IBM Plex Mono', monospace;
  }

  .dl-btn:hover { border-color: ${T.accent}; color: ${T.accent}; }

  .section-header {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: ${T.textDim};
    margin-bottom: 8px;
    padding-bottom: 8px;
    border-bottom: 1px solid ${T.border};
  }

  /* KSB rows */
  .ksb-row { border: 1px solid ${T.border}; margin-bottom: 4px; }
  .ksb-row:hover { border-color: ${T.border2}; }

  .ksb-header {
    padding: 12px 16px;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 12px;
    background: ${T.surface};
    user-select: none;
  }

  .ksb-code {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 12px;
    font-weight: 600;
    color: ${T.textMid};
    min-width: 60px;
  }

  .ksb-title { font-size: 13px; color: ${T.text}; flex: 1; }
  .ksb-chevron { font-size: 10px; color: ${T.textDim}; transition: transform 0.15s; }

  .ksb-body {
    padding: 16px;
    border-top: 1px solid ${T.border};
    background: ${T.bg};
  }

  .ksb-rationale { font-size: 13px; color: ${T.textMid}; line-height: 1.7; margin-bottom: 12px; }

  .criteria-row { display: flex; gap: 8px; margin-bottom: 12px; flex-wrap: wrap; }

  .criteria-tag {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 11px;
    font-weight: 500;
    padding: 3px 10px;
    border: 1px solid;
    letter-spacing: 0.04em;
  }

  .sub-label {
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    margin-bottom: 6px;
    margin-top: 12px;
  }

  .bullet { font-size: 13px; color: ${T.textMid}; padding: 3px 0 3px 16px; position: relative; line-height: 1.6; }
  .bullet::before { content: '—'; position: absolute; left: 0; color: ${T.textDim}; font-family: 'IBM Plex Mono', monospace; }

  .evidence-item {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 11px;
    color: ${T.textMid};
    background: ${T.surface};
    border: 1px solid ${T.border};
    padding: 6px 10px;
    margin-bottom: 4px;
    line-height: 1.5;
  }

  /* Overall Evaluation */
  .eval-ratings-row {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 12px;
    margin-bottom: 20px;
  }

  .eval-rating-cell {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .eval-rating-label {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: ${T.textDim};
  }

  .eval-rating-badge {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.08em;
    padding: 8px 14px;
    border: 1px solid;
    text-align: center;
  }

  .eval-prose {
    font-size: 13px;
    color: ${T.text};
    line-height: 1.7;
    margin-bottom: 16px;
  }

  .eval-prose-mid {
    font-size: 13px;
    color: ${T.textMid};
    line-height: 1.7;
    margin-bottom: 16px;
  }

  .eval-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 24px;
    padding-top: 12px;
    border-top: 1px solid ${T.border};
  }

  /* Feedback panel */
  .feedback-panel {
    background: ${T.surface};
    border: 1px solid ${T.goldBdr};
    margin-bottom: 20px;
    position: relative;
  }

  .feedback-panel::before {
    content: '';
    position: absolute;
    top: 0; left: 0; right: 0;
    height: 2px;
    background: ${T.gold};
  }

  .feedback-textarea {
    width: 100%;
    background: ${T.bg};
    border: 1px solid ${T.border2};
    color: ${T.text};
    font-size: 13px;
    font-family: 'IBM Plex Sans', sans-serif;
    line-height: 1.8;
    padding: 14px;
    resize: vertical;
    outline: none;
    min-height: 280px;
    transition: border-color 0.15s;
  }

  .feedback-textarea:focus { border-color: ${T.gold}; }

  .generate-btn {
    padding: 9px 20px;
    background: ${T.gold};
    color: #000;
    border: none;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    cursor: pointer;
    transition: opacity 0.15s;
    display: flex;
    align-items: center;
    gap: 8px;
    font-family: 'IBM Plex Mono', monospace;
  }

  .generate-btn:hover:not(:disabled) { opacity: 0.85; }
  .generate-btn:disabled { opacity: 0.4; cursor: default; }

  .copy-btn {
    padding: 9px 20px;
    background: transparent;
    border: 1px solid ${T.goldBdr};
    color: ${T.gold};
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    cursor: pointer;
    transition: all 0.15s;
    font-family: 'IBM Plex Mono', monospace;
  }

  .copy-btn:hover { background: ${T.goldBg}; }
  .copy-btn.copied { border-color: ${T.pass}; color: ${T.pass}; }

  /* Spinner */
  .spinner {
    width: 13px; height: 13px;
    border: 2px solid rgba(255,255,255,0.2);
    border-top-color: #fff;
    border-radius: 50%;
    animation: spin 0.7s linear infinite;
    display: inline-block;
    flex-shrink: 0;
  }

  .spinner-dark {
    width: 13px; height: 13px;
    border: 2px solid rgba(0,0,0,0.2);
    border-top-color: #000;
    border-radius: 50%;
    animation: spin 0.7s linear infinite;
    display: inline-block;
    flex-shrink: 0;
  }

  @keyframes spin { to { transform: rotate(360deg); } }

  @media print {
    .upload-card, .download-bar, .signout-btn, .header-right, .feedback-panel { display: none !important; }
    body { background: white !important; color: black !important; }
    * { box-shadow: none !important; }
    .eval-grid { grid-template-columns: 1fr 1fr; }
  }
`;

// ─── Helpers ─────────────────────────────────────────────────────────────────

function downloadJSON(results) {
  const blob = new Blob([JSON.stringify(results, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ksb_${results.module}_${new Date().toISOString().slice(0,10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function downloadCSV(results) {
  const rows = [["KSB Code","KSB Title","Grade","Confidence","Pass Met","Merit Met","Rationale","Strengths","Improvements"]];
  for (const r of results.results) {
    if (r.evaluation_status === "failed") {
      rows.push([r.ksb_code, r.ksb_title, "FAILED", "—", "No", "No",
        `Evaluation failed: ${r.evaluation_error || "unknown error"}`, "", ""]);
    } else {
      rows.push([r.ksb_code, r.ksb_title, r.grade, r.confidence,
        r.pass_criteria_met?"Yes":"No", r.merit_criteria_met?"Yes":"No",
        r.rationale, (r.strengths||[]).join(" | "), (r.improvements||[]).join(" | ")]);
    }
  }
  rows.push([],["Overall", results.overall_recommendation],
    ["Merit", results.summary.merit],["Pass", results.summary.pass],
    ["Referral", results.summary.referral],
    ["Failed", results.summary.failed || 0]);

  if (results.overall_evaluation) {
    const e = results.overall_evaluation;
    rows.push([]);
    rows.push(["Overall Summary", e.overall_summary || ""]);
    rows.push(["Overall Rationale", e.overall_rationale || ""]);
    rows.push(["Coherence Rating", e.coherence_rating || ""]);
    rows.push(["Evidence Quality Rating", e.evidence_quality_rating || ""]);
    rows.push(["Confidence in Recommendation", e.confidence_in_recommendation || ""]);
    rows.push(["Report Strengths", (e.report_strengths || []).join(" | ")]);
    rows.push(["Priority Improvements", (e.priority_improvements || []).join(" | ")]);
  }

  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g,'""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type:"text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ksb_${results.module}_${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── Overall Evaluation Panel ─────────────────────────────────────────────────

function RatingCell({ label, value }) {
  const colours = RATING_COLORS[value] || { color: T.textMid, bg: T.surface, border: T.border };
  return (
    <div className="eval-rating-cell">
      <span className="eval-rating-label">{label}</span>
      <span
        className="eval-rating-badge"
        style={{ color: colours.color, borderColor: colours.border, background: colours.bg }}
      >
        {value || "—"}
      </span>
    </div>
  );
}

function OverallEvaluation({ evaluation }) {
  if (!evaluation) return null;

  const hasStrengths = evaluation.report_strengths?.length > 0;
  const hasImprovements = evaluation.priority_improvements?.length > 0;

  return (
    <div className="panel">
      <div className="panel-header">
        <span className="panel-label">Overall Evaluation</span>
      </div>
      <div className="panel-body">

        {/* Three rating badges */}
        <div className="eval-ratings-row">
          <RatingCell label="Coherence"        value={evaluation.coherence_rating} />
          <RatingCell label="Evidence Quality" value={evaluation.evidence_quality_rating} />
          <RatingCell label="Confidence"       value={evaluation.confidence_in_recommendation} />
        </div>

        {/* Summary */}
        {evaluation.overall_summary && (
          <>
            <div className="sub-label" style={{ color: T.textMid, marginTop: 0 }}>Summary</div>
            <p className="eval-prose">{evaluation.overall_summary}</p>
          </>
        )}

        {/* Rationale */}
        {evaluation.overall_rationale && (
          <>
            <div className="sub-label" style={{ color: T.textMid, marginTop: 0 }}>Rationale</div>
            <p className="eval-prose-mid">{evaluation.overall_rationale}</p>
          </>
        )}

        {/* Strengths + Priority Improvements */}
        {(hasStrengths || hasImprovements) && (
          <div className="eval-grid">
            {hasStrengths && (
              <div>
                <div className="sub-label" style={{ color: T.pass, marginTop: 0 }}>Report Strengths</div>
                {evaluation.report_strengths.map((s, i) => (
                  <div key={i} className="bullet">{s}</div>
                ))}
              </div>
            )}
            {hasImprovements && (
              <div>
                <div className="sub-label" style={{ color: T.referral, marginTop: 0 }}>Priority Improvements</div>
                {evaluation.priority_improvements.map((s, i) => (
                  <div key={i} className="bullet">{s}</div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── KSB Row ─────────────────────────────────────────────────────────────────

function KSBRow({ result }) {
  const [open, setOpen] = useState(false);
  const status = result.evaluation_status || "completed";
  const isFailed = status === "failed";

  // Failed KSBs render with a distinct gold/warning style, not red REFERRAL
  const g = isFailed
    ? { color: T.gold, bg: T.goldBg, border: T.goldBdr }
    : (GRADE[result.grade] || GRADE.REFERRAL);

  const badgeText = isFailed ? "EVAL FAILED" : result.grade;

  return (
    <div className="ksb-row">
      <div className="ksb-header" onClick={() => setOpen(o => !o)}>
        <span className="ksb-code">{result.ksb_code}</span>
        <span className="ksb-title">{result.ksb_title}</span>
        <span className="grade-badge" style={{ color:g.color, borderColor:g.border, background:g.bg }}>
          {badgeText}
        </span>
        <span className="ksb-chevron" style={{ transform: open?"rotate(180deg)":"none" }}>▼</span>
      </div>

      {open && (
        <div className="ksb-body">
          {isFailed ? (
            <>
              <p className="ksb-rationale" style={{ color: T.gold }}>
                This KSB could not be evaluated. The grading model did not return a valid response.
                Please re-run the assessment to retry this KSB.
              </p>
              {result.evaluation_error && (
                <>
                  <div className="sub-label" style={{ color: T.textDim }}>Error Detail</div>
                  <div className="evidence-item" style={{ color: T.textMid }}>
                    {result.evaluation_error}
                  </div>
                </>
              )}
            </>
          ) : (
            <>
              <p className="ksb-rationale">{result.rationale}</p>

              <div className="criteria-row">
                <span className="criteria-tag" style={{
                  color: result.pass_criteria_met ? T.pass : T.referral,
                  borderColor: result.pass_criteria_met ? T.passBdr : T.referralBdr,
                  background: result.pass_criteria_met ? T.passBg : T.referralBg,
                }}>PASS {result.pass_criteria_met ? "✓" : "✗"}</span>
                <span className="criteria-tag" style={{
                  color: result.merit_criteria_met ? T.merit : T.referral,
                  borderColor: result.merit_criteria_met ? T.meritBdr : T.referralBdr,
                  background: result.merit_criteria_met ? T.meritBg : T.referralBg,
                }}>MERIT {result.merit_criteria_met ? "✓" : "✗"}</span>
                <span className="criteria-tag mono" style={{ color:T.textDim, borderColor:T.border, background:T.surface }}>
                  CONF: {result.confidence}
                </span>
              </div>

              {result.strengths?.length > 0 && <>
                <div className="sub-label" style={{ color:T.pass }}>Strengths</div>
                {result.strengths.map((s,i) => <div key={i} className="bullet">{s}</div>)}
              </>}

              {result.improvements?.length > 0 && <>
                <div className="sub-label" style={{ color:T.referral }}>Areas for Development</div>
                {result.improvements.map((s,i) => <div key={i} className="bullet">{s}</div>)}
              </>}

              {result.evidence?.length > 0 && <>
                <div className="sub-label" style={{ color:T.accent }}>Evidence</div>
                {result.evidence.map((e,i) => <div key={i} className="evidence-item">"{e}"</div>)}
              </>}
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Feedback Panel ───────────────────────────────────────────────────────────

function FeedbackPanel({ results }) {
  const [feedbackType, setFeedbackType] = useState("tag_feedback");
  const [learnerName, setLearnerName] = useState("");
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const handleGenerate = async () => {
    setLoading(true);
    setError("");
    setFeedback("");
    try {
      const res = await fetch(`${apiUrlFor(results.module)}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          results,
          feedback_type: feedbackType,
          learner_name: learnerName.trim() || "the learner",
        }),
      });
      if (!res.ok) {
        const e = await res.json();
        throw new Error(e.detail || "Feedback generation failed");
      }
      const data = await res.json();
      setFeedback(data.feedback);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(feedback);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="feedback-panel">
      <div className="panel-header">
        <span className="panel-label" style={{ color: T.gold }}>✦ Learner Feedback Generator</span>
        <span style={{ fontSize: 11, color: T.textDim, fontFamily: "'IBM Plex Mono', monospace" }}>
          Built with Love by Dario Di Nuzzo
        </span>
      </div>
      <div className="panel-body">
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
          <div>
            <label className="field-label">Feedback Type</label>
            <select className="select-input" value={feedbackType} onChange={e => setFeedbackType(e.target.value)}>
              {FEEDBACK_TYPES.map(t => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label">Learner Name <span style={{ color: T.textDim, fontWeight: 400, textTransform: "none", letterSpacing: 0 }}>(optional)</span></label>
            <input
              className="text-input"
              type="text"
              placeholder="e.g. Jane Smith"
              value={learnerName}
              onChange={e => setLearnerName(e.target.value)}
            />
          </div>
        </div>

        <button className="generate-btn" onClick={handleGenerate} disabled={loading}>
          {loading ? <><span className="spinner-dark" /> Generating...</> : "✦ Generate Feedback"}
        </button>

        {error && <div className="error-box" style={{ marginTop: 12 }}>{error}</div>}

        {feedback && (
          <div style={{ marginTop: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <span style={{ fontSize: 11, color: T.textDim, fontFamily: "'IBM Plex Mono', monospace", letterSpacing: "0.08em", textTransform: "uppercase" }}>
                Generated Feedback
              </span>
              <button className={`copy-btn${copied ? " copied" : ""}`} onClick={handleCopy}>
                {copied ? "✓ Copied!" : "Copy to Clipboard"}
              </button>
            </div>
            <textarea
              className="feedback-textarea"
              value={feedback}
              onChange={e => setFeedback(e.target.value)}
              spellCheck={false}
            />
            <div style={{ fontSize: 11, color: T.textDim, marginTop: 6 }}>
              You can edit the text above before copying.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Login Screen ─────────────────────────────────────────────────────────────

function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError(""); setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch {
      setError("Authentication failed. Check your credentials.");
      setLoading(false);
    }
  };

  return (
    <div className="login-wrap">
      <div className="login-card">
        <div style={{ marginBottom:32 }}>
          <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:20 }}>
            <div className="header-logo" />
            <span className="mono" style={{ fontSize:12, letterSpacing:"0.08em", color:T.textMid }}>
              KSB // MARKER
            </span>
          </div>
          <div style={{ fontSize:20, fontWeight:600, color:T.text, marginBottom:4 }}>Sign In</div>
          <div style={{ fontSize:13, color:T.textDim }}>Authorised personnel only</div>
        </div>

        {error && <div className="login-error">{error}</div>}

        <div style={{ marginBottom:14 }}>
          <label className="login-label">Email</label>
          <input className="login-input" type="email" value={email}
            onChange={e => setEmail(e.target.value)}
            onKeyDown={e => e.key === "Enter" && handleLogin(e)}
            placeholder="name@organisation.ac.uk" />
        </div>

        <div style={{ marginBottom:24 }}>
          <label className="login-label">Password</label>
          <input className="login-input" type="password" value={password}
            onChange={e => setPassword(e.target.value)}
            onKeyDown={e => e.key === "Enter" && handleLogin(e)}
            placeholder="••••••••" />
        </div>

        <button className="login-btn" onClick={handleLogin} disabled={loading || !email || !password}>
          {loading ? <><span className="spinner" /> Authenticating...</> : "Sign In"}
        </button>
      </div>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [module, setModule] = useState("DSP");
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState("");
  const [results, setResults] = useState(null);
  const [error, setError] = useState("");
  const fileRef = useRef();

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, u => { setUser(u); setAuthLoading(false); });
    return unsub;
  }, []);

  async function handleAssess() {
    if (!file) return;
    setLoading(true); setError(""); setResults(null);
    setProgress("Extracting document...");
    const form = new FormData();
    form.append("file", file);
    form.append("module", module);
    try {
      setProgress("Grading this may take 2–3 minutes...");
      const res = await fetch(`${apiUrlFor(module)}/assess`, { method:"POST", body:form });
      if (!res.ok) { const e = await res.json(); throw new Error(e.detail || "Assessment failed"); }
      setResults(await res.json());
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false); setProgress("");
    }
  }

  if (authLoading) return (
    <>
      <style>{css}</style>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"center", height:"100vh", background:T.bg }}>
        <div className="spinner" style={{ width:20, height:20 }} />
      </div>
    </>
  );

  if (!user) return <><style>{css}</style><LoginScreen /></>;

  const g = results ? (GRADE[results.overall_recommendation] || GRADE.REFERRAL) : null;

  return (
    <>
      <style>{css}</style>

      <header className="header">
        <div className="header-left">
          <div className="header-logo" />
          <span className="header-title">KSB MARKER</span>
          <div className="header-divider" />
          <span className="header-tag">COURSEWORK ASSESSMENT SYSTEM</span>
        </div>
        <div className="header-right">
          <span className="header-email">{user.email}</span>
          <button className="signout-btn" onClick={() => signOut(auth)}>Sign Out</button>
        </div>
      </header>

      <main className="main">

        {/* Upload */}
        <div className="panel upload-card">
          <div className="panel-header">
            <span className="panel-label">New Assessment</span>
          </div>
          <div className="panel-body">
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
              <div>
                <label className="field-label">Module</label>
                <select className="select-input" value={module} onChange={e => setModule(e.target.value)}>
                  <optgroup label="L7 AI Data Specialist">
                    <option value="DSP">DSP — Data Science Principles (19 KSBs)</option>
                    <option value="MLCC">MLCC — Machine Learning &amp; Cloud Computing (11 KSBs)</option>
                    <option value="AIDI">AIDI — AI &amp; Digital Innovation (19 KSBs)</option>
                  </optgroup>
                  <optgroup label="L5 Data Engineer">
                    <option value="1.5">1.5 — Fundamentals of Data Engineering (7 KSBs)</option>
                    <option value="2.3">2.3 — Data Storage and Management (6 KSBs)</option>
                    <option value="3.3">3.3 — Data Processing, Transformation, and ETL (6 KSBs)</option>
                    <option value="4.3">4.3 — Planning a Data Engineering Product (9 KSBs)</option>
                    <option value="5.3">5.3 — Data Engineering Product Development (9 KSBs)</option>
                    <option value="6.3">6.3 — Data Operations (17 KSBs)</option>
                    <option value="7.3">7.3 — Emerging Technologies and Personal Development (7 KSBs)</option>
                  </optgroup>
                </select>
              </div>
              <div>
                <label className="field-label">Document</label>
                <div className={`dropzone${file ? " active" : ""}`} onClick={() => fileRef.current.click()}>
                  {file
                    ? <span className="dropzone-file">{file.name}</span>
                    : <span className="dropzone-text">Click to select PDF or DOCX</span>
                  }
                  <input ref={fileRef} type="file" accept=".pdf,.docx"
                    onChange={e => setFile(e.target.files[0])} style={{ display:"none" }} />
                </div>
              </div>
            </div>

            {error && <div className="error-box">{error}</div>}

            <button className="run-btn" onClick={handleAssess} disabled={!file || loading}>
              {loading
                ? <><span className="spinner" />{progress || "Processing..."}</>
                : "Run Assessment"
              }
            </button>
          </div>
        </div>

        {/* Results */}
        {results && (<>

          {/* Overall verdict */}
          <div className="overall-row">
            <div>
              <div className="overall-label">Assessment Complete</div>
              <div className="overall-module">{results.module_name}</div>
            </div>
            <div style={{ textAlign:"right" }}>
              <div className="overall-label" style={{ marginBottom:6 }}>Overall Recommendation</div>
              <span className="grade-badge" style={{ color:g.color, borderColor:g.border, background:g.bg, fontSize:16, padding:"8px 24px" }}>
                {results.overall_recommendation}
              </span>
            </div>
          </div>

{/* 1. Stats */}
          <div className="stats-row" style={{
            gridTemplateColumns: results.summary.failed > 0 ? "repeat(5, 1fr)" : "repeat(4, 1fr)"
          }}>
            {[
              { label:"Total KSBs", value:results.summary.total,    color:T.text },
              { label:"Merit",      value:results.summary.merit,     color:T.merit },
              { label:"Pass",       value:results.summary.pass,      color:T.pass },
              { label:"Referral",   value:results.summary.referral,  color:T.referral },
              ...(results.summary.failed > 0
                ? [{ label:"Failed", value:results.summary.failed, color:T.gold }]
                : []
              ),
            ].map(s => (
              <div key={s.label} className="stat-cell">
                <div className="stat-value" style={{ color:s.color }}>{s.value}</div>
                <div className="stat-label">{s.label}</div>
              </div>
            ))}
          </div>

          {/* 2. Holistic Overall Evaluation */}
          <OverallEvaluation evaluation={results.overall_evaluation} />

          {/* 3. Feedback Generator */}
          <FeedbackPanel results={results} />

          {/* 4. Downloads */}
          <div className="panel" style={{ marginBottom:20 }}>
            <div className="download-bar">
              <button className="dl-btn" onClick={() => downloadCSV(results)}>↓ Export CSV</button>
              <button className="dl-btn" onClick={() => downloadJSON(results)}>↓ Export JSON</button>
              <button className="dl-btn" onClick={() => window.print()}>↓ Print / PDF</button>
            </div>
          </div>

          {/* KSB breakdown */}
          <div className="section-header">KSB Breakdown — {results.results.length} items</div>
          {results.results.map(r => <KSBRow key={r.ksb_code} result={r} />)}

        </>)}
      </main>
    </>
  );
}