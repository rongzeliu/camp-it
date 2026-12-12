import { useState, type SubmitEvent } from "react";
import { createClass, deleteClass } from "../api/client";
import type { CampClass } from "../types";

interface Props {
  campId: number;
  classes: CampClass[];
  onCreated: (campClass: CampClass) => void;
  onDeleted: (classId: number) => void;
}

export function ClassesSection({ campId, classes, onCreated, onDeleted }: Props) {
  const [name, setName] = useState("");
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

  async function handleDelete(classId: number) {
    setError(null);
    try {
      await deleteClass(campId, classId);
      onDeleted(classId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete class");
    }
  }

  return (
    <section style={{ marginTop: "2rem" }}>
      <h2>Classes</h2>
      <form onSubmit={handleSubmit} style={{ display: "flex", gap: "0.5rem", marginBottom: "0.75rem" }}>
        <input
          placeholder="Class name (e.g. Grade 1)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <button type="submit">Add Class</button>
      </form>
      {error && <p style={{ color: "red" }}>{error}</p>}
      {classes.length === 0 ? (
        <p>No classes yet.</p>
      ) : (
        <ul>
          {classes.map((cls) => (
            <li key={cls.id} style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
              <span>{cls.name}</span>
              <button type="button" onClick={() => handleDelete(cls.id)}>
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
