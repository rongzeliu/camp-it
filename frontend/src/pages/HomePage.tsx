import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { API_BASE, listCamps } from "../api/client";
import { CreateCampForm } from "../components/CreateCampForm";
import { getCampSession, onCampSessionChange } from "../session";
import type { Camp, CampJoinResponse } from "../types";

export function HomePage() {
  const [camps, setCamps] = useState<Camp[]>([]);
  const [session, setSession] = useState<CampJoinResponse | null>(() => getCampSession());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return onCampSessionChange(() => setSession(getCampSession()));
  }, []);

  useEffect(() => {
    listCamps()
      .then((data) => setCamps(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p>Loading camps...</p>;
  if (error) return <p>Error: {error}</p>;

  return (
    <main style={{ padding: "2rem", fontFamily: "system-ui" }}>
      <h1>camp-it</h1>
      <p style={{ display: "flex", gap: "1rem", flexWrap: "wrap", marginBottom: "1rem" }}>
        <Link to="/join">Join a camp with code →</Link>
        {!session?.google_email && (
          <a href={`${API_BASE}/auth/google/login?return_to=/`}>Sign in with Google</a>
        )}
      </p>
      <CreateCampForm onCreated={(newCamp) => setCamps([...camps, newCamp])} />
      <ul>
        {camps.map((camp) => (
          <li key={camp.id}>
            <Link to={`/camps/${camp.id}`}>
              {camp.name} ({camp.join_code}) — {camp.start_date} to {camp.end_date}
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
