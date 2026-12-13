import { useEffect, useState, type ChangeEvent, type DragEvent } from "react";
import { aiApplyCampStructure, aiImportStructureImage } from "../api/client";
import { showToast } from "../toast";
import type {
  AiImportedGroup,
  AiImportedGroupKind,
  MembershipRole,
} from "../types";

interface Props {
  campId: number;
  open: boolean;
  onClose: () => void;
  onImported: () => Promise<void>;
}

const GROUP_KIND_OPTIONS: { value: AiImportedGroupKind; label: string }[] = [
  { value: "class", label: "Class" },
  { value: "station", label: "Station" },
  { value: "general", label: "General Team" },
];

const ROLE_OPTIONS: { value: MembershipRole; label: string }[] = [
  { value: "leader", label: "Leader" },
  { value: "csj", label: "CSJ" },
  { value: "coord", label: "Coord" },
];

type AllowedMime = "image/png" | "image/jpeg" | "image/webp";

function normalizeMime(type: string): AllowedMime | null {
  if (type === "image/png" || type === "image/jpeg" || type === "image/webp") {
    return type;
  }
  if (type === "image/jpg") return "image/jpeg";
  return null;
}

export function ScreenshotImportModal({ campId, open, onClose, onImported }: Props) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<AllowedMime>("image/png");
  const [instructions, setInstructions] = useState("");
  const [scanning, setScanning] = useState(false);
  const [applying, setApplying] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);
  const [groups, setGroups] = useState<AiImportedGroup[]>([]);
  const [error, setError] = useState<string | null>(null);

  function loadImageFile(file: File) {
    const mime = normalizeMime(file.type);
    if (!mime) {
      setError("Please upload a PNG, JPEG, or WebP screenshot.");
      return;
    }
    if (file.size > 7 * 1024 * 1024) {
      setError("Screenshot must be under 7 MB.");
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const commaIdx = dataUrl.indexOf(",");
      if (commaIdx === -1) {
        setError("Failed to read image file.");
        return;
      }
      setPreviewUrl(dataUrl);
      setImageBase64(dataUrl.slice(commaIdx + 1));
      setMimeType(mime);
      setGroups([]);
      setSummary(null);
    };
    reader.readAsDataURL(file);
  }

  useEffect(() => {
    if (!open) return;
    function handlePaste(e: ClipboardEvent) {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            loadImageFile(file);
            return;
          }
        }
      }
    }
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [open]);

  if (!open) return null;

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) loadImageFile(file);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) loadImageFile(file);
  }

  async function handleScan() {
    if (!imageBase64) return;
    setError(null);
    setScanning(true);
    try {
      const res = await aiImportStructureImage(campId, {
        image_base64: imageBase64,
        mime_type: mimeType,
        instructions: instructions.trim() || null,
      });
      setSummary(res.summary);
      setGroups(res.groups);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to scan screenshot");
    } finally {
      setScanning(false);
    }
  }

  async function handleApply() {
    if (groups.length === 0) return;
    setError(null);
    setApplying(true);
    try {
      const result = await aiApplyCampStructure(campId, groups);
      await onImported();
      showToast(
        `Imported ${result.classes_created} classes, ${result.stations_created} stations, ${result.teams_created} teams, and ${result.leaders_added} leaders`,
      );
      setPreviewUrl(null);
      setImageBase64(null);
      setGroups([]);
      setSummary(null);
      setInstructions("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to import camp structure");
    } finally {
      setApplying(false);
    }
  }

  const totalLeaders = groups.reduce((acc, g) => acc + g.leaders.length, 0);

  return (
    <div
      className="confirm-backdrop"
      role="presentation"
      onClick={() => {
        if (!scanning && !applying) onClose();
      }}
    >
      <div
        className="confirm-dialog"
        style={{ maxWidth: "740px", maxHeight: "88vh", overflowY: "auto" }}
        role="dialog"
        aria-modal="true"
        aria-label="Import camp structure from screenshot"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: "12px",
            marginBottom: "12px",
          }}
        >
          <div>
            <h2 className="confirm-title" style={{ margin: 0 }}>
              Import from Screenshot (Gemini AI)
            </h2>
            <p className="muted" style={{ margin: "4px 0 0", fontSize: "0.875rem" }}>
              Upload, drag, or paste (Cmd+V / Ctrl+V) a roster spreadsheet screenshot to create classes, stations, teams, and leaders automatically.
            </p>
          </div>
          <button
            type="button"
            className="btn-compact btn-ghost"
            disabled={scanning || applying}
            onClick={onClose}
          >
            Close
          </button>
        </div>

        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={handleDrop}
          style={{
            border: "1px dashed var(--border-strong)",
            borderRadius: "var(--radius-md)",
            padding: "16px",
            background: "var(--bg)",
            marginBottom: "12px",
          }}
        >
          <div style={{ display: "flex", gap: "12px", alignItems: "center", flexWrap: "wrap" }}>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              aria-label="Upload roster screenshot"
              onChange={handleFileChange}
              style={{ minHeight: "auto", padding: "6px" }}
            />
            <span className="muted" style={{ fontSize: "0.85rem" }}>
              or paste an image directly from your clipboard
            </span>
          </div>

          {previewUrl && (
            <img
              src={previewUrl}
              alt="Uploaded spreadsheet preview"
              style={{
                marginTop: "12px",
                maxHeight: "200px",
                maxWidth: "100%",
                borderRadius: "var(--radius-sm)",
                border: "1px solid var(--border)",
                display: "block",
              }}
            />
          )}
        </div>

        <div className="form-stack" style={{ marginBottom: "12px" }}>
          <input
            aria-label="Optional Gemini extraction instructions"
            placeholder="Optional instructions (e.g., treat LiT as a Class, treat Kitchen as a General Team)"
            maxLength={500}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
          />
          <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn-compact btn-primary"
              disabled={!imageBase64 || scanning || applying}
              onClick={handleScan}
            >
              {scanning ? "Scanning with Gemini..." : "Scan Screenshot"}
            </button>
            {groups.length > 0 && (
              <span className="muted" style={{ fontSize: "0.85rem", fontVariantNumeric: "tabular-nums" }}>
                {groups.length} groups · {totalLeaders} leaders ready
              </span>
            )}
          </div>
        </div>

        {error && (
          <p style={{ color: "var(--danger)", marginBottom: "12px", fontSize: "0.9rem" }}>
            {error}
          </p>
        )}

        {groups.length > 0 && (
          <div style={{ borderTop: "1px solid var(--border)", paddingTop: "12px" }}>
            {summary && (
              <p className="muted" style={{ margin: "0 0 12px", fontSize: "0.875rem" }}>
                {summary}
              </p>
            )}

            <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginBottom: "16px" }}>
              {groups.map((group, gIdx) => (
                <div
                  key={`${gIdx}-${group.kind}`}
                  style={{
                    padding: "12px",
                    background: "var(--bg)",
                    border: "1px solid var(--border)",
                    borderRadius: "var(--radius-md)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      gap: "8px",
                      alignItems: "center",
                      flexWrap: "wrap",
                      marginBottom: "8px",
                    }}
                  >
                    <input
                      aria-label={`Group ${gIdx + 1} name`}
                      value={group.name}
                      maxLength={120}
                      style={{ flex: "1 1 12rem", minHeight: "2.1rem" }}
                      onChange={(e) => {
                        const nextName = e.target.value;
                        setGroups((prev) =>
                          prev.map((g, i) => (i === gIdx ? { ...g, name: nextName } : g)),
                        );
                      }}
                    />
                    <select
                      aria-label={`Group ${gIdx + 1} type`}
                      value={group.kind}
                      style={{ minHeight: "2.1rem" }}
                      onChange={(e) => {
                        const nextKind = e.target.value as AiImportedGroupKind;
                        setGroups((prev) =>
                          prev.map((g, i) => (i === gIdx ? { ...g, kind: nextKind } : g)),
                        );
                      }}
                    >
                      {GROUP_KIND_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="btn-compact btn-ghost"
                      onClick={() => setGroups((prev) => prev.filter((_, i) => i !== gIdx))}
                    >
                      Remove
                    </button>
                  </div>

                  {group.leaders.length === 0 ? (
                    <p className="muted" style={{ fontSize: "0.82rem", margin: "4px 0" }}>
                      No leaders in this group.
                    </p>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                      {group.leaders.map((leader, lIdx) => (
                        <div
                          key={`${gIdx}-${lIdx}`}
                          style={{
                            display: "flex",
                            gap: "8px",
                            alignItems: "center",
                            flexWrap: "wrap",
                          }}
                        >
                          <input
                            aria-label={`Leader name in ${group.name}`}
                            value={leader.full_name}
                            maxLength={120}
                            style={{ flex: "1 1 10rem", minHeight: "2rem" }}
                            onChange={(e) => {
                              const nextFull = e.target.value;
                              setGroups((prev) =>
                                prev.map((g, gi) =>
                                  gi === gIdx
                                    ? {
                                        ...g,
                                        leaders: g.leaders.map((l, li) =>
                                          li === lIdx ? { ...l, full_name: nextFull } : l,
                                        ),
                                      }
                                    : g,
                                ),
                              );
                            }}
                          />
                          <select
                            aria-label={`Role for ${leader.full_name}`}
                            value={leader.role}
                            style={{ minHeight: "2rem" }}
                            onChange={(e) => {
                              const nextRole = e.target.value as MembershipRole;
                              setGroups((prev) =>
                                prev.map((g, gi) =>
                                  gi === gIdx
                                    ? {
                                        ...g,
                                        leaders: g.leaders.map((l, li) =>
                                          li === lIdx ? { ...l, role: nextRole } : l,
                                        ),
                                      }
                                    : g,
                                ),
                              );
                            }}
                          >
                            {ROLE_OPTIONS.map((r) => (
                              <option key={r.value} value={r.value}>
                                {r.label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            className="btn-compact btn-ghost"
                            onClick={() =>
                              setGroups((prev) =>
                                prev.map((g, gi) =>
                                  gi === gIdx
                                    ? { ...g, leaders: g.leaders.filter((_, li) => li !== lIdx) }
                                    : g,
                                ),
                              )
                            }
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="confirm-actions">
              <button
                type="button"
                className="btn-compact"
                disabled={applying}
                onClick={() => {
                  setGroups([]);
                  setSummary(null);
                }}
              >
                Clear Preview
              </button>
              <button
                type="button"
                className="btn-compact btn-primary"
                disabled={applying || groups.length === 0}
                onClick={handleApply}
              >
                {applying ? "Importing..." : `Import All to Camp (${groups.length} groups)`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
