import { useEffect, useState, type SubmitEvent } from "react";
import {
  createResource,
  deleteResource,
  listResources,
  syncResourceToDrive,
} from "../api/client";
import type { DriveSyncResponse, Resource, ResourceKind } from "../types";

interface Props {
  campId: number;
  calendarId: number;
  blockId: number;
}

export function BlockResources({ campId, calendarId, blockId }: Props) {
  const [resources, setResources] = useState<Resource[]>([]);
  const [kind, setKind] = useState<ResourceKind>("slides");
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [syncingId, setSyncingId] = useState<number | null>(null);
  const [syncedMap, setSyncedMap] = useState<Record<number, DriveSyncResponse>>({});

  useEffect(() => {
    let cancelled = false;
    listResources(campId, calendarId, blockId)
      .then((data) => {
        if (!cancelled) setResources(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load resources");
      });
    return () => {
      cancelled = true;
    };
  }, [campId, calendarId, blockId]);

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    try {
      const created = await createResource(campId, calendarId, blockId, {
        kind,
        label,
        url,
      });
      setResources((prev) => [...prev, created]);
      setLabel("");
      setUrl("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add resource");
    }
  }

  async function handleDelete(resourceId: number) {
    setError(null);
    try {
      await deleteResource(campId, calendarId, blockId, resourceId);
      setResources((prev) => prev.filter((r) => r.id !== resourceId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete resource");
    }
  }

  async function handleSyncToDrive(resourceId: number) {
    setError(null);
    setSyncingId(resourceId);
    try {
      const result = await syncResourceToDrive(campId, calendarId, blockId, resourceId);
      setSyncedMap((prev) => ({ ...prev, [resourceId]: result }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to sync to Google Drive");
    } finally {
      setSyncingId(null);
    }
  }

  return (
    <div style={{ marginTop: "8px" }}>
      <div className="muted" style={{ fontSize: "0.8rem", fontWeight: 700, marginBottom: "8px" }}>
        Attached Links &amp; Drive Resources
      </div>
      <form
        onSubmit={handleSubmit}
        style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "8px" }}
      >
        <select
          aria-label="Resource type"
          value={kind}
          onChange={(e) => setKind(e.target.value as ResourceKind)}
          style={{ minHeight: "2.25rem" }}
        >
          <option value="slides">Slides</option>
          <option value="materials">Lesson / Game Doc</option>
        </select>
        <input
          placeholder="Resource title"
          maxLength={120}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          style={{ minHeight: "2.25rem" }}
          required
        />
        <input
          type="url"
          placeholder="https://..."
          maxLength={2048}
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          style={{ minHeight: "2.25rem" }}
          required
        />
        <button type="submit" className="btn-compact">Add Link</button>
      </form>
      {error && <p style={{ color: "var(--danger)", marginBottom: "8px" }}>{error}</p>}
      {resources.length === 0 ? (
        <p className="muted" style={{ margin: "4px 0", fontSize: "0.875rem" }}>No attached links yet.</p>
      ) : (
        <ul style={{ margin: "4px 0" }}>
          {resources.map((res) => (
            <li key={res.id} className="list-row">
              <div className="list-row-main" style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                <span className="meta-tag">{res.kind === "slides" ? "Slides" : "Doc"}</span>
                <a href={res.url} target="_blank" rel="noreferrer" style={{ overflowWrap: "anywhere" }}>
                  {res.label}
                </a>
                {syncedMap[res.id] && (
                  <a
                    href={syncedMap[res.id].drive_file_url}
                    target="_blank"
                    rel="noreferrer"
                    style={{ fontSize: "0.8rem", color: "var(--success)" }}
                  >
                    Synced to {syncedMap[res.id].folder_path}
                  </a>
                )}
              </div>
              <div className="row-actions">
                <button
                  type="button"
                  className="btn-compact"
                  disabled={syncingId === res.id}
                  onClick={() => handleSyncToDrive(res.id)}
                >
                  {syncingId === res.id ? "Syncing..." : "Sync to Drive"}
                </button>
                <button type="button" className="btn-compact btn-ghost" onClick={() => handleDelete(res.id)}>
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
