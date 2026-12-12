import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  deleteCamp,
  listCamps,
  listTrashedCamps,
  permanentlyDeleteCamp,
  restoreCamp,
} from "../api/client";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { CreateCampForm } from "../components/CreateCampForm";
import { HomeSkeleton } from "../components/PageSkeleton";
import { formatDateRange } from "../dates";
import { showToast } from "../toast";
import type { Camp } from "../types";

export function HomePage() {
  const navigate = useNavigate();
  const [camps, setCamps] = useState<Camp[]>([]);
  const [trashedCamps, setTrashedCamps] = useState<Camp[]>([]);
  const [showTrash, setShowTrash] = useState(false);
  const [pendingAction, setPendingAction] = useState<
    { kind: "trash" | "permanent"; camp: Camp } | null
  >(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  async function handleRestore(campId: number) {
    setError(null);
    try {
      const restored = await restoreCamp(campId);
      setTrashedCamps((prev) => prev.filter((c) => c.id !== campId));
      setCamps((prev) => [...prev, restored]);
      showToast("Camp restored");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to restore camp");
    }
  }

  async function handleConfirmAction() {
    if (!pendingAction) return;
    setError(null);
    setActionBusy(true);
    try {
      if (pendingAction.kind === "trash") {
        await deleteCamp(pendingAction.camp.id);
        setCamps((prev) => prev.filter((c) => c.id !== pendingAction.camp.id));
        setTrashedCamps((prev) => [pendingAction.camp, ...prev]);
        showToast("Camp moved to trash");
      } else {
        await permanentlyDeleteCamp(pendingAction.camp.id);
        setTrashedCamps((prev) => prev.filter((c) => c.id !== pendingAction.camp.id));
        showToast("Camp deleted permanently");
      }
      setPendingAction(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : pendingAction.kind === "trash"
            ? "Failed to move camp to trash"
            : "Failed to permanently delete camp",
      );
      setPendingAction(null);
    } finally {
      setActionBusy(false);
    }
  }

  if (loading) {
    return <HomeSkeleton />;
  }

  return (
    <main>
      <div style={{ marginBottom: "1.5rem" }}>
        <p className="eyebrow">Camp Operations</p>
        <h1>Your Camps</h1>
        <p className="muted" style={{ maxWidth: "40rem" }}>
          Organize schedules, rotations, leader rosters, and live points from one cozy home base.
        </p>
      </div>

      {error && (
        <p style={{ color: "var(--danger)", marginBottom: "1rem", fontWeight: 500 }}>
          Error: {error}
        </p>
      )}

      <div className="home-grid">
        <div className="home-col">
          <section>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem" }}>
              <h2 style={{ margin: 0 }}>Active Camps</h2>
              <span className="badge-pill">{camps.length}</span>
            </div>
            {camps.length === 0 ? (
              <p className="muted">No active camps yet.</p>
            ) : (
              <ul>
                {camps.map((camp) => (
                  <li key={camp.id} className="camp-card-row">
                    <div className="camp-card-info">
                      <Link to={`/camps/${camp.id}`} className="camp-card-title">
                        {camp.name}
                      </Link>
                      <div className="camp-card-meta">
                        <code>{camp.join_code}</code>
                        <span>{formatDateRange(camp.start_date, camp.end_date)}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn-compact btn-ghost"
                      onClick={() => setPendingAction({ kind: "trash", camp })}
                    >
                      Move to Trash
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {trashedCamps.length > 0 && (
            <section>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
                <h2 style={{ margin: 0 }}>Recently Deleted ({trashedCamps.length})</h2>
                <button
                  type="button"
                  className="btn-compact"
                  onClick={() => setShowTrash((v) => !v)}
                >
                  {showTrash ? "Hide" : "Show"}
                </button>
              </div>
              {showTrash && (
                <ul style={{ marginTop: "0.75rem" }}>
                  {trashedCamps.map((camp) => (
                    <li key={camp.id} className="camp-card-row">
                      <div className="camp-card-info" style={{ opacity: 0.78 }}>
                        <span className="camp-card-title">{camp.name}</span>
                        <div className="camp-card-meta">
                          <code>{camp.join_code}</code>
                          <span>
                            {camp.start_date} – {camp.end_date}
                          </span>
                        </div>
                      </div>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn-compact"
                          onClick={() => handleRestore(camp.id)}
                        >
                          Restore
                        </button>
                        <button
                          type="button"
                          className="btn-compact btn-ghost"
                          style={{ color: "var(--danger)" }}
                          onClick={() => setPendingAction({ kind: "permanent", camp })}
                        >
                          Delete immediately
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>

        <div className="home-col">
          <section>
            <h2>Start a New Camp</h2>
            <p className="muted" style={{ fontSize: "0.9rem", marginBottom: "0.85rem" }}>
              Set up dates and a join code for your leaders.
            </p>
            <CreateCampForm
              onCreated={(newCamp) => {
                showToast("Camp created");
                navigate(`/camps/${newCamp.id}`);
              }}
            />
          </section>

          <section>
            <h2>Joining a Camp?</h2>
            <p className="muted" style={{ fontSize: "0.9rem", marginBottom: "0.85rem" }}>
              Have a camp join code from your coordinator? Jump straight to your schedule.
            </p>
            <Link
              to="/join"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.4rem",
                padding: "0.5rem 0.95rem",
                borderRadius: "var(--radius-sm)",
                background: "var(--accent-soft)",
                color: "var(--accent)",
                fontFamily: "var(--display)",
                fontWeight: 700,
              }}
            >
              Join with code →
            </Link>
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={pendingAction !== null}
        title={
          pendingAction?.kind === "permanent"
            ? `Permanently delete "${pendingAction.camp.name}"?`
            : `Move "${pendingAction?.camp.name ?? ""}" to trash?`
        }
        description={
          pendingAction?.kind === "permanent"
            ? "This removes the camp and all of its schedules, rosters, points, and tasks. This cannot be undone."
            : "You can restore this camp later from Recently Deleted."
        }
        confirmLabel={
          pendingAction?.kind === "permanent" ? "Delete immediately" : "Move to Trash"
        }
        destructive={pendingAction?.kind === "permanent"}
        busy={actionBusy}
        onConfirm={handleConfirmAction}
        onCancel={() => setPendingAction(null)}
      />
    </main>
  );
}
