import { useState, type SubmitEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { joinCamp } from "../api/client";
import { CampfireLogo } from "../components/CampfireLogo";
import { setCampSession } from "../session";

export function JoinCampPage() {
  const navigate = useNavigate();
  const [joinCode, setJoinCode] = useState("");
  const [fullName, setFullName] = useState("");
  const [teamName, setTeamName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const session = await joinCamp({
        join_code: joinCode,
        full_name: fullName,
        team_name: teamName.trim() ? teamName.trim() : null,
      });

      setCampSession(session);

      if (session.default_calendar_id !== null) {
        const params = new URLSearchParams();
        if (session.role === "leader" && session.class_id !== null) {
          params.set("view", "class");
          params.set("targetId", String(session.class_id));
        } else if (session.role === "leader" && session.station_id !== null) {
          params.set("view", "station");
          params.set("targetId", String(session.station_id));
        } else {
          params.set("view", "grid");
        }
        navigate(
          `/camps/${session.camp_id}/calendars/${session.default_calendar_id}?${params.toString()}`,
        );
      } else {
        navigate(`/camps/${session.camp_id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to join camp");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main>
      <div style={{ maxWidth: "420px" }}>
        <Link to="/" style={{ fontSize: "0.875rem" }}>
          Back to camps
        </Link>
        <div className="panel" style={{ marginTop: "16px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
            <CampfireLogo size={24} />
            <h1 style={{ margin: 0, fontSize: "1.4rem" }}>Join a Camp</h1>
          </div>
          <p className="muted" style={{ marginBottom: "16px", fontSize: "0.875rem" }}>
            Enter your camp join code and full name from the roster.
          </p>
          <form onSubmit={handleSubmit} className="form-stack">
            <input
              placeholder="Camp join code"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
              required
            />
            <input
              placeholder="Your full name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
            <input
              placeholder="Team name (optional)"
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
            />
            <button type="submit" disabled={submitting}>
              {submitting ? "Joining..." : "Join Camp"}
            </button>
            {error && <p style={{ color: "var(--danger)", margin: 0 }}>{error}</p>}
          </form>
        </div>
      </div>
    </main>
  );
}
