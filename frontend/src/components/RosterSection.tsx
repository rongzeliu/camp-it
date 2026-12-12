import { useEffect, useState, type SubmitEvent } from "react";
import {
  createMembership,
  deleteMembership,
  listMemberships,
  updateMembership,
} from "../api/client";
import type { CampMembership, MembershipRole, Team } from "../types";

interface Props {
  campId: number;
  teams: Team[];
}

const ROLES: { value: MembershipRole; label: string }[] = [
  { value: "leader", label: "Leader" },
  { value: "csj", label: "CSJ" },
  { value: "coord", label: "Coord" },
];

export function RosterSection({ campId, teams }: Props) {
  const [memberships, setMemberships] = useState<CampMembership[]>([]);
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<MembershipRole>("leader");
  const [teamId, setTeamId] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listMemberships(campId)
      .then((data) => {
        if (!cancelled) setMemberships(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load roster");
      });
    return () => {
      cancelled = true;
    };
  }, [campId]);

  const validTeamIds = new Set(teams.map((t) => t.id));

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    try {
      const created = await createMembership(campId, {
        full_name: fullName,
        role,
        team_id: teamId ? Number(teamId) : null,
      });
      setMemberships((prev) => [...prev, created]);
      setFullName("");
      setRole("leader");
      setTeamId("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add leader to roster");
    }
  }

  async function handleRoleChange(leaderId: number, nextRole: MembershipRole) {
    setError(null);
    try {
      const updated = await updateMembership(campId, leaderId, { role: nextRole });
      setMemberships((prev) =>
        prev.map((m) => (m.leader_id === leaderId ? updated : m)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update role");
    }
  }

  async function handleTeamChange(leaderId: number, rawTeamId: string) {
    setError(null);
    try {
      const updated = await updateMembership(campId, leaderId, {
        team_id: rawTeamId ? Number(rawTeamId) : null,
      });
      setMemberships((prev) =>
        prev.map((m) => (m.leader_id === leaderId ? updated : m)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update team");
    }
  }

  async function handleDelete(leaderId: number) {
    setError(null);
    try {
      await deleteMembership(campId, leaderId);
      setMemberships((prev) => prev.filter((m) => m.leader_id !== leaderId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove leader");
    }
  }

  return (
    <section style={{ marginTop: "2rem" }}>
      <h2>Roster &amp; Roles</h2>
      <form
        onSubmit={handleSubmit}
        style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.75rem" }}
      >
        <input
          placeholder="Leader full name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          required
        />
        <select
          aria-label="New leader role"
          value={role}
          onChange={(e) => setRole(e.target.value as MembershipRole)}
        >
          {ROLES.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
        <select
          aria-label="New leader team"
          value={teamId}
          onChange={(e) => setTeamId(e.target.value)}
        >
          <option value="">No team</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <button type="submit">Add to Roster</button>
      </form>
      {error && <p style={{ color: "red" }}>{error}</p>}
      {memberships.length === 0 ? (
        <p>No leaders in roster yet.</p>
      ) : (
        <ul>
          {memberships.map((m) => (
            <li
              key={m.leader_id}
              style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap", marginBottom: "0.4rem" }}
            >
              <strong>{m.leader_name}</strong>
              <select
                aria-label={`Role for ${m.leader_name}`}
                value={m.role}
                onChange={(e) =>
                  handleRoleChange(m.leader_id, e.target.value as MembershipRole)
                }
              >
                {ROLES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
              <select
                aria-label={`Team for ${m.leader_name}`}
                value={m.team_id !== null && validTeamIds.has(m.team_id) ? m.team_id : ""}
                onChange={(e) => handleTeamChange(m.leader_id, e.target.value)}
              >
                <option value="">No team</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <button type="button" onClick={() => handleDelete(m.leader_id)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
