import { useState, type SubmitEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { joinCamp } from "../api/client";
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
    <main style={{ padding: "2rem", fontFamily: "system-ui", maxWidth: "28rem", margin: "0 auto", textAlign: "left" }}>
      <Link to="/">← Back to camps</Link>
      <h1>Join a Camp</h1>
      <p style={{ marginBottom: "1.25rem", color: "#555" }}>
        Enter your camp code and full name from the roster to jump straight to your schedule view.
      </p>
      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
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
        {error && <p style={{ color: "red" }}>{error}</p>}
      </form>
    </main>
  );
}
