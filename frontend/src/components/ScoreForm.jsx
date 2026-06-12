import { useState } from "react";
import client from "../api/client";

export default function ScoreForm({ candidateId, onScoreSubmitted }) {
  const [category, setCategory] = useState("");
  const [score, setScore] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    if (!category.trim() || !score) {
      setError("Category and score are required.");
      return;
    }
    setLoading(true);
    try {
      await client.post(`/candidates/${candidateId}/scores`, {
        category: category.trim(),
        score: parseInt(score, 10),
        note: note.trim() || null,
      });
      setSuccess(true);
      setCategory("");
      setScore("");
      setNote("");
      onScoreSubmitted?.();
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to submit score.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>Submit Score</h3>
      {error && <p style={{ color: "#ef4444", fontSize: 13, margin: 0 }}>{error}</p>}
      {success && <p style={{ color: "#10b981", fontSize: 13, margin: 0 }}>Score submitted!</p>}
      <input
        placeholder="Category (e.g. Technical, Communication)"
        value={category}
        onChange={(e) => setCategory(e.target.value)}
        style={inputStyle}
      />
      <div style={{ display: "flex", gap: 8 }}>
        {[1, 2, 3, 4, 5].map((v) => (
          <label key={v} style={{ display: "flex", alignItems: "center", gap: 4, cursor: "pointer" }}>
            <input
              type="radio"
              name="score"
              value={v}
              checked={score === String(v)}
              onChange={() => setScore(String(v))}
            />
            {v}
          </label>
        ))}
      </div>
      <textarea
        placeholder="Note (optional)"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        rows={3}
        style={{ ...inputStyle, resize: "vertical" }}
      />
      <button type="submit" disabled={loading} style={btnStyle}>
        {loading ? "Submitting…" : "Submit Score"}
      </button>
    </form>
  );
}

const inputStyle = {
  padding: "8px 12px",
  border: "1px solid #d1d5db",
  borderRadius: 6,
  fontSize: 14,
  outline: "none",
};

const btnStyle = {
  padding: "8px 16px",
  background: "#3b82f6",
  color: "#fff",
  border: "none",
  borderRadius: 6,
  fontSize: 14,
  cursor: "pointer",
  fontWeight: 500,
};
