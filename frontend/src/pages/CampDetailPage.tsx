import { useEffect, useState, type SubmitEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  cloneCamp,
  getCamp,
  listClasses,
  listStations,
  listTeams,
  setCampDriveFolder,
} from "../api/client";
import { CalendarsSection } from "../components/CalendarsSection";
import { ClassesSection } from "../components/ClassesSection";
import { RosterSection } from "../components/RosterSection";
import { StationsSection } from "../components/StationsSection";
import { TeamsSection } from "../components/TeamsSection";
import { getCampSession } from "../session";
import type { Camp, CampClass, Station, Team } from "../types";

export function CampDetailPage() {
  const { campId } = useParams();
  const navigate = useNavigate();
  const [camp, setCamp] = useState<Camp | null>(null);
  const [classes, setClasses] = useState<CampClass[]>([]);
  const [stations, setStations] = useState<Station[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [driveInput, setDriveInput] = useState("");
  const [driveMessage, setDriveMessage] = useState<string | null>(null);
  const [cloneName, setCloneName] = useState("");
  const [cloneCode, setCloneCode] = useState("");
  const [cloneStart, setCloneStart] = useState("");
  const [cloneEnd, setCloneEnd] = useState("");
  const [cloneError, setCloneError] = useState<string | null>(null);

  const id = Number(campId);
  const isInvalidId = !campId || Number.isNaN(id);
  const session = getCampSession();
  const canViewTasks = !(session && session.camp_id === id && session.role === "leader");

  useEffect(() => {
    if (isInvalidId) return;

    let cancelled = false;
    Promise.all([getCamp(id), listClasses(id), listStations(id), listTeams(id)])
      .then(([campData, classData, stationData, teamData]) => {
        if (cancelled) return;
        setCamp(campData);
        setDriveInput(campData.drive_folder_id ?? "");
        setClasses(classData);
        setStations(stationData);
        setTeams(teamData);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load camp");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, isInvalidId]);

  if (isInvalidId) return <p>Invalid camp ID</p>;
  if (loading) return <p>Loading camp...</p>;
  if (error) return <p>Error: {error}</p>;
  if (!camp) return <p>Camp not found</p>;

  async function handleSaveDriveFolder(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!camp) return;
    setDriveMessage(null);
    try {
      const updated = await setCampDriveFolder(camp.id, driveInput.trim() || null);
      setCamp(updated);
      setDriveInput(updated.drive_folder_id ?? "");
      setDriveMessage(updated.drive_folder_id ? "Drive folder saved." : "Drive folder cleared.");
    } catch (err) {
      setDriveMessage(err instanceof Error ? err.message : "Failed to save Drive folder");
    }
  }

  async function handleCloneCamp(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!camp) return;
    setCloneError(null);
    try {
      const created = await cloneCamp(camp.id, {
        name: cloneName,
        join_code: cloneCode,
        start_date: cloneStart,
        end_date: cloneEnd,
      });
      setCloneName("");
      setCloneCode("");
      setCloneStart("");
      setCloneEnd("");
      navigate(`/camps/${created.id}`);
    } catch (err) {
      setCloneError(err instanceof Error ? err.message : "Failed to clone camp");
    }
  }

  return (
    <main style={{ padding: "2rem", fontFamily: "system-ui" }}>
      <Link to="/">← Back to camps</Link>
      <h1>{camp.name}</h1>
      <p>Join code: {camp.join_code}</p>
      <p>
        {camp.start_date} to {camp.end_date}
      </p>
      <p style={{ display: "flex", gap: "1rem", flexWrap: "wrap" }}>
        <Link to={`/camps/${camp.id}/points`}>Points &amp; Ledger</Link>
        <Link to={`/camps/${camp.id}/leaderboard`}>Big-Screen Leaderboard</Link>
        {canViewTasks && <Link to={`/camps/${camp.id}/tasks`}>Tasks (CSJ/Coord)</Link>}
      </p>

      <CalendarsSection campId={camp.id} />

      <ClassesSection
        campId={camp.id}
        classes={classes}
        onCreated={(cls) => setClasses((prev) => [...prev, cls])}
        onDeleted={(classId) => setClasses((prev) => prev.filter((c) => c.id !== classId))}
      />

      <StationsSection
        campId={camp.id}
        stations={stations}
        onCreated={(station) => setStations((prev) => [...prev, station])}
        onDeleted={(stationId) => setStations((prev) => prev.filter((s) => s.id !== stationId))}
      />

      <TeamsSection
        campId={camp.id}
        classes={classes}
        stations={stations}
        teams={teams}
        onCreated={(team) => setTeams((prev) => [...prev, team])}
        onDeleted={(teamId) => setTeams((prev) => prev.filter((t) => t.id !== teamId))}
      />

      <RosterSection campId={camp.id} teams={teams} />

      <section style={{ marginTop: "2rem" }}>
        <h2>Google Drive Sync Folder</h2>
        <p style={{ marginBottom: "0.75rem" }}>
          Paste an existing Google Drive folder URL or ID. Synced block resources will be filed into{" "}
          <code>&lt;Station&gt; / Day &lt;N&gt;</code>.
        </p>
        <form onSubmit={handleSaveDriveFolder} style={{ display: "flex", gap: "0.5rem" }}>
          <input
            placeholder="https://drive.google.com/drive/folders/... or folder ID"
            value={driveInput}
            onChange={(e) => setDriveInput(e.target.value)}
          />
          <button type="submit">Save Folder</button>
        </form>
        {camp.drive_folder_id && (
          <p style={{ marginTop: "0.5rem" }}>
            Linked folder:{" "}
            <a
              href={`https://drive.google.com/drive/folders/${camp.drive_folder_id}`}
              target="_blank"
              rel="noreferrer"
            >
              {camp.drive_folder_id} ↗
            </a>
          </p>
        )}
        {driveMessage && <p style={{ marginTop: "0.5rem" }}>{driveMessage}</p>}
      </section>

      <section style={{ marginTop: "2rem" }}>
        <h2>Copy Camp Structure</h2>
        <p style={{ marginBottom: "0.75rem" }}>
          Create a new camp with all of this camp&apos;s calendars, classes, stations, and teams pre-copied.
        </p>
        <form onSubmit={handleCloneCamp} style={{ display: "flex", gap: "0.5rem" }}>
          <input
            placeholder="New camp name (e.g. Summer Camp 2028)"
            value={cloneName}
            onChange={(e) => setCloneName(e.target.value)}
            required
          />
          <input
            placeholder="New join code"
            value={cloneCode}
            onChange={(e) => setCloneCode(e.target.value)}
            required
          />
          <input
            type="date"
            aria-label="New camp start date"
            value={cloneStart}
            onChange={(e) => setCloneStart(e.target.value)}
            required
          />
          <input
            type="date"
            aria-label="New camp end date"
            value={cloneEnd}
            onChange={(e) => setCloneEnd(e.target.value)}
            required
          />
          <button type="submit">Duplicate Camp</button>
        </form>
        {cloneError && <p style={{ color: "red", marginTop: "0.5rem" }}>{cloneError}</p>}
      </section>
    </main>
  );
}
