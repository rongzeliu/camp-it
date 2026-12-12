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
    <section style={{ marginTop: "2rem" }}>
      <h2>Stations</h2>
      <form onSubmit={handleSubmit} style={{ display: "flex", gap: "0.5rem", marginBottom: "0.75rem" }}>
        <input
          placeholder="Station name (e.g. Crafts)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <button type="submit">Add Station</button>
      </form>
      {error && <p style={{ color: "red" }}>{error}</p>}
      {stations.length === 0 ? (
        <p>No stations yet.</p>
      ) : (
        <ul>
          {stations.map((station) => (
            <li
              key={station.id}
              style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}
            >
              {editingId === station.id ? (
                <form
                  onSubmit={(e) => handleSaveEdit(e, station.id)}
                  style={{ display: "flex", gap: "0.5rem", alignItems: "center", width: "100%" }}
                >
                  <input
                    aria-label="Rename station"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    required
                  />
                  <button type="submit">Save</button>
                  <button type="button" onClick={() => setEditingId(null)}>
                    Cancel
                  </button>
                </form>
              ) : (
                <>
                  <span>{station.name}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(station.id);
                      setEditName(station.name);
                    }}
                  >
                    Rename
                  </button>
                  <button type="button" onClick={() => handleDelete(station.id)}>
                    Delete
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
