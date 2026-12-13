import { useState, type SubmitEvent } from "react";
import { createStation, deleteStation, updateStation } from "../api/client";
import type { Station } from "../types";

interface Props {
  campId: number;
  stations: Station[];
  onCreated: (station: Station) => void;
  onUpdated: (station: Station) => void;
  onDeleted: (stationId: number) => void;
}

export function StationsSection({
  campId,
  stations,
  onCreated,
  onUpdated,
  onDeleted,
}: Props) {
  const [name, setName] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    try {
      const created = await createStation(campId, { name });
      onCreated(created);
      setName("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create station");
    }
  }

  async function handleSaveEdit(e: SubmitEvent<HTMLFormElement>, stationId: number) {
    e.preventDefault();
    setError(null);
    try {
      const updated = await updateStation(campId, stationId, { name: editName });
      onUpdated(updated);
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to rename station");
    }
  }

  async function handleDelete(stationId: number) {
    setError(null);
    try {
      await deleteStation(campId, stationId);
      onDeleted(stationId);
      if (editingId === stationId) setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete station");
    }
  }

  return (
    <section>
      <h2>Stations</h2>
      <form onSubmit={handleSubmit} style={{ display: "flex", gap: "0.5rem", marginBottom: "0.75rem" }}>
        <input
          placeholder="Station name"
          maxLength={120}
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <button type="submit">Add Station</button>
      </form>
      {error && <p style={{ color: "var(--danger)" }}>{error}</p>}
      {stations.length === 0 ? (
        <p className="muted">No stations yet.</p>
      ) : (
        <ul>
          {stations.map((station) => (
            <li key={station.id} className="list-row">
              {editingId === station.id ? (
                <form
                  onSubmit={(e) => handleSaveEdit(e, station.id)}
                  style={{ display: "flex", gap: "0.5rem", alignItems: "center", width: "100%" }}
                >
                  <input
                    aria-label="Rename station"
                    maxLength={120}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    required
                  />
                  <button type="submit" className="btn-compact">Save</button>
                  <button type="button" className="btn-compact" onClick={() => setEditingId(null)}>
                    Cancel
                  </button>
                </form>
              ) : (
                <>
                  <span className="list-row-main">{station.name}</span>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn-compact"
                      onClick={() => {
                        setEditingId(station.id);
                        setEditName(station.name);
                      }}
                    >
                      Rename
                    </button>
                    <button type="button" className="btn-compact btn-ghost" onClick={() => handleDelete(station.id)}>
                      Delete
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
