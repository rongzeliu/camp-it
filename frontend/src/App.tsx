import { Routes, Route } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import { AppHeader } from "./components/AppHeader";
import { ToastHost } from "./components/ToastHost";
import { BreakUiLab } from "./dev/BreakUiLab";
import { HomePage } from "./pages/HomePage";
import { CampDetailPage } from "./pages/CampDetailPage";
import { CalendarPage } from "./pages/CalendarPage";
import { PointsPage } from "./pages/PointsPage";
import { LeaderboardPage } from "./pages/LeaderboardPage";
import { JoinCampPage } from "./pages/JoinCampPage";
import { TasksPage } from "./pages/TasksPage";
import { AuthCallbackPage } from "./pages/AuthCallbackPage";

function App() {
  return (
    <>
      <AppHeader />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/join" element={<JoinCampPage />} />
        <Route path="/auth/callback" element={<AuthCallbackPage />} />
        <Route path="/camps/:campId" element={<CampDetailPage />} />
        <Route path="/camps/:campId/calendars/:calendarId" element={<CalendarPage />} />
        <Route path="/camps/:campId/points" element={<PointsPage />} />
        <Route path="/camps/:campId/leaderboard" element={<LeaderboardPage />} />
        <Route path="/camps/:campId/tasks" element={<TasksPage />} />
        {import.meta.env.DEV && <Route path="/dev/break-ui" element={<BreakUiLab />} />}
      </Routes>
      <ToastHost />
      <Analytics />
    </>
  );
}

export default App;