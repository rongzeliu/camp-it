import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { API_BASE, logoutSession } from "../api/client";
import { clearCampSession, getCampSession, onCampSessionChange } from "../session";
import {
  applyThemePreferences,
  getThemePreferences,
  type AccentTheme,
  type ThemeMode,
  type ThemePreferences,
} from "../theme";
import type { CampJoinResponse } from "../types";
import { CampfireLogo } from "./CampfireLogo";

const MODE_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "Auto" },
];

const ACCENT_OPTIONS: { value: AccentTheme; label: string; color: string }[] = [
  { value: "campfire", label: "Campfire", color: "#D97757" },
  { value: "pine", label: "Pine", color: "#2F7D5B" },
  { value: "lake", label: "Lake", color: "#2563EB" },
  { value: "berry", label: "Berry", color: "#BE3A6B" },
];

export function AppHeader() {
  const navigate = useNavigate();
  const [session, setSession] = useState<CampJoinResponse | null>(() => getCampSession());
  const [prefs, setPrefs] = useState<ThemePreferences>(() => getThemePreferences());
  const [menuOpen, setMenuOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return onCampSessionChange(() => setSession(getCampSession()));
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  function updatePrefs(next: ThemePreferences) {
    setPrefs(next);
    applyThemePreferences(next);
  }

  async function handleSignOut() {
    try {
      await logoutSession();
    } catch {
      // Ignore network errors on logout and still clear local session
    }
    clearCampSession();
    navigate("/");
  }

  return (
    <header className="app-header no-print">
      <div className="app-header-inner">
        <Link to="/" className="brand-link" aria-label="camp-it home">
          <CampfireLogo size={32} />
          <span>camp-it</span>
        </Link>

        <div className="header-actions">
          <div className="theme-popover-wrap" ref={popoverRef}>
            <button
              type="button"
              className="btn-compact"
              aria-expanded={menuOpen}
              aria-haspopup="dialog"
              onClick={() => setMenuOpen((v) => !v)}
              style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}
            >
              <span
                className="swatch-dot"
                style={{
                  backgroundColor:
                    ACCENT_OPTIONS.find((o) => o.value === prefs.accent)?.color ?? "#D97757",
                }}
              />
              <span>Customize</span>
            </button>

            {menuOpen && (
              <div className="theme-popover" role="dialog" aria-label="Customize appearance">
                <p className="theme-popover-label">Appearance</p>
                <div className="segmented-control" role="group" aria-label="Color mode">
                  {MODE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={prefs.mode === opt.value ? "active" : undefined}
                      onClick={() => updatePrefs({ ...prefs, mode: opt.value })}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <p className="theme-popover-label">Camp Accent</p>
                <div className="swatch-grid" role="group" aria-label="Accent color">
                  {ACCENT_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`swatch-btn${prefs.accent === opt.value ? " active" : ""}`}
                      onClick={() => updatePrefs({ ...prefs, accent: opt.value })}
                    >
                      <span className="swatch-dot" style={{ backgroundColor: opt.color }} />
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {session ? (
            <>
              <div className="session-pill" title={session.google_email ?? session.leader_name}>
                <span className="session-pill-text">
                  <strong>{session.leader_name}</strong>
                  {session.google_email ? " · Drive" : ` · ${session.role}`}
                  {session.team_name ? ` · ${session.team_name}` : ""}
                </span>
              </div>
              <button type="button" className="btn-compact" onClick={handleSignOut}>
                Sign out
              </button>
            </>
          ) : (
            <a
              href={`${API_BASE}/auth/google/login?return_to=/`}
              style={{ fontSize: "0.9rem", padding: "0.3rem 0.5rem" }}
            >
              Sign in with Google
            </a>
          )}
        </div>
      </div>
    </header>
  );
}
