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
    <nav aria-label="Camp navigation" className="camp-nav no-print">
      {items.map((item) => (
        <Link key={item.to} to={item.to} className={item.active ? "active" : undefined}>
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
