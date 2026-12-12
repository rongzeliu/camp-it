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
      <div style={{ marginBottom: "24px" }}>
        <h1>Camps</h1>
      </div>

      {error && (
        <p style={{ color: "var(--danger)", marginBottom: "1rem", fontWeight: 500 }}>
          Error: {error}
        </p>
      )}

      <div className="home-grid">
        <div className="home-col">
          <section>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", marginBottom: "12px" }}>
              <h2 style={{ margin: 0 }}>Active Camps</h2>
              <span className="muted" style={{ fontFamily: "var(--font-mono)", fontSize: "0.825rem" }}>
                {camps.length}
              </span>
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
          <div className="panel">
            <h2>Create a Camp</h2>
            <CreateCampForm
              onCreated={(newCamp) => {
                showToast("Camp created");
                navigate(`/camps/${newCamp.id}`);
              }}
            />
          </div>

          <section style={{ paddingTop: "24px", marginTop: 0 }}>
            <h2>Join an Existing Camp</h2>
            <p className="muted" style={{ fontSize: "0.875rem", marginBottom: "12px" }}>
              Enter a join code from your coordinator to open your schedule.
            </p>
            <Link to="/join">Join with code</Link>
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
