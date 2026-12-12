import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  API_BASE,
  deleteCamp,
  listCamps,
  listTrashedCamps,
  restoreCamp,
} from "../api/client";
import { CreateCampForm } from "../components/CreateCampForm";
import { getCampSession, onCampSessionChange } from "../session";
import type { Camp, CampJoinResponse } from "../types";

export function HomePage() {
  const [camps, setCamps] = useState<Camp[]>([]);
  const [trashedCamps, setTrashedCamps] = useState<Camp[]>([]);
  const [showTrash, setShowTrash] = useState(false);
  const [session, setSession] = useState<CampJoinResponse | null>(() => getCampSession());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return onCampSessionChange(() => setSession(getCampSession()));
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([listCamps(), listTrashedCamps()])
      .then(([activeData, trashData]) => {
        if (cancelled) return;
        setCamps(activeData);
        setTrashedCamps(trashData);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load camps");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleDelete(camp: Camp) {
    setError(null);
    try {
      await deleteCamp(camp.id);
      setCamps((prev) => prev.filter((c) => c.id !== camp.id));
      setTrashedCamps((prev) => [camp, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete camp");
    }
  }

  async function handleRestore(campId: number) {
    setError(null);
    try {
      const restored = await restoreCamp(campId);
      setTrashedCamps((prev) => prev.filter((c) => c.id !== campId));
      setCamps((prev) => [...prev, restored]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to restore camp");
    }
  }

  if (loading) return <p>Loading camps...</p>;

  return (
    <main style={{ padding: "2rem", fontFamily: "system-ui" }}>
      <h1>camp-it</h1>
      <p style={{ display: "flex", gap: "1rem", flexWrap: "wrap", marginBottom: "1rem" }}>
        <Link to="/join">Join a camp with code →</Link>
        {!session?.google_email && (
          <a href={`${API_BASE}/auth/google/login?return_to=/`}>Sign in with Google</a>
        )}
      </p>
      {error && <p style={{ color: "red", marginBottom: "0.75rem" }}>Error: {error}</p>}
      <CreateCampForm onCreated={(newCamp) => setCamps((prev) => [...prev, newCamp])} />

      <section>
        <h2>Active Camps</h2>
        {camps.length === 0 ? (
          <p>No active camps yet. Create one above!</p>
        ) : (
          <ul>
            {camps.map((camp) => (
              <li
                key={camp.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "0.5rem",
                  flexWrap: "wrap",
                }}
              >
                <Link to={`/camps/${camp.id}`}>
                  {camp.name} ({camp.join_code}) — {camp.start_date} to {camp.end_date}
                </Link>
                <button type="button" onClick={() => handleDelete(camp)}>
                  Move to Trash
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {trashedCamps.length > 0 && (
        <section>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 style={{ margin: 0 }}>Recently Deleted ({trashedCamps.length})</h2>
            <button type="button" onClick={() => setShowTrash((v) => !v)}>
              {showTrash ? "Hide" : "Show"}
            </button>
          </div>
          {showTrash && (
            <ul>
              {trashedCamps.map((camp) => (
                <li
                  key={camp.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "0.5rem",
                    flexWrap: "wrap",
                  }}
                >
                  <span style={{ opacity: 0.75 }}>
                    {camp.name} ({camp.join_code}) — {camp.start_date} to {camp.end_date}
                  </span>
                  <button type="button" onClick={() => handleRestore(camp.id)}>
                    Restore
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </main>
  );
}
