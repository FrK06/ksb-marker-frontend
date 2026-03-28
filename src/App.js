import { useState, useRef } from "react";

const API_URL = "https://kb-chatbot-api-937599122816.europe-west2.run.app";

const GRADE_COLORS = {
  MERIT: { bg: "#3b82f6", light: "#eff6ff", border: "#bfdbfe" },
  PASS: { bg: "#10b981", light: "#f0fdf4", border: "#bbf7d0" },
  REFERRAL: { bg: "#ef4444", light: "#fef2f2", border: "#fecaca" },
};

function GradeBadge({ grade }) {
  const c = GRADE_COLORS[grade] || { bg: "#6b7280", light: "#f9fafb", border: "#e5e7eb" };
  return (
    <span style={{ background: c.bg, color: "#fff", padding: "3px 12px", borderRadius: 20, fontSize: 13, fontWeight: 700 }}>
      {grade}
    </span>
  );
}

function StatCard({ label, value, color }) {
  return (
    <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 12, padding: "16px 20px", textAlign: "center", flex: 1 }}>
      <div style={{ fontSize: 32, fontWeight: 700, color }}>{value}</div>
      <div style={{ fontSize: 13, color: "#6b7280", marginTop: 4 }}>{label}</div>
    </div>
  );
}

function KSBCard({ result }) {
  const [open, setOpen] = useState(false);
  const c = GRADE_COLORS[result.grade] || GRADE_COLORS.REFERRAL;

  return (
    <div style={{ border: `1px solid ${c.border}`, borderRadius: 12, background: c.light, marginBottom: 10, overflow: "hidden" }}>
      <div
        onClick={() => setOpen(o => !o)}
        style={{ padding: "14px 16px", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "center" }}
      >
        <div>
          <span style={{ fontWeight: 700, color: "#111", marginRight: 8 }}>{result.ksb_code}</span>
          <span style={{ color: "#374151", fontSize: 14 }}>{result.ksb_title}</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <GradeBadge grade={result.grade} />
          <span style={{ color: "#9ca3af", fontSize: 18 }}>{open ? "▲" : "▼"}</span>
        </div>
      </div>

      {open && (
        <div style={{ padding: "0 16px 16px", borderTop: `1px solid ${c.border}` }}>
          <p style={{ fontSize: 14, color: "#374151", marginTop: 12 }}>{result.rationale}</p>

          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <span style={{ fontSize: 12, background: result.pass_criteria_met ? "#dcfce7" : "#fee2e2", color: result.pass_criteria_met ? "#166534" : "#991b1b", padding: "2px 8px", borderRadius: 12 }}>
              Pass {result.pass_criteria_met ? "✓" : "✗"}
            </span>
            <span style={{ fontSize: 12, background: result.merit_criteria_met ? "#dcfce7" : "#fee2e2", color: result.merit_criteria_met ? "#166534" : "#991b1b", padding: "2px 8px", borderRadius: 12 }}>
              Merit {result.merit_criteria_met ? "✓" : "✗"}
            </span>
            <span style={{ fontSize: 12, background: "#f3f4f6", color: "#374151", padding: "2px 8px", borderRadius: 12 }}>
              Confidence: {result.confidence}
            </span>
          </div>

          {result.strengths?.length > 0 && (
            <div style={{ marginTop: 12 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: "#166534", marginBottom: 4 }}>✓ Strengths</div>
              {result.strengths.map((s, i) => (
                <div key={i} style={{ fontSize: 13, color: "#374151", marginBottom: 3 }}>• {s}</div>
              ))}
            </div>
          )}

          {result.improvements?.length > 0 && (
            <div style={{ marginTop: 10 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: "#991b1b", marginBottom: 4 }}>↑ Areas for Development</div>
              {result.improvements.map((s, i) => (
                <div key={i} style={{ fontSize: 13, color: "#374151", marginBottom: 3 }}>• {s}</div>
              ))}
            </div>
          )}

          {result.evidence?.length > 0 && (
            <div style={{ marginTop: 10 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: "#1e40af", marginBottom: 4 }}>Evidence Found</div>
              {result.evidence.map((e, i) => (
                <div key={i} style={{ fontSize: 12, color: "#374151", background: "#fff", border: "1px solid #e5e7eb", borderRadius: 6, padding: "6px 10px", marginBottom: 4, fontStyle: "italic" }}>"{e}"</div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function downloadJSON(results) {
  const blob = new Blob([JSON.stringify(results, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ksb_assessment_${results.module}_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function downloadCSV(results) {
  const rows = [
    ["KSB Code", "KSB Title", "Grade", "Confidence", "Pass Met", "Merit Met", "Rationale", "Strengths", "Improvements"]
  ];
  for (const r of results.results) {
    rows.push([
      r.ksb_code,
      r.ksb_title,
      r.grade,
      r.confidence,
      r.pass_criteria_met ? "Yes" : "No",
      r.merit_criteria_met ? "Yes" : "No",
      r.rationale,
      (r.strengths || []).join(" | "),
      (r.improvements || []).join(" | "),
    ]);
  }
  rows.push([]);
  rows.push(["Overall Recommendation", results.overall_recommendation]);
  rows.push(["Merit", results.summary.merit]);
  rows.push(["Pass", results.summary.pass]);
  rows.push(["Referral", results.summary.referral]);

  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ksb_assessment_${results.module}_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function downloadPDF() {
  window.print();
}

export default function App() {
  const [module, setModule] = useState("DSP");
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState("");
  const [results, setResults] = useState(null);
  const [error, setError] = useState("");
  const fileRef = useRef();

  async function handleAssess() {
    if (!file) return;
    setLoading(true);
    setError("");
    setResults(null);
    setProgress("Uploading and extracting document...");

    const form = new FormData();
    form.append("file", file);
    form.append("module", module);

    try {
      setProgress("Grading KSBs with Gemini — this may take 1-2 minutes...");
      const res = await fetch(`${API_URL}/assess`, { method: "POST", body: form });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || "Assessment failed");
      }
      const data = await res.json();
      setResults(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
      setProgress("");
    }
  }

  const overallColor = results ? (GRADE_COLORS[results.overall_recommendation]?.bg || "#6b7280") : "#6b7280";

  return (
    <div style={{ minHeight: "100vh", background: "#f9fafb", fontFamily: "sans-serif" }}>
      <style>{`
        @media print {
          .upload-card { display: none !important; }
          .download-bar { display: none !important; }
          body { background: white !important; }
          * { box-shadow: none !important; }
        }
      `}</style>

      {/* Header */}
      <div style={{ background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)", padding: "32px 24px", textAlign: "center" }}>
        <h1 style={{ margin: 0, fontSize: 32, fontWeight: 700, color: "#fff" }}>KSB Coursework Marker</h1>
        <p style={{ margin: "8px 0 0", color: "rgba(255,255,255,0.8)", fontSize: 16 }}>Evidence-Led Coursework Assessment powered by Gemini AI</p>
      </div>

      <div style={{ maxWidth: 800, margin: "0 auto", padding: "32px 16px" }}>

        {/* Upload Card */}
        <div className="upload-card" style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 16, padding: 24, marginBottom: 24, boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
          <h2 style={{ margin: "0 0 16px", fontSize: 18, fontWeight: 600 }}>Upload Report</h2>

          <div style={{ marginBottom: 16 }}>
            <label style={{ fontSize: 14, fontWeight: 500, color: "#374151", display: "block", marginBottom: 6 }}>Module</label>
            <select
              value={module}
              onChange={e => setModule(e.target.value)}
              style={{ width: "100%", padding: "10px 12px", borderRadius: 8, border: "1px solid #d1d5db", fontSize: 15, background: "#fff" }}
            >
              <option value="DSP">DSP — Data Science Principles (19 KSBs)</option>
              <option value="MLCC">MLCC — Machine Learning Cloud Computing (11 KSBs)</option>
              <option value="AIDI">AIDI — AI & Digital Innovation (19 KSBs)</option>
            </select>
          </div>

          <div
            onClick={() => fileRef.current.click()}
            style={{
              border: `2px dashed ${file ? "#667eea" : "#d1d5db"}`,
              borderRadius: 12,
              padding: "32px 16px",
              textAlign: "center",
              cursor: "pointer",
              background: file ? "#f5f3ff" : "#fafafa",
              transition: "all 0.2s",
            }}
          >
            <div style={{ fontSize: 32, marginBottom: 8 }}>📄</div>
            {file ? (
              <div>
                <div style={{ fontWeight: 600, color: "#5b21b6" }}>{file.name}</div>
                <div style={{ fontSize: 13, color: "#6b7280", marginTop: 4 }}>Click to change file</div>
              </div>
            ) : (
              <div>
                <div style={{ fontWeight: 500, color: "#374151" }}>Click to upload PDF or DOCX</div>
                <div style={{ fontSize: 13, color: "#9ca3af", marginTop: 4 }}>Student report file</div>
              </div>
            )}
            <input ref={fileRef} type="file" accept=".pdf,.docx" onChange={e => setFile(e.target.files[0])} style={{ display: "none" }} />
          </div>

          {error && (
            <div style={{ marginTop: 12, padding: "10px 14px", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 8, color: "#991b1b", fontSize: 14 }}>
              {error}
            </div>
          )}

          <button
            onClick={handleAssess}
            disabled={!file || loading}
            style={{
              width: "100%",
              marginTop: 16,
              padding: "14px",
              background: !file || loading ? "#c4b5fd" : "linear-gradient(135deg, #667eea, #764ba2)",
              color: "#fff",
              border: "none",
              borderRadius: 10,
              fontSize: 16,
              fontWeight: 700,
              cursor: !file || loading ? "default" : "pointer",
            }}
          >
            {loading ? `⏳ ${progress || "Assessing..."}` : "Run Assessment"}
          </button>
        </div>

        {/* Results */}
        {results && (
          <div>
            {/* Summary */}
            <div style={{ background: "#fff", border: "1px solid #e5e7eb", borderRadius: 16, padding: 24, marginBottom: 20, boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>{results.module_name}</h2>
                  <div style={{ fontSize: 14, color: "#6b7280", marginTop: 4 }}>Assessment complete</div>
                </div>
                <div style={{ textAlign: "center" }}>
                  <div style={{ fontSize: 13, color: "#6b7280", marginBottom: 4 }}>Overall Recommendation</div>
                  <span style={{ background: overallColor, color: "#fff", padding: "6px 20px", borderRadius: 24, fontSize: 18, fontWeight: 700 }}>
                    {results.overall_recommendation}
                  </span>
                </div>
              </div>

              <div style={{ display: "flex", gap: 12 }}>
                <StatCard label="Total KSBs" value={results.summary.total} color="#374151" />
                <StatCard label="Merit" value={results.summary.merit} color="#3b82f6" />
                <StatCard label="Pass" value={results.summary.pass} color="#10b981" />
                <StatCard label="Referral" value={results.summary.referral} color="#ef4444" />
              </div>

              {/* Download buttons */}
              <div className="download-bar" style={{ display: "flex", gap: 10, marginTop: 16 }}>
                <button
                  onClick={() => downloadCSV(results)}
                  style={{ flex: 1, padding: "10px", background: "#fff", border: "1px solid #d1d5db", borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: "pointer", color: "#374151" }}
                >
                  ⬇ Download CSV
                </button>
                <button
                  onClick={() => downloadJSON(results)}
                  style={{ flex: 1, padding: "10px", background: "#fff", border: "1px solid #d1d5db", borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: "pointer", color: "#374151" }}
                >
                  ⬇ Download JSON
                </button>
                <button
                  onClick={downloadPDF}
                  style={{ flex: 1, padding: "10px", background: "#fff", border: "1px solid #d1d5db", borderRadius: 8, fontSize: 14, fontWeight: 600, cursor: "pointer", color: "#374151" }}
                >
                  ⬇ Download PDF
                </button>
              </div>
            </div>

            {/* KSB Cards */}
            <h3 style={{ fontWeight: 700, fontSize: 16, marginBottom: 12, color: "#111" }}>KSB Breakdown</h3>
            {results.results.map(r => <KSBCard key={r.ksb_code} result={r} />)}
          </div>
        )}
      </div>
    </div>
  );
}