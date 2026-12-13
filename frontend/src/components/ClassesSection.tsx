import { useState, type SubmitEvent } from "react";
import { createClass, deleteClass, updateClass } from "../api/client";
import type { CampClass } from "../types";

interface Props {
  campId: number;
  classes: CampClass[];
  onCreated: (campClass: CampClass) => void;
  onUpdated: (campClass: CampClass) => void;
  onDeleted: (classId: number) => void;
}

export function ClassesSection({
  campId,
  classes,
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
      const created = await createClass(campId, { name });
      onCreated(created);
      setName("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create class");
    }
  }

  async function handleSaveEdit(e: SubmitEvent<HTMLFormElement>, classId: number) {
    e.preventDefault();
    setError(null);
    try {
      const updated = await updateClass(campId, classId, { name: editName });
      onUpdated(updated);
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to rename class");
    }
  }

  async function handleDelete(classId: number) {
    setError(null);
    try {
      await deleteClass(campId, classId);
      onDeleted(classId);
      if (editingId === classId) setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete class");
    }
  }

  return (
    <section>
      <h2>Classes</h2>
      <form onSubmit={handleSubmit} style={{ display: "flex", gap: "0.5rem", marginBottom: "0.75rem" }}>
        <input
          placeholder="Class name"
          maxLength={120}
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <button type="submit">Add Class</button>
      </form>
      {error && <p style={{ color: "var(--danger)" }}>{error}</p>}
      {classes.length === 0 ? (
        <p className="muted">No classes yet.</p>
      ) : (
        <ul>
          {classes.map((cls) => (
            <li key={cls.id} className="list-row">
              {editingId === cls.id ? (
                <form
                  onSubmit={(e) => handleSaveEdit(e, cls.id)}
                  style={{ display: "flex", gap: "0.5rem", alignItems: "center", width: "100%" }}
                >
                  <input
                    aria-label="Rename class"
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
                  <span className="list-row-main">{cls.name}</span>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn-compact"
                      onClick={() => {
                        setEditingId(cls.id);
                        setEditName(cls.name);
                      }}
                    >
                      Rename
                    </button>
                    <button type="button" className="btn-compact btn-ghost" onClick={() => handleDelete(cls.id)}>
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
