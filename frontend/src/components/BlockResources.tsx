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
    <div style={{ marginTop: "0.5rem", paddingLeft: "1rem", borderLeft: "2px solid #ccc" }}>
      <form
        onSubmit={handleSubmit}
        style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.5rem" }}
      >
        <select value={kind} onChange={(e) => setKind(e.target.value as ResourceKind)}>
          <option value="slides">Slides</option>
          <option value="materials">Materials</option>
        </select>
        <input
          placeholder="Label (e.g. Day 1 Deck)"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          required
        />
        <input
          type="url"
          placeholder="https://..."
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          required
        />
        <button type="submit">Add Resource</button>
      </form>
      {error && <p style={{ color: "red" }}>{error}</p>}
      {resources.length === 0 ? (
        <p style={{ margin: "0.25rem 0" }}>No resources yet.</p>
      ) : (
        <ul style={{ margin: "0.25rem 0" }}>
          {resources.map((res) => (
            <li key={res.id} style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}>
              <span>[{res.kind}]</span>
              <a href={res.url} target="_blank" rel="noreferrer">
                {res.label}
              </a>
              <button
                type="button"
                disabled={syncingId === res.id}
                onClick={() => handleSyncToDrive(res.id)}
              >
                {syncingId === res.id ? "Syncing..." : "Sync to Drive"}
              </button>
              <button type="button" onClick={() => handleDelete(res.id)}>
                Delete
              </button>
              {syncedMap[res.id] && (
                <a
                  href={syncedMap[res.id].drive_file_url}
                  target="_blank"
                  rel="noreferrer"
                  style={{ fontSize: "0.85rem", color: "#15803d" }}
                >
                  ✓ Synced to {syncedMap[res.id].folder_path} ↗
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
