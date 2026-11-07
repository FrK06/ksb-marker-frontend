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

// ─── Modules (drives the module dropdown; values unchanged) ──────────────────
const MODULE_GROUPS = [
  {
    label: "Level 7 AI Data Specialist",
    modules: [
      { value: "DSP",  name: "Data Science Principles",              ksbs: 19 },
      { value: "MLCC", name: "Machine Learning & Cloud Computing",   ksbs: 11 },
      { value: "AIDI", name: "AI & Digital Innovation",              ksbs: 19 },
    ],
  },
  {
    label: "Level 5 Data Engineer",
    modules: [
      { value: "1.5", name: "Fundamentals of Data Engineering",               ksbs: 7 },
      { value: "2.3", name: "Data Storage and Management",                    ksbs: 6 },
      { value: "3.3", name: "Data Processing, Transformation, and ETL",       ksbs: 6 },
      { value: "4.3", name: "Planning a Data Engineering Product",            ksbs: 9 },
      { value: "5.3", name: "Data Engineering Product Development",           ksbs: 9 },
      { value: "6.3", name: "Data Operations",                                ksbs: 17 },
      { value: "7.3", name: "Emerging Technologies and Personal Development", ksbs: 7 },
    ],
  },
];
const ALL_MODULES = MODULE_GROUPS.flatMap(g => g.modules.map(m => ({ ...m, programme: g.label })));
const moduleInfo = (code) => ALL_MODULES.find(m => m.value === code);
const programmeFor = (code) => (L5_MODULES.includes(code) ? "Level 5 Data Engineer" : "Level 7 AI Data Specialist");

// ─── Design Tokens (light theme) ────────────────────────────────────────────
const T = {
  bg:          "#F4F6F9",
  surface:     "#FFFFFF",
  surface2:    "#F8FAFC",
  border:      "#E4E7EC",
  border2:     "#D0D5DD",
  text:        "#101828",
  textMid:     "#475467",
  textDim:     "#667085",
  textFaint:   "#98A2B3",

  brand:       "#1D4ED8",
  brandHover:  "#1E40AF",
  brandTint:   "#EEF3FF",
  brandBdr:    "#C7D7FE",
  ink:         "#0B1736",

  // Grade fills — validated as a set (CVD + normal-vision separation)
  meritFill:    "#6D28D9",
  passFill:     "#15803D",
  referralFill: "#DC2626",
  failedFill:   "#CA8A04",

  // Grade / status tints for pills and badges
  merit:       "#5B21B6", meritBg:    "#F4EFFF", meritBdr:    "#DDD0FB",
  pass:        "#166534", passBg:     "#ECFDF3", passBdr:     "#B7EBC8",
  referral:    "#B42318", referralBg: "#FEF3F2", referralBdr: "#FBCACA",
  gold:        "#854D0E", goldBg:     "#FEF9E7", goldBdr:     "#F3DC9C",
  info:        "#1D4ED8", infoBg:     "#EEF3FF", infoBdr:     "#C7D7FE",
};

const GRADE = {
  MERIT:    { color: T.merit,    bg: T.meritBg,    border: T.meritBdr,    fill: T.meritFill },
  PASS:     { color: T.pass,     bg: T.passBg,     border: T.passBdr,     fill: T.passFill },
  REFERRAL: { color: T.referral, bg: T.referralBg, border: T.referralBdr, fill: T.referralFill },
};
const FAILED_STYLE = { color: T.gold, bg: T.goldBg, border: T.goldBdr, fill: T.failedFill };

// Maps rating values (overall_evaluation + referencing) → colour set
const GOOD = { color: T.pass,     bg: T.passBg,     border: T.passBdr };
const OK   = { color: T.info,     bg: T.infoBg,     border: T.infoBdr };
const WARN = { color: T.gold,     bg: T.goldBg,     border: T.goldBdr };
const BAD  = { color: T.referral, bg: T.referralBg, border: T.referralBdr };
const RATING_COLORS = {
  STRONG: GOOD, HIGH: GOOD, EXCELLENT: GOOD, GOOD: GOOD, CONSISTENT: GOOD,
  ADEQUATE: OK, MOSTLY_CONSISTENT: OK,
  MIXED: WARN, MEDIUM: WARN,
  WEAK: BAD, LOW: BAD, POOR: BAD, MISSING: BAD, NONE: BAD, INCONSISTENT: BAD,
};

const FEEDBACK_TYPES = [
  { value: "tag_feedback",    label: "TAG Feedback Report" },
  { value: "formal_letter",   label: "Formal Feedback Letter" },
  { value: "developmental",   label: "Developmental Summary" },
  { value: "action_plan",     label: "Learner Action Plan" },
  { value: "brief_summary",   label: "Brief Assessment Summary" },
];

// "MOSTLY_CONSISTENT" → "Mostly consistent"
const prettyEnum = (v) => {
  if (!v) return "—";
  const s = String(v).replace(/_/g, " ").toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
};

const formatBytes = (n) => {
  if (!n && n !== 0) return "";
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
};

const css = `
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  body {
    background: ${T.bg};
    color: ${T.text};
    font-family: 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif;
    font-size: 14px;
    line-height: 1.55;
    -webkit-font-smoothing: antialiased;
  }

  ::selection { background: ${T.brandBdr}; color: ${T.text}; }
  input, select, button, textarea { font-family: inherit; font-size: inherit; color: inherit; }
  button { cursor: pointer; }
  :focus-visible { outline: 2px solid ${T.brand}; outline-offset: 2px; }

  .mono { font-family: 'JetBrains Mono', ui-monospace, monospace; }

  /* Brand */
  .brand { display: inline-flex; align-items: center; gap: 10px; }
  .wordmark { font-size: 19px; font-weight: 600; letter-spacing: -0.015em; color: ${T.text}; line-height: 1; white-space: nowrap; }
  .wordmark b { font-weight: 700; color: ${T.brand}; letter-spacing: 0; }
  .brand.inverse .wordmark { color: #fff; }
  .brand.inverse .wordmark b { color: #9DB8FF; }

  /* Buttons */
  .btn {
    display: inline-flex; align-items: center; justify-content: center; gap: 8px;
    padding: 10px 16px; border-radius: 8px; border: 1px solid transparent;
    font-size: 14px; font-weight: 600; line-height: 20px;
    transition: background 0.15s, border-color 0.15s, color 0.15s, box-shadow 0.15s;
    white-space: nowrap;
  }
  .btn:disabled { opacity: 0.45; cursor: not-allowed; }
  .btn-primary { background: ${T.brand}; color: #fff; box-shadow: 0 1px 2px rgba(16,24,40,0.08); }
  .btn-primary:hover:not(:disabled) { background: ${T.brandHover}; }
  .btn-secondary { background: ${T.surface}; color: ${T.text}; border-color: ${T.border2}; box-shadow: 0 1px 2px rgba(16,24,40,0.05); }
  .btn-secondary:hover:not(:disabled) { background: ${T.surface2}; border-color: ${T.textFaint}; }
  .btn-ghost { background: transparent; color: ${T.textMid}; padding: 8px 12px; }
  .btn-ghost:hover { background: ${T.surface2}; color: ${T.text}; }
  .btn-sm { padding: 7px 12px; font-size: 13px; }
  .btn-block { width: 100%; }
  .btn-success { border-color: ${T.passBdr}; color: ${T.pass}; background: ${T.passBg}; }

  .link-btn { background: none; border: none; color: ${T.brand}; font-weight: 500; font-size: 13px; padding: 0; }
  .link-btn:hover { text-decoration: underline; }

  /* Login */
  .login-wrap { min-height: 100vh; display: grid; grid-template-columns: minmax(360px, 5fr) 6fr; background: ${T.surface}; }

  .login-aside {
    background: #DCE7FF;
    background-image:
      radial-gradient(circle at 90% 6%, rgba(255,255,255,0.55), transparent 38%),
      radial-gradient(circle at 6% 98%, rgba(120,156,255,0.35), transparent 45%);
    border-right: 1px solid #D3E0FF;
    color: ${T.ink}; padding: 48px 56px;
    display: flex; flex-direction: column; justify-content: space-between; gap: 48px;
  }
  .login-headline { font-size: 32px; line-height: 1.2; font-weight: 600; letter-spacing: -0.02em; max-width: 440px; }
  .login-points { list-style: none; margin-top: 28px; display: grid; gap: 16px; max-width: 440px; }
  .login-points li { display: flex; gap: 12px; color: #344054; font-size: 15px; line-height: 1.5; }
  .login-points svg { flex-shrink: 0; margin-top: 2px; }
  .login-aside-foot { font-size: 13px; color: #475467; }

  .login-main { display: flex; align-items: center; justify-content: center; padding: 48px 24px; }
  .login-card { width: 100%; max-width: 380px; }
  .login-card h2 { font-size: 26px; font-weight: 600; letter-spacing: -0.02em; margin-bottom: 6px; }
  .login-card .lede { color: ${T.textMid}; margin-bottom: 28px; }
  .login-foot { margin-top: 24px; font-size: 13px; color: ${T.textDim}; display: flex; gap: 8px; align-items: center; }

  .field { margin-bottom: 18px; }
  .field-label { display: block; font-size: 13px; font-weight: 600; color: ${T.text}; margin-bottom: 6px; }
  .field-label .opt { color: ${T.textDim}; font-weight: 400; }

  .text-input, .select-input {
    width: 100%; padding: 10px 12px; background: ${T.surface};
    border: 1px solid ${T.border2}; border-radius: 8px; color: ${T.text};
    font-size: 14px; line-height: 20px; outline: none;
    box-shadow: 0 1px 2px rgba(16,24,40,0.05);
    transition: border-color 0.15s, box-shadow 0.15s;
  }
  .text-input::placeholder { color: ${T.textFaint}; }
  .text-input:focus, .select-input:focus { border-color: ${T.brand}; box-shadow: 0 0 0 4px ${T.brandTint}; }
  .upload-grid .select-input { height: 52px; }
  .select-input {
    appearance: none; cursor: pointer; padding-right: 36px;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5l5 5 5-5' stroke='%23667085' stroke-width='1.6' fill='none' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
    background-repeat: no-repeat; background-position: right 12px center;
  }

  .alert {
    display: flex; gap: 10px; align-items: flex-start;
    padding: 10px 12px; border-radius: 8px; border: 1px solid; font-size: 13px; line-height: 1.5;
  }
  .alert-error { background: ${T.referralBg}; border-color: ${T.referralBdr}; color: ${T.referral}; }
  .alert-warn  { background: ${T.goldBg}; border-color: ${T.goldBdr}; color: ${T.gold}; }
  .alert svg { flex-shrink: 0; margin-top: 1px; }

  /* Header */
  .header { background: ${T.surface}; border-bottom: 1px solid ${T.border}; position: sticky; top: 0; z-index: 100; }
  .header-inner { max-width: 1040px; margin: 0 auto; padding: 0 24px; height: 64px; display: flex; align-items: center; justify-content: space-between; gap: 16px; }
  .header-left { display: flex; align-items: center; gap: 14px; min-width: 0; }
  .header-divider { width: 1px; height: 22px; background: ${T.border}; }
  .header-tag { font-size: 13px; color: ${T.textDim}; white-space: nowrap; }
  .header-right { display: flex; align-items: center; gap: 8px; min-width: 0; }
  .user-chip { display: flex; align-items: center; gap: 8px; min-width: 0; padding-right: 4px; }
  .avatar {
    width: 30px; height: 30px; border-radius: 50%; flex-shrink: 0;
    background: ${T.brandTint}; color: ${T.brand}; border: 1px solid ${T.brandBdr};
    display: flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 600;
  }
  .header-email { font-size: 13px; color: ${T.textMid}; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  /* Layout */
  .main { max-width: 1040px; margin: 0 auto; padding: 32px 24px 24px; }
  .page-head { margin-bottom: 20px; }
  .page-head h1 { font-size: 24px; font-weight: 600; letter-spacing: -0.02em; }
  .page-head p { color: ${T.textMid}; margin-top: 4px; max-width: 680px; }

  .card {
    background: ${T.surface}; border: 1px solid ${T.border}; border-radius: 12px;
    box-shadow: 0 1px 2px rgba(16,24,40,0.04), 0 1px 3px rgba(16,24,40,0.03);
    margin-bottom: 20px;
  }
  .card-head { padding: 18px 24px; border-bottom: 1px solid ${T.border}; display: flex; align-items: center; justify-content: space-between; gap: 16px; }
  .card-title { font-size: 16px; font-weight: 600; letter-spacing: -0.01em; }
  .card-sub { font-size: 13px; color: ${T.textDim}; margin-top: 2px; }
  .card-body { padding: 24px; }

  .eyebrow { font-size: 12px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: ${T.textDim}; }

  /* Upload */
  .upload-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }

  .dropzone {
    border: 1.5px dashed ${T.border2}; border-radius: 10px; background: ${T.surface2};
    padding: 7px 12px; height: 52px; cursor: pointer;
    display: flex; align-items: center; gap: 12px;
    transition: border-color 0.15s, background 0.15s;
    width: 100%; text-align: left;
  }
  .dropzone:hover, .dropzone.dragging { border-color: ${T.brand}; background: ${T.brandTint}; }
  .dropzone.has-file { border-style: solid; border-color: ${T.brandBdr}; background: ${T.brandTint}; }
  .dz-icon {
    width: 34px; height: 34px; border-radius: 8px; flex-shrink: 0;
    background: ${T.surface}; border: 1px solid ${T.border};
    display: flex; align-items: center; justify-content: center; color: ${T.brand};
  }
  .dz-main, .dz-sub, .dz-file { display: block; }
  .dz-main { font-size: 14px; font-weight: 500; color: ${T.text}; line-height: 1.3; }
  .dz-main .accent { color: ${T.brand}; font-weight: 600; }
  .dz-sub { font-size: 12px; color: ${T.textDim}; margin-top: 1px; line-height: 1.35; }
  .dz-file { font-size: 14px; font-weight: 600; color: ${T.text}; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .dz-text { min-width: 0; flex: 1; }

  .run-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-top: 20px; flex-wrap: wrap; }
  .run-hint { font-size: 13px; color: ${T.textDim}; }

  .progress-box { margin-top: 16px; padding: 14px 16px; border-radius: 10px; background: ${T.brandTint}; border: 1px solid ${T.brandBdr}; }
  .progress-top { display: flex; justify-content: space-between; align-items: center; gap: 12px; font-size: 13px; color: ${T.text}; }
  .progress-top b { font-weight: 600; }
  .progress-time { font-family: 'JetBrains Mono', monospace; font-size: 13px; color: ${T.brand}; font-weight: 600; }
  .progress-track { margin-top: 10px; height: 6px; border-radius: 999px; background: #D9E4FF; overflow: hidden; position: relative; }
  .progress-bar { position: absolute; top: 0; bottom: 0; width: 35%; border-radius: 999px; background: ${T.brand}; animation: indeterminate 1.6s ease-in-out infinite; }
  @keyframes indeterminate { 0% { left: -35%; } 100% { left: 100%; } }

  /* Pills */
  .pill {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 3px 10px; border-radius: 999px; border: 1px solid;
    font-size: 12px; font-weight: 600; letter-spacing: 0.01em; white-space: nowrap; line-height: 18px;
  }
  .pill .dot { width: 6px; height: 6px; border-radius: 50%; }
  .pill-lg { font-size: 18px; padding: 8px 20px; gap: 10px; letter-spacing: 0.02em; }
  .pill-lg .dot { width: 9px; height: 9px; }

  /* Verdict */
  .verdict-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; padding: 24px 24px 0; }
  .verdict-title { font-size: 22px; font-weight: 600; letter-spacing: -0.02em; margin-top: 4px; }
  .verdict-meta { font-size: 13px; color: ${T.textDim}; margin-top: 4px; display: flex; flex-wrap: wrap; gap: 4px 10px; }
  .verdict-meta span + span::before { content: '·'; margin-right: 10px; color: ${T.textFaint}; }
  .verdict-rec { text-align: right; flex-shrink: 0; }
  .verdict-rec .eyebrow { margin-bottom: 8px; }

  .tiles { display: grid; gap: 12px; padding: 24px 24px 0; }
  .tile { border: 1px solid ${T.border}; border-radius: 10px; padding: 14px 16px; background: ${T.surface}; }
  .tile-label { display: flex; align-items: center; gap: 8px; font-size: 13px; color: ${T.textMid}; font-weight: 500; }
  .tile-swatch { width: 10px; height: 10px; border-radius: 3px; flex-shrink: 0; }
  .tile-value { font-size: 30px; font-weight: 600; letter-spacing: -0.02em; margin-top: 6px; line-height: 1.1; color: ${T.text}; }
  .tile-value small { font-size: 14px; font-weight: 500; color: ${T.textDim}; letter-spacing: 0; margin-left: 6px; }

  .dist { padding: 16px 24px 0; }
  .dist-bar { display: flex; gap: 2px; height: 28px; }
  .dist-seg {
    border-radius: 4px; min-width: 6px; display: flex; align-items: center;
    padding: 0 8px; font-size: 12px; font-weight: 600; overflow: hidden; white-space: nowrap;
    transition: filter 0.15s;
  }
  .dist-seg:hover, .dist-seg:focus-visible { filter: brightness(1.08); }
  .dist-caption { font-size: 12px; color: ${T.textDim}; margin-top: 8px; }

  .verdict-foot { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 16px 24px; margin-top: 24px; border-top: 1px solid ${T.border}; background: ${T.surface2}; border-radius: 0 0 12px 12px; flex-wrap: wrap; }
  .hitl-note { display: flex; gap: 8px; align-items: flex-start; font-size: 13px; color: ${T.textMid}; max-width: 520px; }
  .hitl-note svg { flex-shrink: 0; margin-top: 2px; color: ${T.brand}; }
  .download-bar { display: flex; gap: 8px; flex-wrap: wrap; }

  /* Overall evaluation */
  .ratings { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 24px; }
  .rating { border: 1px solid ${T.border}; border-radius: 10px; padding: 12px 14px; display: flex; flex-direction: column; gap: 8px; align-items: flex-start; }
  .rating-label { font-size: 13px; color: ${T.textMid}; font-weight: 500; }

  .prose-label { font-size: 13px; font-weight: 600; color: ${T.text}; margin-bottom: 6px; }
  .prose { font-size: 15px; line-height: 1.65; color: ${T.text}; margin-bottom: 20px; }
  .prose-mid { font-size: 14px; line-height: 1.65; color: ${T.textMid}; margin-bottom: 20px; }

  .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; padding-top: 20px; border-top: 1px solid ${T.border}; }
  .list-head { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 600; margin-bottom: 10px; }
  .icon-list { list-style: none; display: grid; gap: 10px; }
  .icon-list li { display: flex; gap: 10px; font-size: 14px; line-height: 1.55; color: ${T.textMid}; }
  .icon-dot { width: 20px; height: 20px; border-radius: 50%; flex-shrink: 0; display: flex; align-items: center; justify-content: center; margin-top: 1px; }

  /* Referencing */
  .facts { display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px; margin-bottom: 20px; }
  .fact { background: ${T.surface2}; border: 1px solid ${T.border}; border-radius: 10px; padding: 10px 12px; }
  .fact-label { font-size: 12px; color: ${T.textDim}; }
  .fact-value { font-size: 15px; font-weight: 600; margin-top: 2px; color: ${T.text}; }

  /* KSB rows */
  .ksb-list { padding: 8px; }
  .ksb-row { border-radius: 8px; }
  .ksb-row + .ksb-row { border-top: 1px solid ${T.border}; }
  .ksb-row.open { background: ${T.surface2}; border-top-color: transparent; }
  .ksb-row.open + .ksb-row { border-top-color: transparent; }
  .ksb-header {
    width: 100%; display: flex; align-items: center; gap: 14px; padding: 12px 14px;
    background: none; border: none; text-align: left; border-radius: 8px;
  }
  .ksb-header:hover { background: ${T.surface2}; }
  .ksb-code {
    font-family: 'JetBrains Mono', monospace; font-size: 12px; font-weight: 600; color: ${T.textMid};
    background: ${T.surface2}; border: 1px solid ${T.border}; border-radius: 6px;
    min-width: 48px; text-align: center; padding: 2px 6px; flex-shrink: 0;
  }
  .ksb-row.open .ksb-code { background: ${T.surface}; }
  .ksb-title { font-size: 14px; color: ${T.text}; flex: 1; font-weight: 500; }
  .ksb-conf { font-size: 12px; color: ${T.textDim}; white-space: nowrap; }
  .ksb-chevron { color: ${T.textFaint}; transition: transform 0.15s; flex-shrink: 0; display: flex; }

  .ksb-body { padding: 4px 16px 20px 76px; }
  .ksb-rationale { font-size: 14px; color: ${T.textMid}; line-height: 1.65; margin-bottom: 14px; max-width: 760px; }
  .criteria-row { display: flex; gap: 8px; margin-bottom: 4px; flex-wrap: wrap; }
  .sub-label { font-size: 13px; font-weight: 600; margin: 16px 0 8px; color: ${T.text}; display: flex; align-items: center; gap: 8px; }
  .sub-label .bar { width: 3px; height: 14px; border-radius: 2px; }
  .bullets { list-style: none; display: grid; gap: 6px; }
  .bullets li { font-size: 14px; color: ${T.textMid}; padding-left: 16px; position: relative; line-height: 1.55; }
  .bullets li::before { content: ''; position: absolute; left: 2px; top: 9px; width: 5px; height: 5px; border-radius: 50%; background: ${T.textFaint}; }
  .evidence-item {
    font-size: 13px; color: ${T.textMid}; line-height: 1.55; font-style: italic;
    background: ${T.surface}; border: 1px solid ${T.border}; border-left: 3px solid ${T.brandBdr};
    border-radius: 6px; padding: 8px 12px; margin-bottom: 6px;
  }
  .error-detail { font-family: 'JetBrains Mono', monospace; font-size: 12px; color: ${T.textMid}; background: ${T.surface}; border: 1px solid ${T.border}; border-radius: 6px; padding: 8px 12px; }

  /* Feedback */
  .feedback-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px; }
  .feedback-textarea {
    width: 100%; background: ${T.surface}; border: 1px solid ${T.border2}; border-radius: 10px;
    color: ${T.text}; font-size: 14px; line-height: 1.75; padding: 16px; resize: vertical; outline: none; min-height: 300px;
    transition: border-color 0.15s, box-shadow 0.15s;
  }
  .feedback-textarea:focus { border-color: ${T.brand}; box-shadow: 0 0 0 4px ${T.brandTint}; }
  .feedback-out-head { display: flex; justify-content: space-between; align-items: center; margin: 20px 0 8px; gap: 12px; }
  .hint { font-size: 12px; color: ${T.textDim}; margin-top: 6px; }

  /* Footer */
  .footer { max-width: 1040px; margin: 0 auto; padding: 8px 24px 40px; font-size: 12px; color: ${T.textFaint}; display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; }

  /* Spinners */
  .spinner {
    width: 15px; height: 15px; border: 2px solid rgba(255,255,255,0.35); border-top-color: #fff;
    border-radius: 50%; animation: spin 0.7s linear infinite; display: inline-block; flex-shrink: 0;
  }
  .spinner-brand { border-color: ${T.brandBdr}; border-top-color: ${T.brand}; }
  @keyframes spin { to { transform: rotate(360deg); } }

  /* Responsive */
  @media (max-width: 900px) {
    .login-wrap { grid-template-columns: 1fr; }
    .login-aside { padding: 32px 24px; gap: 24px; }
    .login-headline { font-size: 24px; }
    .login-points { display: none; }
    .facts { grid-template-columns: repeat(2, 1fr); }
  }
  @media (max-width: 720px) {
    .upload-grid, .feedback-grid, .two-col, .ratings { grid-template-columns: 1fr; }
    .header-tag, .header-divider, .header-email { display: none; }
    .verdict-top { flex-direction: column; }
    .verdict-meta { flex-direction: column; gap: 2px; }
    .verdict-meta span + span::before { content: none; }
    .verdict-rec { text-align: left; }
    .tiles { grid-template-columns: repeat(2, 1fr) !important; }
    .ksb-body { padding-left: 16px; }
    .ksb-conf { display: none; }
    .main { padding: 24px 16px; }
    .card-body { padding: 18px; }
  }

  @media print {
    .no-print, .upload-card, .download-bar, .header-right, .feedback-panel { display: none !important; }
    body { background: white !important; }
    .header { position: static; }
    .card { box-shadow: none !important; }
    .tile, .rating, .fact, .ksb-row, .icon-list li, .dist { break-inside: avoid; }
    .card-head { break-after: avoid; }
    .ksb-chevron { display: none; }
    * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .two-col { grid-template-columns: 1fr 1fr; }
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

// ─── Icons (inline, stroke = currentColor) ───────────────────────────────────

const Icon = {
  Check: (p) => (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true" {...p}>
      <path d="M2.5 6.2l2.3 2.3 4.7-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  Cross: (p) => (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true" {...p}>
      <path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  ),
  Arrow: (p) => (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true" {...p}>
      <path d="M2.5 6h7M6.5 3l3 3-3 3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  Chevron: (p) => (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" {...p}>
      <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  Upload: (p) => (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true" {...p}>
      <path d="M10 13V3.5M6 7.5l4-4 4 4M3.5 13v2.5a1 1 0 001 1h11a1 1 0 001-1V13" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  File: (p) => (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true" {...p}>
      <path d="M11.5 2.5H5.5a1 1 0 00-1 1v13a1 1 0 001 1h9a1 1 0 001-1V6.5l-4-4z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M11.5 2.5v4h4M7.5 10.5h5M7.5 13.5h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  ),
  Download: (p) => (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" {...p}>
      <path d="M8 2.5v8M4.5 7L8 10.5 11.5 7M3 13h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  Print: (p) => (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" {...p}>
      <path d="M4.5 6V2.5h7V6M4.5 11.5H3a1 1 0 01-1-1V7a1 1 0 011-1h10a1 1 0 011 1v3.5a1 1 0 01-1 1h-1.5M4.5 9.5h7v4h-7z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  ),
  Info: (p) => (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" {...p}>
      <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.5" />
      <path d="M8 7.2v3.6M8 5.1v.1" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  ),
  Alert: (p) => (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" {...p}>
      <path d="M8 2.2l6.2 11H1.8L8 2.2z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M8 6.5v3M8 11.4v.1" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  ),
  Sparkle: (p) => (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" {...p}>
      <path d="M8 1.8l1.4 3.8 3.8 1.4-3.8 1.4L8 12.2 6.6 8.4 2.8 7l3.8-1.4L8 1.8zM12.5 11l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6.6-1.4z" fill="currentColor" />
    </svg>
  ),
  Copy: (p) => (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true" {...p}>
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M10.5 5.5V3.5a1 1 0 00-1-1h-6a1 1 0 00-1 1v6a1 1 0 001 1h2" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  ),
  Lock: (p) => (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true" {...p}>
      <rect x="3" y="7" width="10" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M5.5 7V5a2.5 2.5 0 015 0v2" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  ),
  Folder: (p) => (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true" {...p}>
      <path d="M2 4.5a1 1 0 011-1h3.2l1.5 1.5H13a1 1 0 011 1v6.5a1 1 0 01-1 1H3a1 1 0 01-1-1v-8z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  ),
};

// ─── Brand ───────────────────────────────────────────────────────────────────

function Logo({ size = 28, inverse = false }) {
  const tile = inverse ? "#FFFFFF" : T.brand;
  const mark = inverse ? T.ink : "#FFFFFF";
  return (
    <span className={`brand${inverse ? " inverse" : ""}`}>
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill={tile} />
        <path d="M8.5 10.5h10M8.5 16h7M8.5 21.5h4.5" stroke={mark} strokeWidth="2.3" strokeLinecap="round" opacity="0.9" />
        <path d="M17.5 21l3 3 5-6.5" stroke={inverse ? T.brand : "#9DB8FF"} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </svg>
      <span className="wordmark"><b>KSB</b> Marker</span>
    </span>
  );
}

// ─── Small building blocks ───────────────────────────────────────────────────

function Pill({ style, children, large = false, dot = true }) {
  return (
    <span
      className={`pill${large ? " pill-lg" : ""}`}
      style={{ color: style.color, background: style.bg, borderColor: style.border }}
    >
      {dot && <span className="dot" style={{ background: style.fill || style.color }} />}
      {children}
    </span>
  );
}

function RatingPill({ value }) {
  const colours = RATING_COLORS[value] || { color: T.textMid, bg: T.surface2, border: T.border };
  return <Pill style={colours}>{prettyEnum(value)}</Pill>;
}

// ─── Grade summary: stat tiles + segmented distribution bar ─────────────────

function GradeSummary({ summary }) {
  const failed = summary.failed || 0;
  const parts = [
    { key: "merit",    label: "Merit",         value: summary.merit    || 0, fill: T.meritFill,    ink: "#FFFFFF" },
    { key: "pass",     label: "Pass",          value: summary.pass     || 0, fill: T.passFill,     ink: "#FFFFFF" },
    { key: "referral", label: "Referral",      value: summary.referral || 0, fill: T.referralFill, ink: "#FFFFFF" },
    ...(failed > 0 ? [{ key: "failed", label: "Not evaluated", value: failed, fill: T.failedFill, ink: "#0B0B0B" }] : []),
  ];
  const total = summary.total || parts.reduce((s, p) => s + p.value, 0);
  const pct = (v) => (total ? Math.round((v / total) * 100) : 0);
  const visible = parts.filter(p => p.value > 0);
  const ariaLabel = `Grade distribution across ${total} KSBs: ` +
    parts.map(p => `${p.label} ${p.value} (${pct(p.value)}%)`).join(", ");

  return (
    <>
      <div className="tiles" style={{ gridTemplateColumns: `repeat(${parts.length + 1}, 1fr)` }}>
        <div className="tile">
          <div className="tile-label">KSBs assessed</div>
          <div className="tile-value">{total}</div>
        </div>
        {parts.map(p => (
          <div className="tile" key={p.key}>
            <div className="tile-label"><span className="tile-swatch" style={{ background: p.fill }} />{p.label}</div>
            <div className="tile-value">{p.value}<small>{pct(p.value)}%</small></div>
          </div>
        ))}
      </div>

      {total > 0 && (
        <div className="dist">
          <div className="dist-bar" role="img" aria-label={ariaLabel}>
            {visible.map(p => {
              const share = pct(p.value);
              return (
                <div
                  key={p.key}
                  className="dist-seg"
                  tabIndex={0}
                  title={`${p.label}: ${p.value} of ${total} KSBs (${share}%)`}
                  aria-label={`${p.label}: ${p.value} of ${total} KSBs (${share}%)`}
                  style={{ flexGrow: p.value, flexBasis: 0, background: p.fill, color: p.ink }}
                >
                  {share >= 9 ? `${share}%` : ""}
                </div>
              );
            })}
          </div>
          <div className="dist-caption">Share of KSBs by grade</div>
        </div>
      )}
    </>
  );
}

// ─── Overall Evaluation Panel ─────────────────────────────────────────────────

function OverallEvaluation({ evaluation }) {
  if (!evaluation) return null;

  const hasStrengths = evaluation.report_strengths?.length > 0;
  const hasImprovements = evaluation.priority_improvements?.length > 0;

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <div className="card-title">Overall evaluation</div>
          <div className="card-sub">A holistic view of the report across all KSBs</div>
        </div>
      </div>
      <div className="card-body">
        <div className="ratings">
          <div className="rating"><span className="rating-label">Coherence</span><RatingPill value={evaluation.coherence_rating} /></div>
          <div className="rating"><span className="rating-label">Evidence quality</span><RatingPill value={evaluation.evidence_quality_rating} /></div>
          <div className="rating"><span className="rating-label">Confidence in recommendation</span><RatingPill value={evaluation.confidence_in_recommendation} /></div>
        </div>

        {evaluation.overall_summary && (
          <>
            <div className="prose-label">Summary</div>
            <p className="prose">{evaluation.overall_summary}</p>
          </>
        )}

        {evaluation.overall_rationale && (
          <>
            <div className="prose-label">Rationale</div>
            <p className="prose-mid">{evaluation.overall_rationale}</p>
          </>
        )}

        {(hasStrengths || hasImprovements) && (
          <div className="two-col">
            {hasStrengths && (
              <div>
                <div className="list-head">Report strengths</div>
                <ul className="icon-list">
                  {evaluation.report_strengths.map((s, i) => (
                    <li key={i}>
                      <span className="icon-dot" style={{ background: T.passBg, color: T.pass }}><Icon.Check /></span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {hasImprovements && (
              <div>
                <div className="list-head">Priority improvements</div>
                <ul className="icon-list">
                  {evaluation.priority_improvements.map((s, i) => (
                    <li key={i}>
                      <span className="icon-dot" style={{ background: T.goldBg, color: T.gold }}><Icon.Arrow /></span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

// ─── Referencing check (already returned by the backend; now displayed) ──────

function ReferencingPanel({ referencing }) {
  if (!referencing) return null;
  const failed = referencing.evaluation_status === "failed";
  const issues = (referencing.issues || []).filter(Boolean);

  return (
    <section className="card">
      <div className="card-head">
        <div>
          <div className="card-title">Referencing check</div>
          <div className="card-sub">Harvard style, in-text citations and source quality</div>
        </div>
        {!failed && <RatingPill value={referencing.overall_rating} />}
      </div>
      <div className="card-body">
        {failed ? (
          <div className="alert alert-warn">
            <Icon.Alert />
            <span>The referencing check could not be completed for this report. Re-run the assessment to retry it.</span>
          </div>
        ) : (
          <>
            <div className="facts">
              <div className="fact"><div className="fact-label">Harvard style</div><div className="fact-value">{referencing.harvard_style_used ? "Yes" : "No"}</div></div>
              <div className="fact"><div className="fact-label">In-text citations</div><div className="fact-value">{referencing.in_text_citation_count ?? "—"}</div></div>
              <div className="fact"><div className="fact-label">Reference list entries</div><div className="fact-value">{referencing.reference_list_count ?? "—"}</div></div>
              <div className="fact"><div className="fact-label">Source quality</div><div className="fact-value">{prettyEnum(referencing.source_quality)}</div></div>
              <div className="fact"><div className="fact-label">Consistency</div><div className="fact-value">{prettyEnum(referencing.consistency)}</div></div>
            </div>
            {referencing.summary && <p className="prose-mid" style={{ marginBottom: issues.length ? 16 : 0 }}>{referencing.summary}</p>}
            {issues.length > 0 && (
              <>
                <div className="prose-label">Issues found</div>
                <ul className="bullets">{issues.map((s, i) => <li key={i}>{s}</li>)}</ul>
              </>
            )}
          </>
        )}
      </div>
    </section>
  );
}

// ─── KSB Row ─────────────────────────────────────────────────────────────────

function CriteriaTag({ label, met, metStyle }) {
  const s = met ? metStyle : { color: T.textMid, bg: T.surface, border: T.border2 };
  return (
    <span className="pill" style={{ color: s.color, background: s.bg, borderColor: s.border }}>
      {met ? <Icon.Check /> : <Icon.Cross />}
      {label} criteria {met ? "met" : "not met"}
    </span>
  );
}

function KSBRow({ result }) {
  const [open, setOpen] = useState(false);
  const status = result.evaluation_status || "completed";
  const isFailed = status === "failed";

  // Failed KSBs render with a distinct amber "not evaluated" style, never as a REFERRAL
  const g = isFailed ? FAILED_STYLE : (GRADE[result.grade] || GRADE.REFERRAL);
  const badgeText = isFailed ? "Not evaluated" : prettyEnum(result.grade);

  return (
    <div className={`ksb-row${open ? " open" : ""}`}>
      <button className="ksb-header" onClick={() => setOpen(o => !o)} aria-expanded={open}>
        <span className="ksb-code">{result.ksb_code}</span>
        <span className="ksb-title">{result.ksb_title}</span>
        {!isFailed && result.confidence && <span className="ksb-conf">{prettyEnum(result.confidence)} confidence</span>}
        <Pill style={g}>{badgeText}</Pill>
        <span className="ksb-chevron" style={{ transform: open ? "rotate(180deg)" : "none" }}><Icon.Chevron /></span>
      </button>

      {open && (
        <div className="ksb-body">
          {isFailed ? (
            <>
              <div className="alert alert-warn" style={{ marginBottom: 12 }}>
                <Icon.Alert />
                <span>This KSB could not be evaluated: the grading model did not return a valid response. Re-run the assessment to retry this KSB.</span>
              </div>
              {result.evaluation_error && (
                <>
                  <div className="sub-label">Error detail</div>
                  <div className="error-detail">{result.evaluation_error}</div>
                </>
              )}
            </>
          ) : (
            <>
              <p className="ksb-rationale">{result.rationale}</p>

              <div className="criteria-row">
                <CriteriaTag label="Pass" met={result.pass_criteria_met} metStyle={GRADE.PASS} />
                <CriteriaTag label="Merit" met={result.merit_criteria_met} metStyle={GRADE.MERIT} />
              </div>

              {result.strengths?.length > 0 && <>
                <div className="sub-label"><span className="bar" style={{ background: T.passFill }} />Strengths</div>
                <ul className="bullets">{result.strengths.map((s,i) => <li key={i}>{s}</li>)}</ul>
              </>}

              {result.improvements?.length > 0 && <>
                <div className="sub-label"><span className="bar" style={{ background: T.failedFill }} />Areas for development</div>
                <ul className="bullets">{result.improvements.map((s,i) => <li key={i}>{s}</li>)}</ul>
              </>}

              {result.evidence?.length > 0 && <>
                <div className="sub-label"><span className="bar" style={{ background: T.brand }} />Evidence from the report</div>
                {result.evidence.map((e,i) => <div key={i} className="evidence-item">“{e}”</div>)}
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
    <section className="card feedback-panel">
      <div className="card-head">
        <div>
          <div className="card-title">Learner feedback</div>
          <div className="card-sub">Draft feedback from these results in one of five formats, then review and edit it before sending</div>
        </div>
      </div>
      <div className="card-body">
        <div className="feedback-grid">
          <div>
            <label className="field-label" htmlFor="fb-type">Feedback type</label>
            <select id="fb-type" className="select-input" value={feedbackType} onChange={e => setFeedbackType(e.target.value)}>
              {FEEDBACK_TYPES.map(t => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="fb-name">Learner name <span className="opt">(optional)</span></label>
            <input
              id="fb-name"
              className="text-input"
              type="text"
              placeholder="e.g. Jane Smith"
              value={learnerName}
              onChange={e => setLearnerName(e.target.value)}
            />
          </div>
        </div>

        <button className="btn btn-primary" onClick={handleGenerate} disabled={loading}>
          {loading ? <><span className="spinner" /> Generating…</> : <><Icon.Sparkle /> Generate feedback</>}
        </button>

        {error && <div className="alert alert-error" style={{ marginTop: 12 }}><Icon.Alert /><span>{error}</span></div>}

        {feedback && (
          <div>
            <div className="feedback-out-head">
              <span className="prose-label" style={{ margin: 0 }}>Generated feedback</span>
              <button className={`btn btn-secondary btn-sm${copied ? " btn-success" : ""}`} onClick={handleCopy}>
                {copied ? <><Icon.Check /> Copied</> : <><Icon.Copy /> Copy to clipboard</>}
              </button>
            </div>
            <textarea
              className="feedback-textarea"
              value={feedback}
              onChange={e => setFeedback(e.target.value)}
              spellCheck={false}
            />
            <div className="hint">You can edit the text above before copying.</div>
          </div>
        )}
      </div>
    </section>
  );
}

// ─── Assessment progress (while the sync /assess call is running) ────────────

function AssessProgress({ startedAt, ksbCount, progress }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const secs = Math.max(0, Math.floor((now - startedAt) / 1000));
  const mmss = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;

  return (
    <div className="progress-box" role="status" aria-live="polite">
      <div className="progress-top">
        <span>
          <b>{progress || "Assessing…"}</b>{" "}
          {ksbCount ? <>Grading {ksbCount} KSBs against the rubric, then checking referencing and writing the overall evaluation.</> : null}
        </span>
        <span className="progress-time">{mmss}</span>
      </div>
      <div className="progress-track"><div className="progress-bar" /></div>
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
      setError("Sign-in failed. Check your email and password.");
      setLoading(false);
    }
  };

  const points = [
    "Grades every KSB against the programme rubric, citing evidence from the learner's report",
    "Checks Harvard referencing and gives an overall recommendation with a confidence rating",
    "Drafts learner feedback in five formats, ready for the coach to review and send",
  ];

  return (
    <div className="login-wrap">
      <aside className="login-aside">
        <Logo size={32} />
        <div>
          <h1 className="login-headline">AI-assisted coursework assessment for apprenticeship programmes</h1>
          <ul className="login-points">
            {points.map((p, i) => (
              <li key={i}>
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <circle cx="10" cy="10" r="10" fill="#FFFFFF" />
                  <path d="M6 10.3l2.6 2.6L14 7.4" stroke={T.brand} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="login-aside-foot">Level 7 AI Data Specialist · Level 5 Data Engineer</div>
      </aside>

      <main className="login-main">
        <form className="login-card" onSubmit={handleLogin}>
          <h2>Sign in</h2>
          <p className="lede">Welcome back. Sign in with your staff account.</p>

          {error && <div className="alert alert-error" style={{ marginBottom: 18 }}><Icon.Alert /><span>{error}</span></div>}

          <div className="field">
            <label className="field-label" htmlFor="email">Email</label>
            <input id="email" className="text-input" type="email" autoComplete="username" value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="name@organisation.ac.uk" />
          </div>

          <div className="field" style={{ marginBottom: 24 }}>
            <label className="field-label" htmlFor="password">Password</label>
            <input id="password" className="text-input" type="password" autoComplete="current-password" value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••••" />
          </div>

          <button type="submit" className="btn btn-primary btn-block" disabled={loading || !email || !password}>
            {loading ? <><span className="spinner" /> Signing in…</> : "Sign in"}
          </button>

          <div className="login-foot"><Icon.Lock /> Access is restricted to authorised staff.</div>
        </form>
      </main>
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
  const [resultMeta, setResultMeta] = useState(null);
  const [error, setError] = useState("");
  const [startedAt, setStartedAt] = useState(0);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef();
  const jsonRef = useRef();
  const resultsRef = useRef();

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, u => { setUser(u); setAuthLoading(false); });
    return unsub;
  }, []);

  // Bring the verdict into view when a result arrives
  useEffect(() => {
    if (results && resultsRef.current) {
      resultsRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [results]);

  async function handleAssess() {
    if (!file) return;
    setLoading(true); setError(""); setResults(null);
    setStartedAt(Date.now());
    setProgress("Uploading report…");
    const form = new FormData();
    form.append("file", file);
    form.append("module", module);
    try {
      setProgress("Assessing…");
      const res = await fetch(`${apiUrlFor(module)}/assess`, { method:"POST", body:form });
      if (!res.ok) { const e = await res.json(); throw new Error(e.detail || "Assessment failed"); }
      setResults(await res.json());
      setResultMeta({ fileName: file.name, at: new Date(), source: "live" });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false); setProgress("");
    }
  }

  // Re-open a previously exported JSON result (no API call)
  function handleOpenSaved(e) {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!data || !Array.isArray(data.results) || !data.summary) throw new Error("bad shape");
        setError("");
        setResults(data);
        setResultMeta({ fileName: f.name, at: null, source: "saved" });
      } catch {
        setError("That file isn't a saved assessment. Choose a JSON file exported from this tool.");
      }
    };
    reader.readAsText(f);
  }

  function pickFile(f) {
    if (!f) return;
    setFile(f);
  }

  function onDrop(e) {
    e.preventDefault();
    setDragging(false);
    if (loading) return;
    const f = e.dataTransfer.files && e.dataTransfer.files[0];
    if (!f) return;
    if (!/\.(pdf|docx)$/i.test(f.name)) { setError("Please choose a PDF or Word (.docx) file."); return; }
    setError("");
    pickFile(f);
  }

  if (authLoading) return (
    <>
      <style>{css}</style>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"center", height:"100vh", background:T.bg }}>
        <span className="spinner spinner-brand" style={{ width:22, height:22 }} />
      </div>
    </>
  );

  if (!user) return <><style>{css}</style><LoginScreen /></>;

  const g = results ? (GRADE[results.overall_recommendation] || GRADE.REFERRAL) : null;
  const selected = moduleInfo(module);
  const initial = (user.email || "?").charAt(0).toUpperCase();
  const resultsModule = results ? moduleInfo(results.module) : null;

  return (
    <>
      <style>{css}</style>

      <header className="header">
        <div className="header-inner">
          <div className="header-left">
            <Logo size={28} />
            <span className="header-divider" />
            <span className="header-tag">Coursework assessment</span>
          </div>
          <div className="header-right">
            <div className="user-chip" title={user.email}>
              <span className="avatar">{initial}</span>
              <span className="header-email">{user.email}</span>
            </div>
            <button className="btn btn-ghost btn-sm signout-btn" onClick={() => signOut(auth)}>Sign out</button>
          </div>
        </div>
      </header>

      <main className="main">

        <div className="page-head no-print">
          <h1>Assess a submission</h1>
          <p>Upload a learner's report and choose the module. Each KSB is graded against the rubric, with feedback drafted for the coach to review.</p>
        </div>

        {/* Upload */}
        <section className="card upload-card">
          <div className="card-head">
            <div>
              <div className="card-title">New assessment</div>
              <div className="card-sub">Level 7 and Level 5 modules supported</div>
            </div>
            <button className="link-btn" onClick={() => jsonRef.current.click()} disabled={loading}>
              <span style={{ display:"inline-flex", alignItems:"center", gap:6 }}><Icon.Folder /> Open a saved result</span>
            </button>
            <input ref={jsonRef} type="file" accept=".json,application/json" onChange={handleOpenSaved} style={{ display:"none" }} />
          </div>
          <div className="card-body">
            <div className="upload-grid">
              <div>
                <label className="field-label" htmlFor="module">Module</label>
                <select id="module" className="select-input" value={module} onChange={e => setModule(e.target.value)} disabled={loading}>
                  {MODULE_GROUPS.map(grp => (
                    <optgroup key={grp.label} label={grp.label}>
                      {grp.modules.map(m => (
                        <option key={m.value} value={m.value}>{m.value} — {m.name} ({m.ksbs} KSBs)</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
              <div>
                <span className="field-label">Learner report</span>
                <button
                  type="button"
                  className={`dropzone${file ? " has-file" : ""}${dragging ? " dragging" : ""}`}
                  onClick={() => !loading && fileRef.current.click()}
                  onDragOver={e => { e.preventDefault(); setDragging(true); }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={onDrop}
                >
                  <span className="dz-icon">{file ? <Icon.File /> : <Icon.Upload />}</span>
                  {file ? (
                    <span className="dz-text">
                      <span className="dz-file">{file.name}</span>
                      <span className="dz-sub">{formatBytes(file.size)} · click to choose a different file</span>
                    </span>
                  ) : (
                    <span className="dz-text">
                      <span className="dz-main"><span className="accent">Choose a file</span> or drag it here</span>
                      <span className="dz-sub">PDF or Word (.docx)</span>
                    </span>
                  )}
                </button>
                <input ref={fileRef} type="file" accept=".pdf,.docx"
                  onChange={e => pickFile(e.target.files[0])} style={{ display:"none" }} />
              </div>
            </div>

            {error && <div className="alert alert-error" style={{ marginTop: 16 }}><Icon.Alert /><span>{error}</span></div>}

            {loading ? (
              <AssessProgress startedAt={startedAt} ksbCount={selected?.ksbs} progress={progress} />
            ) : (
              <div className="run-row">
                <span className="run-hint">
                  {selected ? `${selected.ksbs} KSBs will be graded · usually takes 2–3 minutes` : ""}
                </span>
                <button className="btn btn-primary run-btn" onClick={handleAssess} disabled={!file || loading}>
                  Run assessment
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Results */}
        {results && (<>

          {/* Verdict + grade distribution */}
          <section className="card verdict" ref={resultsRef} style={{ scrollMarginTop: 84 }}>
            <div className="verdict-top">
              <div>
                <div className="eyebrow">{resultMeta?.source === "saved" ? "Saved assessment" : "Assessment complete"}</div>
                <h2 className="verdict-title">{results.module_name}</h2>
                <div className="verdict-meta">
                  <span>{resultsModule ? resultsModule.programme : programmeFor(results.module)}</span>
                  {resultMeta?.fileName && <span>{resultMeta.fileName}</span>}
                  {resultMeta?.at && <span>{resultMeta.at.toLocaleString("en-GB", { day:"numeric", month:"short", year:"numeric", hour:"2-digit", minute:"2-digit" })}</span>}
                </div>
              </div>
              <div className="verdict-rec">
                <div className="eyebrow">Overall recommendation</div>
                <Pill style={g} large>{prettyEnum(results.overall_recommendation)}</Pill>
              </div>
            </div>

            <GradeSummary summary={results.summary} />

            <div className="verdict-foot">
              <div className="hitl-note">
                <Icon.Info />
                <span>AI-generated recommendation. The coach reviews and confirms every grade before it is shared with the learner.</span>
              </div>
              <div className="download-bar">
                <button className="btn btn-secondary btn-sm" onClick={() => downloadCSV(results)}><Icon.Download /> CSV</button>
                <button className="btn btn-secondary btn-sm" onClick={() => downloadJSON(results)}><Icon.Download /> JSON</button>
                <button className="btn btn-secondary btn-sm" onClick={() => window.print()}><Icon.Print /> Print / PDF</button>
              </div>
            </div>
          </section>

          {/* Holistic overall evaluation */}
          <OverallEvaluation evaluation={results.overall_evaluation} />

          {/* Referencing */}
          <ReferencingPanel referencing={results.referencing} />

          {/* Feedback generator */}
          <FeedbackPanel results={results} />

          {/* KSB breakdown */}
          <section className="card">
            <div className="card-head">
              <div>
                <div className="card-title">KSB breakdown</div>
                <div className="card-sub">{results.results.length} criteria · select a row to see the rationale and evidence</div>
              </div>
            </div>
            <div className="ksb-list">
              {results.results.map(r => <KSBRow key={r.ksb_code} result={r} />)}
            </div>
          </section>

        </>)}
      </main>

      <footer className="footer no-print">
        <span>KSB Marker · AI-assisted coursework assessment</span>
        <span>Designed and built by Dario Di Nuzzo</span>
      </footer>
    </>
  );
}
