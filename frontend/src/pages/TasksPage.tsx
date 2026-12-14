import { useEffect, useState, type SubmitEvent } from "react";
import { Link, useParams } from "react-router-dom";
import {
  createTask,
  deleteTask,
  getCamp,
  listCalendars,
  listMemberships,
  listTasks,
  listTimeBlocks,
  updateTask,
} from "../api/client";
import { CampNav } from "../components/CampNav";
import { SubpageSkeleton } from "../components/PageSkeleton";
import { formatDate } from "../dates";
import { getCampSession } from "../session";
import type { Camp, CampMembership, Task, TaskStatus, TimeBlock } from "../types";

const STATUS_OPTIONS: { value: TaskStatus; label: string }[] = [
  { value: "todo", label: "To Do" },
  { value: "in_progress", label: "In Progress" },
  { value: "done", label: "Done" },
];

const TASKS_PAGE_SIZE = 50;

export function TasksPage() {
  const { campId } = useParams();
  const id = Number(campId);
  const isInvalidId = !campId || Number.isNaN(id);
  const session = getCampSession();
  const isBlockedLeader = session !== null && session.camp_id === id && session.role === "leader";

  const [camp, setCamp] = useState<Camp | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [memberships, setMemberships] = useState<CampMembership[]>([]);
  const [timeBlocks, setTimeBlocks] = useState<TimeBlock[]>([]);
  const [statusFilter, setStatusFilter] = useState<"all" | TaskStatus>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [timeBlockId, setTimeBlockId] = useState("");
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [visibleTaskCount, setVisibleTaskCount] = useState(TASKS_PAGE_SIZE);

  useEffect(() => {
    if (isInvalidId || isBlockedLeader) return;

    let cancelled = false;
    Promise.all([getCamp(id), listTasks(id), listMemberships(id), listCalendars(id)])
      .then(async ([campData, taskData, memberData, calendars]) => {
        const blockLists = await Promise.all(
          calendars.map((cal) => listTimeBlocks(id, cal.id)),
        );
        if (cancelled) return;
        setCamp(campData);
        setTasks(taskData);
        setMemberships(memberData);
        setTimeBlocks(blockLists.flat());
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load tasks");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, isInvalidId, isBlockedLeader]);

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    try {
      const created = await createTask(id, {
        title,
        due_date: dueDate ? dueDate : null,
        assignee_leader_id: assigneeId ? Number(assigneeId) : null,
        time_block_id: timeBlockId ? Number(timeBlockId) : null,
        description: description.trim() ? description.trim() : null,
      });
      setTasks((prev) => [created, ...prev]);
      setTitle("");
      setDueDate("");
      setAssigneeId("");
      setTimeBlockId("");
      setDescription("");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to create task");
    }
  }

  async function handleStatusChange(taskId: number, status: TaskStatus) {
    setFormError(null);
    try {
      const updated = await updateTask(id, taskId, { status });
      setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to update task");
    }
  }

  async function handleAssigneeChange(taskId: number, rawLeaderId: string) {
    setFormError(null);
    try {
      const updated = await updateTask(id, taskId, {
        assignee_leader_id: rawLeaderId ? Number(rawLeaderId) : null,
      });
      setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to reassign task");
    }
  }

  async function handleDelete(taskId: number) {
    setFormError(null);
    try {
      await deleteTask(id, taskId);
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to delete task");
    }
  }

  if (isInvalidId) return <p>Invalid camp ID.</p>;
  if (isBlockedLeader) {
    return (
      <main>
        <Link to={`/camps/${id}`}>← Back to camp</Link>
        <h1>Tasks</h1>
        <p style={{ color: "var(--danger)" }}>Tasks are restricted to CSJs and Coords.</p>
      </main>
    );
  }
  if (loading) return <SubpageSkeleton />;
  if (error) return <main><p style={{ color: "var(--danger)" }}>Error: {error}</p></main>;
  if (!camp) return <main><p>Camp not found.</p></main>;

  const visibleTasks =
    statusFilter === "all" ? tasks : tasks.filter((t) => t.status === statusFilter);

  return (
    <main>
      <CampNav campId={id} />
      <h1>{camp.name} — Tasks</h1>

      <section>
        <h2>Add Task</h2>
        <form
          onSubmit={handleSubmit}
          style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginBottom: "0.75rem" }}
        >
          <input
            placeholder="Task title"
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <input
            type="date"
            aria-label="Due date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
          <select
            aria-label="Assignee"
            value={assigneeId}
            onChange={(e) => setAssigneeId(e.target.value)}
          >
            <option value="">Unassigned</option>
            {memberships.map((m) => (
              <option key={m.leader_id} value={m.leader_id}>
                {m.leader_name} ({m.role})
              </option>
            ))}
          </select>
          <select
            aria-label="Linked time block"
            value={timeBlockId}
            onChange={(e) => setTimeBlockId(e.target.value)}
          >
            <option value="">No linked block</option>
            {[...timeBlocks]
              .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime())
              .map((b) => (
                <option key={b.id} value={b.id}>
                  {new Date(b.starts_at).toLocaleString([], {
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}{" "}
                  — {b.title}
                </option>
              ))}
          </select>
          <input
            placeholder="Notes (optional)"
            maxLength={500}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <button type="submit">Add Task</button>
        </form>
        {formError && <p style={{ color: "var(--danger)" }}>{formError}</p>}
      </section>

      <section style={{ marginTop: "2rem" }}>
        <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap", marginBottom: "1rem" }}>
          <h2 style={{ margin: 0, marginRight: "0.5rem" }}>Tasks</h2>
          {(
            [
              ["all", "All"],
              ["todo", "To Do"],
              ["in_progress", "In Progress"],
              ["done", "Done"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              style={{ fontWeight: statusFilter === key ? "bold" : "normal" }}
            >
              {label}
            </button>
          ))}
        </div>

        {visibleTasks.length === 0 ? (
          <p className="muted">No tasks in this view.</p>
        ) : (
          <>
            <ul>
              {visibleTasks.slice(0, visibleTaskCount).map((task) => (
                <li
                  key={task.id}
                  style={{
                    marginBottom: "0.75rem",
                    display: "flex",
                    gap: "0.5rem",
                    alignItems: "center",
                    flexWrap: "wrap",
                  }}
                >
                  <strong
                    style={{
                      textDecoration: task.status === "done" ? "line-through" : "none",
                      opacity: task.status === "done" ? 0.65 : 1,
                      minWidth: 0,
                      overflowWrap: "anywhere",
                    }}
                  >
                    {task.title}
                  </strong>
                  {task.due_date && <span className="muted">(Due {formatDate(task.due_date)})</span>}
                  {task.time_block_title && (
                    <span className="meta-tag accent" style={{ maxWidth: "100%", overflowWrap: "anywhere" }}>
                      {task.time_block_title}
                    </span>
                  )}
                  <select
                    aria-label={`Status for ${task.title}`}
                    value={task.status}
                    onChange={(e) => handleStatusChange(task.id, e.target.value as TaskStatus)}
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={`Assignee for ${task.title}`}
                    value={task.assignee_leader_id ?? ""}
                    onChange={(e) => handleAssigneeChange(task.id, e.target.value)}
                  >
                    <option value="">Unassigned</option>
                    {memberships.map((m) => (
                      <option key={m.leader_id} value={m.leader_id}>
                        {m.leader_name}
                      </option>
                    ))}
                  </select>
                  <button type="button" className="btn-compact btn-ghost" onClick={() => handleDelete(task.id)}>
                    Delete
                  </button>
                  {task.description && (
                    <div
                      className="muted"
                      style={{ width: "100%", fontSize: "0.9rem", overflowWrap: "anywhere" }}
                    >
                      {task.description}
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {visibleTasks.length > visibleTaskCount && (
              <button
                type="button"
                className="btn-compact"
                style={{ marginTop: "8px" }}
                onClick={() => setVisibleTaskCount((c) => c + TASKS_PAGE_SIZE)}
              >
                Show more ({visibleTasks.length - visibleTaskCount} remaining)
              </button>
            )}
          </>
        )}
      </section>
    </main>
  );
}
