import { useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { setCampSession } from "../session";

export function AuthCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const error = searchParams.get("error");
  const leaderId = Number(searchParams.get("leader_id"));
  const name = searchParams.get("name") ?? "";
  const email = searchParams.get("email") ?? "";
  const returnTo = searchParams.get("return_to") ?? "/";

  useEffect(() => {
    if (error || !leaderId || Number.isNaN(leaderId)) return;

    setCampSession({
      camp_id: 0,
      camp_name: "",
      leader_id: leaderId,
      leader_name: name || email,
      role: "coord",
      team_id: null,
      team_name: null,
      class_id: null,
      station_id: null,
      default_calendar_id: null,
      google_email: email,
    });

    navigate(returnTo.startsWith("/") ? returnTo : "/", { replace: true });
  }, [error, leaderId, name, email, returnTo, navigate]);

  if (error) {
    return (
      <main>
        <h1>Google Sign-In Failed</h1>
        <p style={{ color: "crimson" }}>{error}</p>
        <p>
          <Link to="/">← Back to camp-it</Link>
        </p>
      </main>
    );
  }

  return (
    <main>
      <p>Completing Google sign-in...</p>
    </main>
  );
}
