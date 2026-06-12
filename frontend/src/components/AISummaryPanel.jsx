import { useState } from "react";
import client from "../api/client";

export default function AISummaryPanel({ candidateId, initialSummary }) {
  const [summary, setSummary] = useState(initialSummary || null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const generate = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await client.post(`/candidates/${candidateId}/summary`);
      setSummary(res.data.summary);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to generate summary. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        border: "1px solid #e5e7eb",
        borderRadius: 8,
        padding: 16,
        background: "#fafafa",
      }}
    >
      <h3 style={{ margin: "0 0 12px", fontSize: 15, fontWeight: 600 }}>AI Summary</h3>

      {loading && (
        <div style={{ display: "flex", alignItems: "center", gap: 10, color: "#6b7280" }}>
          <div
            style={{
              width: 18,
              height: 18,
              border: "2px solid #d1d5db",
              borderTopColor: "#3b82f6",
              borderRadius: "50%",
              animation: "spin 0.8s linear infinite",
            }}
          />
          Generating summary…
        </div>
      )}

      {!loading && error && (
        <p style={{ color: "#ef4444", fontSize: 13, margin: "0 0 10px" }}>{error}</p>
      )}

      {!loading && summary && (
        <p style={{ margin: "0 0 12px", fontSize: 14, color: "#374151", lineHeight: 1.6 }}>
          {summary}
        </p>
      )}

      {!loading && !summary && !error && (
        <p style={{ margin: "0 0 12px", fontSize: 13, color: "#9ca3af" }}>
          No summary yet. Click below to generate one.
        </p>
      )}

      <button
        onClick={generate}
        disabled={loading}
        style={{
          padding: "8px 16px",
          background: loading ? "#9ca3af" : "#7c3aed",
          color: "#fff",
          border: "none",
          borderRadius: 6,
          fontSize: 13,
          cursor: loading ? "not-allowed" : "pointer",
          fontWeight: 500,
        }}
      >
        {loading ? "Generating…" : summary ? "Regenerate Summary" : "Generate Summary"}
      </button>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
