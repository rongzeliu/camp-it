import { Link, useLocation } from "react-router-dom";
import { getCampSession } from "../session";

interface Props {
  campId: number;
  calendarId?: number | null;
}

export function CampNav({ campId, calendarId }: Props) {
  const { pathname } = useLocation();
  const session = getCampSession();
  const canViewTasks = !(session && session.camp_id === campId && session.role === "leader");

  const items: { to: string; label: string; active: boolean }[] = [
    { to: "/", label: "All Camps", active: false },
    { to: `/camps/${campId}`, label: "Overview", active: pathname === `/camps/${campId}` },
    ...(calendarId
      ? [
          {
            to: `/camps/${campId}/calendars/${calendarId}`,
            label: "Schedule",
            active: pathname.includes("/calendars/"),
          },
        ]
      : []),
    {
      to: `/camps/${campId}/points`,
      label: "Points",
      active: pathname === `/camps/${campId}/points`,
    },
    {
      to: `/camps/${campId}/leaderboard`,
      label: "Leaderboard",
      active: pathname === `/camps/${campId}/leaderboard`,
    },
    ...(canViewTasks
      ? [
          {
            to: `/camps/${campId}/tasks`,
            label: "Tasks",
            active: pathname === `/camps/${campId}/tasks`,
          },
        ]
      : []),
  ];

  return (
    <nav
      aria-label="Camp navigation"
      className="no-print"
      style={{
        display: "flex",
        gap: "0.5rem",
        flexWrap: "wrap",
        marginBottom: "1rem",
        paddingBottom: "0.75rem",
        borderBottom: "1px solid var(--border)",
      }}
    >
      {items.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          style={{
            padding: "0.35rem 0.7rem",
            borderRadius: "7px",
            backgroundColor: item.active ? "var(--accent-soft)" : "transparent",
            fontWeight: item.active ? 700 : 500,
          }}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
