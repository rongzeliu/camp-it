import { useEffect, useState, type SubmitEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  cloneCamp,
  getCamp,
  listClasses,
  listStations,
  listTeams,
  setCampDriveFolder,
  updateCamp,
} from "../api/client";
import { CalendarsSection } from "../components/CalendarsSection";
import { CampNav } from "../components/CampNav";
import { ClassesSection } from "../components/ClassesSection";
import { DateRangeField } from "../components/DateRangeField";
import { CampDetailSkeleton } from "../components/PageSkeleton";
import { RosterSection } from "../components/RosterSection";
import { ScreenshotImportModal } from "../components/ScreenshotImportModal";
import { StationsSection } from "../components/StationsSection";
import { TeamsSection } from "../components/TeamsSection";
import { formatDateRange } from "../dates";
import { showToast } from "../toast";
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
  const [editingCamp, setEditingCamp] = useState(false);
  const [showJoinCode, setShowJoinCode] = useState(false);
  const [editName, setEditName] = useState("");
  const [editCode, setEditCode] = useState("");
  const [editStart, setEditStart] = useState("");
  const [editEnd, setEditEnd] = useState("");
  const [editIncludeWeekends, setEditIncludeWeekends] = useState(true);
  const [editCampError, setEditCampError] = useState<string | null>(null);
  const [rosterVersion, setRosterVersion] = useState(0);
  const [importModalOpen, setImportModalOpen] = useState(false);

  const id = Number(campId);
  const isInvalidId = !campId || Number.isNaN(id);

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

  if (isInvalidId) return <main><p>Invalid camp ID</p></main>;
  if (loading) return <CampDetailSkeleton />;
  if (error) return <main><p style={{ color: "var(--danger)" }}>Error: {error}</p></main>;
  if (!camp) return <main><p>Camp not found</p></main>;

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
    if (!cloneStart || !cloneEnd) {
      setCloneError("Select start and end dates.");
      return;
    }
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

  function startEditingCamp() {
    if (!camp) return;
    setEditCampError(null);
    setEditName(camp.name);
    setEditCode(camp.join_code);
    setEditStart(camp.start_date);
    setEditEnd(camp.end_date);
    setEditIncludeWeekends(camp.include_weekends);
    setEditingCamp(true);
  }

  async function handleSaveCamp(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!camp) return;
    if (!editStart || !editEnd) {
      setEditCampError("Select start and end dates.");
      return;
    }
    setEditCampError(null);
    try {
      const updated = await updateCamp(camp.id, {
        name: editName,
        join_code: editCode,
        start_date: editStart,
        end_date: editEnd,
        include_weekends: editIncludeWeekends,
      });
      setCamp(updated);
      setEditingCamp(false);
    } catch (err) {
      setEditCampError(err instanceof Error ? err.message : "Failed to update camp");
    }
  }

  async function handleCopyJoinCode() {
    if (!camp) return;
    try {
      await navigator.clipboard.writeText(camp.join_code);
      showToast("Join code copied");
    } catch {
      showToast("Could not copy join code");
    }
  }

  return (
    <main>
      <CampNav campId={camp.id} />

      {editingCamp ? (
        <section>
          <h2>Edit Camp Details</h2>
          <form onSubmit={handleSaveCamp} className="form-stack" style={{ maxWidth: "46rem" }}>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <input
                aria-label="Edit camp name"
                maxLength={120}
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                style={{ flex: "2 1 16rem", width: "auto" }}
                required
              />
              <input
                aria-label="Edit join code"
                maxLength={64}
                value={editCode}
                onChange={(e) => setEditCode(e.target.value)}
                style={{ flex: "1 1 10rem", width: "auto" }}
                required
              />
            </div>
            <DateRangeField
              startDate={editStart}
              endDate={editEnd}
              includeWeekends={editIncludeWeekends}
              align="left"
              onChange={(s, e) => {
                setEditStart(s);
                setEditEnd(e);
                if (s && e) setEditCampError(null);
              }}
            />
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  fontSize: "0.875rem",
                  color: "var(--text-muted)",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={editIncludeWeekends}
                  style={{ minHeight: "auto", width: "16px", height: "16px", margin: 0, flex: "0 0 auto" }}
                  onChange={(e) => setEditIncludeWeekends(e.target.checked)}
                />
                <span>Include weekends</span>
              </label>
              <div className="row-actions">
                <button type="button" className="btn-compact" onClick={() => setEditingCamp(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-compact btn-primary">Save</button>
              </div>
            </div>
          </form>
          {editCampError && (
            <p style={{ color: "var(--danger)", marginTop: "0.5rem" }}>{editCampError}</p>
          )}
        </section>
      ) : (
        <div className="camp-hero">
          <div style={{ minWidth: 0 }}>
            <h1 style={{ margin: 0, overflowWrap: "anywhere" }}>{camp.name}</h1>
            <div className="camp-meta-row">
              <span>{formatDateRange(camp.start_date, camp.end_date)}</span>
              {!camp.include_weekends && <span className="meta-tag">Weekdays only</span>}
              <code aria-label={showJoinCode ? "Join code" : "Join code hidden"}>
                {showJoinCode ? camp.join_code : "••••••••"}
              </code>
              <button
                type="button"
                className="btn-compact btn-ghost"
                onClick={() => setShowJoinCode((v) => !v)}
              >
                {showJoinCode ? "Hide" : "Show"}
              </button>
              <button type="button" className="btn-compact" onClick={handleCopyJoinCode}>
                Copy code
              </button>
            </div>
          </div>
          <div className="row-actions" style={{ flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn-compact btn-primary"
              onClick={() => setImportModalOpen(true)}
            >
              Import from Screenshot
            </button>
            <button type="button" className="btn-compact" onClick={startEditingCamp}>
              Edit Camp
            </button>
          </div>
        </div>
      )}

      <CalendarsSection campId={camp.id} />

      <div className="camp-setup-grid">
        <ClassesSection
          campId={camp.id}
          classes={classes}
          onCreated={(cls) => {
            setClasses((prev) => [...prev, cls]);
            listTeams(camp.id)
              .then(setTeams)
              .catch(() => {});
          }}
          onUpdated={(cls) => setClasses((prev) => prev.map((c) => (c.id === cls.id ? cls : c)))}
          onDeleted={(classId) => {
            setClasses((prev) => prev.filter((c) => c.id !== classId));
            listTeams(camp.id)
              .then(setTeams)
              .catch(() => {});
          }}
        />

        <StationsSection
          campId={camp.id}
          stations={stations}
          onCreated={(station) => {
            setStations((prev) => [...prev, station]);
            listTeams(camp.id)
              .then(setTeams)
              .catch(() => {});
          }}
          onUpdated={(station) =>
            setStations((prev) => prev.map((s) => (s.id === station.id ? station : s)))
          }
          onDeleted={(stationId) => {
            setStations((prev) => prev.filter((s) => s.id !== stationId));
            listTeams(camp.id)
              .then(setTeams)
              .catch(() => {});
          }}
        />

        <TeamsSection
          campId={camp.id}
          classes={classes}
          stations={stations}
          teams={teams}
          onCreated={(team) => setTeams((prev) => [...prev, team])}
          onDeleted={(teamId) => setTeams((prev) => prev.filter((t) => t.id !== teamId))}
        />

        <section>
          <h2>Google Drive Folder</h2>
          <p className="muted" style={{ fontSize: "0.9rem", marginBottom: "0.75rem", lineHeight: 1.5 }}>
            Paste the link to your camp&apos;s Google Drive folder. Any slides or activity files you
            attach to the schedule will be organized automatically into subfolders by station and
            day.
          </p>
          <form onSubmit={handleSaveDriveFolder} style={{ display: "flex", gap: "0.5rem" }}>
            <input
              placeholder="Paste Google Drive folder link"
              value={driveInput}
              onChange={(e) => setDriveInput(e.target.value)}
            />
            <button type="submit">Save Folder</button>
          </form>
          {camp.drive_folder_id && (
            <p style={{ marginTop: "0.65rem", overflowWrap: "anywhere" }}>
              Linked folder:{" "}
              <a
                href={`https://drive.google.com/drive/folders/${camp.drive_folder_id}`}
                target="_blank"
                rel="noreferrer"
              >
                {camp.drive_folder_id}
              </a>
            </p>
          )}
          {driveMessage && <p style={{ marginTop: "0.5rem" }}>{driveMessage}</p>}
        </section>

        <section>
          <h2>Copy Camp Structure</h2>
          <p className="muted" style={{ fontSize: "0.9rem", marginBottom: "0.75rem" }}>
            Create a new camp with all calendars, classes, stations, and teams pre-copied.
          </p>
          <form onSubmit={handleCloneCamp} className="form-stack">
            <input
              placeholder="New camp name"
              maxLength={120}
              value={cloneName}
              onChange={(e) => setCloneName(e.target.value)}
              required
            />
            <input
              placeholder="New join code"
              maxLength={64}
              value={cloneCode}
              onChange={(e) => setCloneCode(e.target.value)}
              required
            />
            <DateRangeField
              startDate={cloneStart}
              endDate={cloneEnd}
              onChange={(s, e) => {
                setCloneStart(s);
                setCloneEnd(e);
                if (s && e) setCloneError(null);
              }}
            />
            <button type="submit">Duplicate Camp</button>
          </form>
          {cloneError && (
            <p style={{ color: "var(--danger)", marginTop: "0.5rem" }}>{cloneError}</p>
          )}
        </section>
      </div>

      <RosterSection key={rosterVersion} campId={camp.id} teams={teams} />

      <ScreenshotImportModal
        campId={camp.id}
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        onImported={async () => {
          const [classData, stationData, teamData] = await Promise.all([
            listClasses(camp.id),
            listStations(camp.id),
            listTeams(camp.id),
          ]);
          setClasses(classData);
          setStations(stationData);
          setTeams(teamData);
          setRosterVersion((v) => v + 1);
        }}
      />
    </main>
  );
}
