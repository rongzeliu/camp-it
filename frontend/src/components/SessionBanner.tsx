import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { logoutSession } from "../api/client";
import { clearCampSession, getCampSession, onCampSessionChange } from "../session";
import type { CampJoinResponse } from "../types";

export function SessionBanner() {
  const navigate = useNavigate();
  const [session, setSession] = useState<CampJoinResponse | null>(() => getCampSession());

  useEffect(() => {
    return onCampSessionChange(() => setSession(getCampSession()));
  }, []);

  if (!session) return null;

  async function handleSignOut() {
    try {
      await logoutSession();
    } catch {
      // Ignore network errors on logout and still clear local session
    }
    clearCampSession();
    navigate("/");
  }

  return (
    <div
      className="no-print"
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: "0.5rem",
        padding: "0.5rem 1.5rem",
        borderBottom: "1px solid #ddd",
        fontSize: "0.9rem",
        fontFamily: "system-ui",
      }}
    >
      <span>
        Signed in as <strong>{session.leader_name}</strong>
        {session.google_email ? ` (${session.google_email} · Google Drive connected)` : ` (${session.role})`}
        {session.team_name ? ` · Team: ${session.team_name}` : ""}
        {session.camp_id > 0 && (
          <>
            {" "}
            · <Link to={`/camps/${session.camp_id}`}>{session.camp_name}</Link>
          </>
        )}
      </span>
      <button type="button" onClick={handleSignOut}>
        Sign out
      </button>
    </div>
  );
}
