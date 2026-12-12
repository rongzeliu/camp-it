import { useState, type SubmitEvent } from "react";
import { deleteOverride, upsertOverride } from "../api/client";
import type { CampMembership, LeaderOverride, Station, TimeBlock } from "../types";

interface Props {
  campId: number;
  calendarId: number;
  blocks: TimeBlock[];
  memberships: CampMembership[];
  stations: Station[];
  overrides: LeaderOverride[];
  canEdit: boolean;
  onUpsert: (saved: LeaderOverride) => void;
  onDelete: (blockId: number, leaderId: number) => void;
}

export function LeaderOverridesPanel({
  campId,
  calendarId,
  blocks,
  memberships,
  stations,
  overrides,
  canEdit,
  onUpsert,
  onDelete,
}: Props) {
  const [blockId, setBlockId] = useState("");
  const [leaderId, setLeaderId] = useState("");
  const [stationId, setStationId] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const blockById = new Map(blocks.map((b) => [b.id, b]));

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    try {
      const saved = await upsertOverride(
        campId,
        calendarId,
        Number(blockId),
        Number(leaderId),
        {
          station_id: stationId ? Number(stationId) : null,
          note: note.trim() ? note.trim() : null,
        },
      );
      onUpsert(saved);
      setNote("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save override");
    }
  }

  async function handleDelete(bId: number, lId: number) {
    setError(null);
    try {
      await deleteOverride(campId, calendarId, bId, lId);
      onDelete(bId, lId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete override");
    }
  }

  const canCreate = blocks.length > 0 && memberships.length > 0;

  return (
    <section style={{ marginTop: "1.5rem" }}>
      <h2>One-Off Leader Overrides</h2>
      <p style={{ marginBottom: "0.75rem", color: "#64748b" }}>
        Move a specific leader to a different station (or add a note) for one time block without changing their team.
      </p>

      {canEdit && (
        <form
          onSubmit={handleSubmit}
          style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.75rem" }}
        >
          <select
            aria-label="Override time block"
            value={blockId}
            onChange={(e) => setBlockId(e.target.value)}
            disabled={!canCreate}
            required
          >
            <option value="">Select block...</option>
            {blocks.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </select>
          <select
            aria-label="Override leader"
            value={leaderId}
            onChange={(e) => setLeaderId(e.target.value)}
            disabled={!canCreate}
            required
          >
            <option value="">Select leader...</option>
            {memberships.map((m) => (
              <option key={m.leader_id} value={m.leader_id}>
                {m.leader_name}
              </option>
            ))}
          </select>
          <select
            aria-label="Override station"
            value={stationId}
            onChange={(e) => setStationId(e.target.value)}
            disabled={!canCreate}
          >
            <option value="">No station (floating / break)</option>
            {stations.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <input
            placeholder="Note (e.g. Covering lunch break)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={!canCreate}
          />
          <button type="submit" disabled={!canCreate}>
            Save Override
          </button>
        </form>
      )}
      {error && <p style={{ color: "red" }}>{error}</p>}

      {overrides.length === 0 ? (
        <p>No leader overrides for this calendar.</p>
      ) : (
        <ul>
          {overrides.map((ov) => {
            const blk = blockById.get(ov.time_block_id);
            return (
              <li
                key={`${ov.time_block_id}:${ov.leader_id}`}
                style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}
              >
                <strong>{ov.leader_name}</strong>
                <span>on {blk ? blk.title : `Block #${ov.time_block_id}`}</span>
                <span>→ {ov.station_name ?? "Floating / Off-station"}</span>
                {ov.note && <span style={{ color: "#64748b" }}>({ov.note})</span>}
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => handleDelete(ov.time_block_id, ov.leader_id)}
                  >
                    Remove
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
