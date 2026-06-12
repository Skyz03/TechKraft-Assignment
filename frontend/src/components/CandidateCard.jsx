import { useNavigate } from "react-router-dom";

const STATUS_COLORS = {
  new: "#3b82f6",
  reviewed: "#f59e0b",
  hired: "#10b981",
  rejected: "#ef4444",
  archived: "#6b7280",
};

export default function CandidateCard({ candidate }) {
  const navigate = useNavigate();

  return (
    <div
      onClick={() => navigate(`/candidates/${candidate.id}`)}
      style={{
        border: "1px solid #e5e7eb",
        borderRadius: 8,
        padding: "16px 20px",
        cursor: "pointer",
        background: "#fff",
        transition: "box-shadow 0.15s",
      }}
      onMouseEnter={(e) => (e.currentTarget.style.boxShadow = "0 2px 8px rgba(0,0,0,0.12)")}
      onMouseLeave={(e) => (e.currentTarget.style.boxShadow = "none")}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>{candidate.name}</h3>
          <p style={{ margin: "4px 0 0", color: "#6b7280", fontSize: 13 }}>{candidate.email}</p>
        </div>
        <span
          style={{
            background: STATUS_COLORS[candidate.status] || "#6b7280",
            color: "#fff",
            borderRadius: 12,
            padding: "2px 10px",
            fontSize: 12,
            fontWeight: 500,
            textTransform: "capitalize",
          }}
        >
          {candidate.status}
        </span>
      </div>
      <p style={{ margin: "10px 0 8px", fontSize: 14, color: "#374151" }}>
        {candidate.role_applied}
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {candidate.skills.map((s) => (
          <span
            key={s}
            style={{
              background: "#f3f4f6",
              borderRadius: 4,
              padding: "2px 8px",
              fontSize: 12,
              color: "#374151",
            }}
          >
            {s}
          </span>
        ))}
      </div>
    </div>
  );
}
