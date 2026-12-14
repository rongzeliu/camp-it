import { useEffect, useState, type SubmitEvent } from "react";
import {
  aiPlanRoster,
  createMembership,
  deleteMembership,
  getAiRosterStatus,
  listMemberships,
  updateMembership,
} from "../api/client";
import { showToast } from "../toast";
import type {
  AiRosterAssignment,
  CampMembership,
  MembershipRole,
  Team,
} from "../types";

interface Props {
  campId: number;
  teams: Team[];
}

const ROLES: { value: MembershipRole; label: string }[] = [
  { value: "leader", label: "Leader" },
  { value: "csj", label: "CSJ" },
  { value: "coord", label: "Coord" },
];

function parseBulkNames(raw: string): string[] {
  return raw
    .split(/[\r\n,]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function pickBalancedTeamId(
  teams: Team[],
  counts: Map<number, number>,
): number | null {
  if (teams.length === 0) return null;
  let chosen = teams[0].id;
  let minCount = counts.get(chosen) ?? 0;
  for (let i = 1; i < teams.length; i += 1) {
    const tid = teams[i].id;
    const c = counts.get(tid) ?? 0;
    if (c < minCount) {
      minCount = c;
      chosen = tid;
    }
  }
  counts.set(chosen, minCount + 1);
  return chosen;
}

export function RosterSection({ campId, teams }: Props) {
  const [memberships, setMemberships] = useState<CampMembership[]>([]);
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<MembershipRole>("leader");
  const [teamId, setTeamId] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Bulk import & Gemini AI planner state
  const [showBulk, setShowBulk] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [bulkRole, setBulkRole] = useState<MembershipRole>("leader");
  const [bulkDistribute, setBulkDistribute] = useState(true);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [aiModel, setAiModel] = useState("gemini-3.5-flash");
  const [aiInstructions, setAiInstructions] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiDrafts, setAiDrafts] = useState<AiRosterAssignment[]>([]);

  // Auto-balance, filter & collapsible team groups state
  const [balancing, setBalancing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | MembershipRole>("all");
  const [teamFilter, setTeamFilter] = useState<string>("all");
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    listMemberships(campId)
      .then((data) => {
        if (!cancelled) setMemberships(data);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load roster");
      });
    getAiRosterStatus(campId)
      .then((status) => {
        if (!cancelled) {
          setAiConfigured(status.configured);
          setAiModel(status.model);
        }
      })
      .catch(() => {
        if (!cancelled) setAiConfigured(false);
      });
    return () => {
      cancelled = true;
    };
  }, [campId]);

  const validTeamIds = new Set(teams.map((t) => t.id));

  // Compute per-team headcounts
  const teamCounts = new Map<number, number>();
  for (const t of teams) teamCounts.set(t.id, 0);
  let unassignedCount = 0;
  for (const m of memberships) {
    if (m.team_id !== null && validTeamIds.has(m.team_id)) {
      teamCounts.set(m.team_id, (teamCounts.get(m.team_id) ?? 0) + 1);
    } else {
      unassignedCount += 1;
    }
  }

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    try {
      const created = await createMembership(campId, {
        full_name: fullName.trim(),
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

  async function handleBulkImport(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const names = parseBulkNames(bulkText);
    if (names.length === 0) {
      setError("Paste at least one leader name.");
      return;
    }
    setError(null);
    setBulkBusy(true);
    try {
      const workingCounts = new Map(teamCounts);
      const createdList: CampMembership[] = [];
      for (const name of names) {
        const assignedTeamId =
          bulkDistribute && teams.length > 0
            ? pickBalancedTeamId(teams, workingCounts)
            : null;
        const created = await createMembership(campId, {
          full_name: name,
          role: bulkRole,
          team_id: assignedTeamId,
        });
        createdList.push(created);
      }
      setMemberships((prev) => [...prev, ...createdList]);
      setBulkText("");
      setShowBulk(false);
      showToast(
        `Added ${createdList.length} ${createdList.length === 1 ? "leader" : "leaders"}${
          bulkDistribute && teams.length > 0 ? " distributed evenly across teams" : ""
        }`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to bulk import leaders");
    } finally {
      setBulkBusy(false);
    }
  }

  async function handlePlanWithGemini() {
    if (!bulkText.trim()) {
      setError("Paste leader names, signup rows, or notes before planning with Gemini.");
      return;
    }
    setError(null);
    setAiLoading(true);
    try {
      const plan = await aiPlanRoster(campId, {
        raw_text: bulkText.trim(),
        instructions: aiInstructions.trim() || null,
      });
      setAiSummary(plan.summary);
      setAiDrafts(plan.assignments);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gemini roster planning failed");
    } finally {
      setAiLoading(false);
    }
  }

  async function handleApplyAiPlan() {
    if (aiDrafts.length === 0) return;
    setError(null);
    setBulkBusy(true);
    try {
      const createdList: CampMembership[] = [];
      for (const draft of aiDrafts) {
        const name = draft.full_name.trim();
        if (!name) continue;
        const created = await createMembership(campId, {
          full_name: name,
          role: draft.role,
          team_id: draft.team_id !== null && validTeamIds.has(draft.team_id) ? draft.team_id : null,
        });
        createdList.push(created);
      }
      setMemberships((prev) => [...prev, ...createdList]);
      setAiDrafts([]);
      setAiSummary(null);
      setBulkText("");
      setAiInstructions("");
      setShowBulk(false);
      showToast(
        `Applied ${createdList.length} Gemini-planned ${createdList.length === 1 ? "assignment" : "assignments"}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to apply AI roster plan");
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleAutoBalance() {
    const unassigned = memberships.filter(
      (m) => m.team_id === null || !validTeamIds.has(m.team_id),
    );
    if (unassigned.length === 0 || teams.length === 0) return;
    setError(null);
    setBalancing(true);
    try {
      const workingCounts = new Map(teamCounts);
      const updatedById = new Map<number, CampMembership>();
      for (const m of unassigned) {
        const nextTeamId = pickBalancedTeamId(teams, workingCounts);
        if (nextTeamId === null) break;
        const updated = await updateMembership(campId, m.leader_id, {
          team_id: nextTeamId,
        });
        updatedById.set(m.leader_id, updated);
      }
      setMemberships((prev) =>
        prev.map((m) => updatedById.get(m.leader_id) ?? m),
      );
      showToast(
        `Assigned ${updatedById.size} unassigned ${updatedById.size === 1 ? "leader" : "leaders"} evenly`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to balance teams");
    } finally {
      setBalancing(false);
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

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const visibleMemberships = memberships.filter((m) => {
    if (roleFilter !== "all" && m.role !== roleFilter) return false;
    if (teamFilter === "unassigned") {
      if (m.team_id !== null && validTeamIds.has(m.team_id)) return false;
    } else if (teamFilter !== "all") {
      if (String(m.team_id ?? "") !== teamFilter) return false;
    }
    if (normalizedSearch && !m.leader_name.toLowerCase().includes(normalizedSearch)) {
      return false;
    }
    return true;
  });

  const bulkParsedCount = parseBulkNames(bulkText).length;
  const isFiltering = Boolean(normalizedSearch || roleFilter !== "all" || teamFilter !== "all");

  // Group visible leaders by team (preserving team order, with Unassigned at the end)
  const groupedTeams: { key: string; name: string; members: CampMembership[] }[] = [];
  for (const t of teams) {
    if (teamFilter !== "all" && teamFilter !== String(t.id)) continue;
    const members = visibleMemberships.filter((m) => m.team_id === t.id);
    if (isFiltering && members.length === 0) continue;
    groupedTeams.push({ key: String(t.id), name: t.name, members });
  }
  const unassignedMembers = visibleMemberships.filter(
    (m) => m.team_id === null || !validTeamIds.has(m.team_id),
  );
  if (
    (teamFilter === "all" || teamFilter === "unassigned") &&
    unassignedMembers.length > 0
  ) {
    groupedTeams.push({ key: "unassigned", name: "Unassigned", members: unassignedMembers });
  }

  const allExpanded =
    groupedTeams.length > 0 && groupedTeams.every((g) => expandedGroups.has(g.key));

  function toggleGroup(key: string) {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function toggleExpandAll() {
    if (allExpanded) {
      setExpandedGroups(new Set());
    } else {
      setExpandedGroups(new Set(groupedTeams.map((g) => g.key)));
    }
  }

  return (
    <section style={{ marginTop: "2rem" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
          flexWrap: "wrap",
          marginBottom: "12px",
        }}
      >
        <div style={{ display: "flex", alignItems: "baseline", gap: "8px" }}>
          <h2 style={{ margin: 0 }}>Roster &amp; Roles</h2>
          <span
            className="muted"
            style={{ fontVariantNumeric: "tabular-nums", fontSize: "0.95rem", fontWeight: 700 }}
          >
            {memberships.length}
          </span>
        </div>
        <div className="row-actions" style={{ flexWrap: "wrap" }}>
          {groupedTeams.length > 0 && !isFiltering && (
            <button
              type="button"
              className="btn-compact btn-ghost"
              onClick={toggleExpandAll}
            >
              {allExpanded ? "Collapse all" : "Expand all"}
            </button>
          )}
          {unassignedCount > 0 && teams.length > 0 && (
            <button
              type="button"
              className="btn-compact"
              disabled={balancing}
              onClick={handleAutoBalance}
            >
              {balancing
                ? "Balancing..."
                : `Auto-balance unassigned (${unassignedCount})`}
            </button>
          )}
          <button
            type="button"
            className="btn-compact"
            onClick={() => setShowBulk((v) => !v)}
          >
            {showBulk ? "Close Bulk Add" : "Bulk Add Leaders"}
          </button>
        </div>
      </div>

      {/* Collapsible Bulk Import & Gemini AI Planner */}
      {showBulk && (
        <div
          style={{
            padding: "16px",
            marginBottom: "16px",
            background: "var(--surface)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-lg)",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          <form onSubmit={handleBulkImport} className="form-stack">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "8px", flexWrap: "wrap" }}>
              <strong>Bulk Add &amp; Gemini Roster Planner</strong>
              <span className="muted" style={{ fontSize: "0.85rem", fontVariantNumeric: "tabular-nums" }}>
                {bulkParsedCount} {bulkParsedCount === 1 ? "line" : "lines"} · {aiConfigured ? `Gemini ready (${aiModel})` : "Set GEMINI_API_KEY for AI"}
              </span>
            </div>
            <textarea
              aria-label="Leader names or signup sheet rows"
              placeholder="Paste leader names (one per line) or messy signup notes with preferences/roles for Gemini AI"
              rows={5}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              style={{ width: "100%", resize: "vertical", fontFamily: "inherit" }}
              required
            />
            <input
              aria-label="Gemini assignment instructions"
              placeholder="Optional Gemini instructions (e.g., split 40 leaders evenly, pair returning leaders with Grade 3–4)"
              maxLength={500}
              value={aiInstructions}
              onChange={(e) => setAiInstructions(e.target.value)}
            />
            <div style={{ display: "flex", gap: "12px", alignItems: "center", flexWrap: "wrap" }}>
              <select
                aria-label="Default role for bulk import"
                value={bulkRole}
                onChange={(e) => setBulkRole(e.target.value as MembershipRole)}
              >
                {ROLES.map((r) => (
                  <option key={r.value} value={r.value}>
                    Role: {r.label}
                  </option>
                ))}
              </select>
              {teams.length > 0 && (
                <label style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontSize: "0.875rem", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={bulkDistribute}
                    onChange={(e) => setBulkDistribute(e.target.checked)}
                    style={{ width: "16px", height: "16px", minHeight: "auto", margin: 0 }}
                  />
                  <span>Distribute evenly across {teams.length} {teams.length === 1 ? "team" : "teams"}</span>
                </label>
              )}
              <button
                type="button"
                className="btn-primary"
                disabled={aiLoading || bulkBusy || !bulkText.trim()}
                onClick={handlePlanWithGemini}
              >
                {aiLoading ? "Planning with Gemini..." : "Plan with Gemini AI"}
              </button>
              <button type="submit" disabled={bulkBusy || aiLoading || bulkParsedCount === 0}>
                {bulkBusy ? "Adding..." : `Quick Add (${bulkParsedCount || 0})`}
              </button>
            </div>
          </form>

          {aiDrafts.length > 0 && (
            <div
              style={{
                borderTop: "1px solid var(--border)",
                paddingTop: "12px",
                display: "flex",
                flexDirection: "column",
                gap: "10px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <div>
                  <strong>Gemini Preview ({aiDrafts.length})</strong>
                  {aiSummary && (
                    <p className="muted" style={{ margin: "2px 0 0", fontSize: "0.85rem" }}>
                      {aiSummary}
                    </p>
                  )}
                </div>
                <div className="row-actions">
                  <button
                    type="button"
                    className="btn-compact btn-ghost"
                    disabled={bulkBusy}
                    onClick={() => {
                      setAiDrafts([]);
                      setAiSummary(null);
                    }}
                  >
                    Discard
                  </button>
                  <button
                    type="button"
                    className="btn-compact btn-primary"
                    disabled={bulkBusy}
                    onClick={handleApplyAiPlan}
                  >
                    {bulkBusy ? "Applying..." : `Apply All (${aiDrafts.length})`}
                  </button>
                </div>
              </div>
              <ul>
                {aiDrafts.map((draft, idx) => (
                  <li key={`${draft.full_name}-${idx}`} className="list-row">
                    <div className="list-row-main" style={{ minWidth: 0 }}>
                      <strong style={{ overflowWrap: "anywhere" }}>{draft.full_name}</strong>
                      {draft.reason && (
                        <div className="muted" style={{ fontSize: "0.8rem", overflowWrap: "anywhere" }}>
                          {draft.reason}
                        </div>
                      )}
                    </div>
                    <div className="row-actions" style={{ flexWrap: "wrap" }}>
                      <select
                        aria-label={`Planned role for ${draft.full_name}`}
                        value={draft.role}
                        style={{ minHeight: "2rem" }}
                        onChange={(e) => {
                          const nextRole = e.target.value as MembershipRole;
                          setAiDrafts((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, role: nextRole } : item)),
                          );
                        }}
                      >
                        {ROLES.map((r) => (
                          <option key={r.value} value={r.value}>
                            {r.label}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label={`Planned team for ${draft.full_name}`}
                        value={draft.team_id ?? ""}
                        style={{ minHeight: "2rem" }}
                        onChange={(e) => {
                          const nextTid = e.target.value ? Number(e.target.value) : null;
                          setAiDrafts((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, team_id: nextTid } : item)),
                          );
                        }}
                      >
                        <option value="">No team</option>
                        {teams.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="btn-compact btn-ghost"
                        onClick={() => setAiDrafts((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Single Leader Add Form */}
      <form
        onSubmit={handleSubmit}
        style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "12px" }}
      >
        <input
          placeholder="Leader full name"
          maxLength={120}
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

      {/* Search & Filter Controls (shown when roster has > 5 leaders) */}
      {memberships.length > 5 && (
        <div
          style={{
            display: "flex",
            gap: "8px",
            flexWrap: "wrap",
            alignItems: "center",
            marginBottom: "12px",
          }}
        >
          <input
            aria-label="Search roster"
            placeholder="Filter by name"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ flex: "1 1 12rem", minHeight: "2.25rem" }}
          />
          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as "all" | MembershipRole)}
            style={{ minHeight: "2.25rem" }}
          >
            <option value="all">All roles</option>
            {ROLES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by team"
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            style={{ minHeight: "2.25rem" }}
          >
            <option value="all">All teams</option>
            <option value="unassigned">Unassigned</option>
            {teams.map((t) => (
              <option key={t.id} value={String(t.id)}>
                {t.name} ({teamCounts.get(t.id) ?? 0})
              </option>
            ))}
          </select>
          {(searchQuery || roleFilter !== "all" || teamFilter !== "all") && (
            <button
              type="button"
              className="btn-compact btn-ghost"
              onClick={() => {
                setSearchQuery("");
                setRoleFilter("all");
                setTeamFilter("all");
              }}
            >
              Reset
            </button>
          )}
        </div>
      )}

      {error && <p style={{ color: "var(--danger)", marginBottom: "8px" }}>{error}</p>}

      {memberships.length === 0 ? (
        <p className="muted">No leaders in roster yet.</p>
      ) : groupedTeams.length === 0 ? (
        <p className="muted">No leaders match the current filter.</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column" }}>
          {groupedTeams.map((group) => {
            const isOpen = isFiltering || expandedGroups.has(group.key);
            return (
              <div
                key={group.key}
                style={{ borderBottom: "1px solid var(--border)" }}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => toggleGroup(group.key)}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "12px",
                    padding: "12px 4px",
                    background: "transparent",
                    border: "none",
                    borderRadius: 0,
                    color: "var(--text-primary)",
                    textAlign: "left",
                    cursor: "pointer",
                  }}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 16 16"
                      fill="none"
                      aria-hidden="true"
                      style={{
                        flexShrink: 0,
                        color: "var(--text-muted)",
                        transform: isOpen ? "rotate(90deg)" : "rotate(0deg)",
                        transition: "transform 150ms ease",
                      }}
                    >
                      <path
                        d="M6 4l4 4-4 4"
                        stroke="currentColor"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <strong style={{ overflowWrap: "anywhere" }}>{group.name}</strong>
                  </span>
                  <span
                    className="muted"
                    style={{
                      flexShrink: 0,
                      fontSize: "0.85rem",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {group.members.length} {group.members.length === 1 ? "leader" : "leaders"}
                  </span>
                </button>

                {isOpen && (
                  <div style={{ paddingLeft: "24px", paddingBottom: "8px" }}>
                    {group.members.length === 0 ? (
                      <p className="muted" style={{ fontSize: "0.85rem", margin: "4px 0 8px" }}>
                        No leaders assigned to this team yet.
                      </p>
                    ) : (
                      <ul>
                        {group.members.map((m) => (
                          <li key={m.leader_id} className="list-row">
                            <span
                              className="list-row-main"
                              style={{ minWidth: 0, overflowWrap: "anywhere", fontWeight: 600 }}
                            >
                              {m.leader_name}
                            </span>
                            <div className="row-actions" style={{ flexWrap: "wrap" }}>
                              <select
                                aria-label={`Role for ${m.leader_name}`}
                                value={m.role}
                                style={{ minHeight: "2.1rem" }}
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
                                value={
                                  m.team_id !== null && validTeamIds.has(m.team_id)
                                    ? String(m.team_id)
                                    : ""
                                }
                                style={{ minHeight: "2.1rem" }}
                                onChange={(e) => handleTeamChange(m.leader_id, e.target.value)}
                              >
                                <option value="">No team</option>
                                {teams.map((t) => (
                                  <option key={t.id} value={t.id}>
                                    {t.name}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                className="btn-compact btn-ghost"
                                onClick={() => handleDelete(m.leader_id)}
                              >
                                Remove
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
