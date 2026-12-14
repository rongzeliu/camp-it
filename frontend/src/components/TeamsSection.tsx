import { useState, type SubmitEvent } from "react";
import { createTeam, deleteTeam } from "../api/client";
import type { CampClass, Station, Team } from "../types";

interface Props {
  campId: number;
  classes: CampClass[];
  stations: Station[];
  teams: Team[];
  onCreated: (team: Team) => void;
  onDeleted: (teamId: number) => void;
}

export function TeamsSection({
  campId,
  classes,
  stations,
  teams,
  onCreated,
  onDeleted,
}: Props) {
  const [name, setName] = useState("");
  const [assignment, setAssignment] = useState("");
  const [error, setError] = useState<string | null>(null);

  const classById = new Map(classes.map((c) => [c.id, c.name]));
  const stationById = new Map(stations.map((s) => [s.id, s.name]));

  function formatAssignment(team: Team): string {
    if (team.class_id !== null) {
      const className = classById.get(team.class_id);
      if (!className || className.trim().toLowerCase() === team.name.trim().toLowerCase()) {
        return "Class";
      }
      return `Class: ${className}`;
    }
    if (team.station_id !== null) {
      const stationName = stationById.get(team.station_id);
      if (!stationName || stationName.trim().toLowerCase() === team.name.trim().toLowerCase()) {
        return "Station";
      }
      return `Station: ${stationName}`;
    }
    return "General";
  }

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    let classId: number | null = null;
    let stationId: number | null = null;
    if (assignment) {
      const [kind, rawId] = assignment.split(":");
      const targetId = Number(rawId);
      if (kind === "class" && !Number.isNaN(targetId)) {
        classId = targetId;
      } else if (kind === "station" && !Number.isNaN(targetId)) {
        stationId = targetId;
      }
    }

    try {
      const created = await createTeam(campId, {
        name,
        class_id: classId,
        station_id: stationId,
      });
      onCreated(created);
      setName("");
      setAssignment("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create team");
    }
  }

  async function handleDelete(teamId: number) {
    setError(null);
    try {
      await deleteTeam(campId, teamId);
      onDeleted(teamId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete team");
    }
  }

  return (
    <section>
      <h2>Teams</h2>
      <p className="muted" style={{ fontSize: "0.875rem", marginBottom: "12px" }}>
        Classes and stations automatically create teams. Add additional general teams below.
      </p>
      <form
        onSubmit={handleSubmit}
        style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.75rem" }}
      >
        <input
          placeholder="Team name"
          maxLength={120}
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <select
          aria-label="Team assignment"
          value={assignment}
          onChange={(e) => setAssignment(e.target.value)}
        >
          <option value="">General (unassigned)</option>
          {classes.length > 0 && (
            <optgroup label="Classes">
              {classes.map((cls) => (
                <option key={`class:${cls.id}`} value={`class:${cls.id}`}>
                  {cls.name}
                </option>
              ))}
            </optgroup>
          )}
          {stations.length > 0 && (
            <optgroup label="Stations">
              {stations.map((station) => (
                <option key={`station:${station.id}`} value={`station:${station.id}`}>
                  {station.name}
                </option>
              ))}
            </optgroup>
          )}
        </select>
        <button type="submit">Add Team</button>
      </form>
      {error && <p style={{ color: "var(--danger)" }}>{error}</p>}
      {teams.length === 0 ? (
        <p className="muted">No teams yet.</p>
      ) : (
        <ul>
          {teams.map((team) => (
            <li key={team.id} className="list-row">
              <span className="list-row-main">
                <strong>{team.name}</strong>{" "}
                <span className="muted">({formatAssignment(team)})</span>
              </span>
              <div className="row-actions">
                <button type="button" className="btn-compact btn-ghost" onClick={() => handleDelete(team.id)}>
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
