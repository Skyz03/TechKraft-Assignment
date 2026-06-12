import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import client from "../api/client";
import ScoreForm from "../components/ScoreForm";
import AISummaryPanel from "../components/AISummaryPanel";

function parseJwt(token) {
  try {
    return JSON.parse(atob(token.split(".")[1]));
  } catch {
    return {};
  }
}

const STATUS_COLORS = {
  new: "#3b82f6",
  reviewed: "#f59e0b",
  hired: "#10b981",
  rejected: "#ef4444",
  archived: "#6b7280",
};

export default function CandidateDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [candidate, setCandidate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notesValue, setNotesValue] = useState("");
  const [notesSaving, setNotesSaving] = useState(false);
  const [notesSaved, setNotesSaved] = useState(false);

  const token = localStorage.getItem("token");
  const payload = parseJwt(token || "");
  const isAdmin = payload.role === "admin";

  const fetchCandidate = useCallback(async () => {
    try {
      const res = await client.get(`/candidates/${id}`);
      setCandidate(res.data);
      setNotesValue(res.data.internal_notes || "");
    } catch {
      setError("Failed to load candidate.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchCandidate();
  }, [fetchCandidate]);

  const saveNotes = async () => {
    setNotesSaving(true);
    setNotesSaved(false);
    try {
      await client.patch(`/candidates/${id}/notes`, { internal_notes: notesValue });
      setNotesSaved(true);
    } finally {
      setNotesSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Soft-delete this candidate?")) return;
    await client.delete(`/candidates/${id}`);
    navigate("/candidates");
  };

  if (loading) return <p style={{ padding: 32, color: "#6b7280" }}>Loading…</p>;
  if (error) return <p style={{ padding: 32, color: "#ef4444" }}>{error}</p>;
  if (!candidate) return null;

  const groupedScores = candidate.scores.reduce((acc, s) => {
    if (!acc[s.reviewer_id]) acc[s.reviewer_id] = [];
    acc[s.reviewer_id].push(s);
    return acc;
  }, {});

  return (
    <div style={{ maxWidth: 800, margin: "0 auto", padding: "32px 16px" }}>
      <button
        onClick={() => navigate("/candidates")}
        style={{
          background: "none",
          border: "none",
          color: "#3b82f6",
          cursor: "pointer",
          fontSize: 14,
          marginBottom: 20,
          padding: 0,
        }}
      >
        ← Back to list
      </button>

      {/* Profile section */}
      <div
        style={{
          background: "#fff",
          border: "1px solid #e5e7eb",
          borderRadius: 10,
          padding: 24,
          marginBottom: 20,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <h1 style={{ margin: "0 0 4px", fontSize: 22, fontWeight: 700 }}>{candidate.name}</h1>
            <p style={{ margin: "0 0 2px", color: "#6b7280", fontSize: 14 }}>{candidate.email}</p>
            <p style={{ margin: "0 0 12px", color: "#374151", fontSize: 15, fontWeight: 500 }}>
              {candidate.role_applied}
            </p>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8 }}>
            <span
              style={{
                background: STATUS_COLORS[candidate.status] || "#6b7280",
                color: "#fff",
                borderRadius: 12,
                padding: "3px 12px",
                fontSize: 13,
                fontWeight: 500,
                textTransform: "capitalize",
              }}
            >
              {candidate.status}
            </span>
            {isAdmin && (
              <button
                onClick={handleDelete}
                style={{
                  padding: "4px 12px",
                  background: "#fef2f2",
                  color: "#b91c1c",
                  border: "1px solid #fecaca",
                  borderRadius: 6,
                  cursor: "pointer",
                  fontSize: 12,
                }}
              >
                Delete
              </button>
            )}
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
          {candidate.skills.map((s) => (
            <span
              key={s}
              style={{
                background: "#eff6ff",
                color: "#1d4ed8",
                borderRadius: 4,
                padding: "2px 10px",
                fontSize: 13,
              }}
            >
              {s}
            </span>
          ))}
        </div>
        <p style={{ margin: 0, color: "#9ca3af", fontSize: 12 }}>
          Added {new Date(candidate.created_at).toLocaleDateString()}
        </p>
      </div>

      {/* AI Summary */}
      <div style={{ marginBottom: 20 }}>
        <AISummaryPanel candidateId={id} initialSummary={candidate.summary} />
      </div>

      {/* Scores section */}
      <div
        style={{
          background: "#fff",
          border: "1px solid #e5e7eb",
          borderRadius: 10,
          padding: 24,
          marginBottom: 20,
        }}
      >
        <h2 style={{ margin: "0 0 16px", fontSize: 16, fontWeight: 600 }}>Scores</h2>

        {candidate.scores.length === 0 && (
          <p style={{ color: "#9ca3af", fontSize: 14 }}>No scores yet.</p>
        )}

        {isAdmin
          ? Object.entries(groupedScores).map(([reviewerId, scores]) => (
              <div key={reviewerId} style={{ marginBottom: 16 }}>
                <p style={{ margin: "0 0 8px", fontSize: 12, color: "#6b7280", fontWeight: 600 }}>
                  Reviewer: {reviewerId.slice(0, 8)}…
                </p>
                {scores.map((s) => (
                  <ScoreRow key={s.id} score={s} />
                ))}
              </div>
            ))
          : candidate.scores.map((s) => <ScoreRow key={s.id} score={s} />)}

        <div style={{ marginTop: 20, borderTop: "1px solid #f3f4f6", paddingTop: 20 }}>
          <ScoreForm candidateId={id} onScoreSubmitted={fetchCandidate} />
        </div>
      </div>

      {/* Admin-only: internal notes */}
      {isAdmin && (
        <div
          style={{
            background: "#fff",
            border: "1px solid #e5e7eb",
            borderRadius: 10,
            padding: 24,
          }}
        >
          <h2 style={{ margin: "0 0 12px", fontSize: 16, fontWeight: 600 }}>Internal Notes</h2>
          <textarea
            value={notesValue}
            onChange={(e) => setNotesValue(e.target.value)}
            rows={5}
            style={{
              width: "100%",
              padding: "10px 12px",
              border: "1px solid #d1d5db",
              borderRadius: 6,
              fontSize: 14,
              resize: "vertical",
              boxSizing: "border-box",
            }}
            placeholder="Admin-only notes…"
          />
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 10 }}>
            <button
              onClick={saveNotes}
              disabled={notesSaving}
              style={{
                padding: "8px 16px",
                background: "#374151",
                color: "#fff",
                border: "none",
                borderRadius: 6,
                cursor: "pointer",
                fontSize: 13,
                fontWeight: 500,
              }}
            >
              {notesSaving ? "Saving…" : "Save Notes"}
            </button>
            {notesSaved && (
              <span style={{ color: "#10b981", fontSize: 13 }}>Saved!</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ScoreRow({ score }) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "8px 0",
        borderBottom: "1px solid #f9fafb",
        fontSize: 14,
      }}
    >
      <span style={{ fontWeight: 500 }}>{score.category}</span>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        {score.note && <span style={{ color: "#6b7280", fontSize: 13 }}>{score.note}</span>}
        <span
          style={{
            background: "#fef3c7",
            color: "#92400e",
            borderRadius: 20,
            padding: "2px 10px",
            fontWeight: 700,
            fontSize: 13,
          }}
        >
          {score.score}/5
        </span>
      </div>
    </div>
  );
}
