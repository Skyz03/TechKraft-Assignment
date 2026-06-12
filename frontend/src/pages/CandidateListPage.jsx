import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import client from "../api/client";
import CandidateCard from "../components/CandidateCard";

const STATUSES = ["", "new", "reviewed", "hired", "rejected", "archived"];

export default function CandidateListPage() {
  const navigate = useNavigate();
  const [candidates, setCandidates] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [filters, setFilters] = useState({
    status: "",
    role_applied: "",
    skill: "",
    keyword: "",
  });

  const fetchCandidates = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { page, page_size: pageSize };
      if (filters.status) params.status = filters.status;
      if (filters.role_applied) params.role_applied = filters.role_applied;
      if (filters.skill) params.skill = filters.skill;
      if (filters.keyword) params.keyword = filters.keyword;

      const res = await client.get("/candidates", { params });
      setCandidates(res.data.items);
      setTotal(res.data.total);
    } catch {
      setError("Failed to load candidates.");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, filters]);

  useEffect(() => {
    fetchCandidates();
  }, [fetchCandidates]);

  const handleFilterChange = (key, value) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: "32px 16px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Candidates</h1>
        <button
          onClick={() => {
            localStorage.removeItem("token");
            navigate("/login");
          }}
          style={{
            padding: "6px 14px",
            background: "transparent",
            border: "1px solid #d1d5db",
            borderRadius: 6,
            cursor: "pointer",
            fontSize: 13,
            color: "#6b7280",
          }}
        >
          Logout
        </button>
      </div>

      {/* Filter bar */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 10,
          marginBottom: 20,
          background: "#fff",
          padding: 16,
          borderRadius: 8,
          border: "1px solid #e5e7eb",
        }}
      >
        <select
          value={filters.status}
          onChange={(e) => handleFilterChange("status", e.target.value)}
          style={selectStyle}
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s ? s.charAt(0).toUpperCase() + s.slice(1) : "All statuses"}
            </option>
          ))}
        </select>
        <input
          placeholder="Role applied"
          value={filters.role_applied}
          onChange={(e) => handleFilterChange("role_applied", e.target.value)}
          style={inputStyle}
        />
        <input
          placeholder="Skill"
          value={filters.skill}
          onChange={(e) => handleFilterChange("skill", e.target.value)}
          style={inputStyle}
        />
        <input
          placeholder="Search name / email"
          value={filters.keyword}
          onChange={(e) => handleFilterChange("keyword", e.target.value)}
          style={{ ...inputStyle, minWidth: 200 }}
        />
      </div>

      {loading && <p style={{ color: "#6b7280" }}>Loading…</p>}
      {error && <p style={{ color: "#ef4444" }}>{error}</p>}

      {!loading && candidates.length === 0 && (
        <p style={{ color: "#9ca3af", textAlign: "center", marginTop: 40 }}>No candidates found.</p>
      )}

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {candidates.map((c) => (
          <CandidateCard key={c.id} candidate={c} />
        ))}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            gap: 16,
            marginTop: 24,
          }}
        >
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            style={pageBtnStyle(page === 1)}
          >
            ← Prev
          </button>
          <span style={{ fontSize: 14, color: "#6b7280" }}>
            Page {page} of {totalPages} ({total} total)
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            style={pageBtnStyle(page === totalPages)}
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}

const inputStyle = {
  padding: "8px 12px",
  border: "1px solid #d1d5db",
  borderRadius: 6,
  fontSize: 13,
  outline: "none",
  flex: 1,
  minWidth: 130,
};

const selectStyle = {
  ...inputStyle,
  background: "#fff",
};

const pageBtnStyle = (disabled) => ({
  padding: "6px 16px",
  border: "1px solid #d1d5db",
  borderRadius: 6,
  background: disabled ? "#f9fafb" : "#fff",
  color: disabled ? "#9ca3af" : "#374151",
  cursor: disabled ? "not-allowed" : "pointer",
  fontSize: 13,
});
