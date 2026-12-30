import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppLayout } from "./app/layout";
import { ActivityPage } from "./features/activity/ActivityPage";
import { LoginPage } from "./features/auth/LoginPage";
import { CompaniesPage } from "./features/companies/CompaniesPage";
import { CompanyDetailPage } from "./features/companies/CompanyDetailPage";
import { DashboardPage } from "./features/dashboard/DashboardPage";
import { FollowUpsPage } from "./features/follow-ups/FollowUpsPage";
import { ImportPage } from "./features/import/ImportPage";
import { MessagesPage } from "./features/messages/MessagesPage";
import { OpportunitiesPage } from "./features/opportunities/OpportunitiesPage";
import { PeoplePage } from "./features/people/PeoplePage";
import { PersonDetailPage } from "./features/people/PersonDetailPage";
import { RecoveryPage } from "./features/recovery/RecoveryPage";
import { SettingsPage } from "./features/settings/SettingsPage";
import { DailyWorkbenchPage } from "./features/workbench/DailyWorkbenchPage";
import { api } from "./lib/api";
import type { AuthSession } from "./lib/types";

export function App() {
  const [session, setSession] = useState<AuthSession | null>(() => api.getAuthSession());

  useEffect(() => {
    function handleExpiredSession() {
      setSession(null);
    }

    window.addEventListener("maintio:auth-expired", handleExpiredSession);
    return () => window.removeEventListener("maintio:auth-expired", handleExpiredSession);
  }, []);

  function logout() {
    api.clearAuthSession();
    setSession(null);
  }

  if (!session) {
    return (
      <BrowserRouter>
        <Routes>
          <Route path="login" element={<LoginPage onLogin={setSession} />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout onLogout={logout} session={session} />}>
          <Route index element={<DashboardPage />} />
          <Route path="workbench" element={<DailyWorkbenchPage />} />
          <Route path="prospects" element={<ImportPage />} />
          <Route path="companies" element={<CompaniesPage />} />
          <Route path="companies/:companyId" element={<CompanyDetailPage />} />
          <Route path="people" element={<PeoplePage />} />
          <Route path="people/:personId" element={<PersonDetailPage />} />
          <Route path="follow-ups" element={<FollowUpsPage />} />
          <Route path="opportunities" element={<OpportunitiesPage />} />
          <Route path="activity" element={<ActivityPage />} />
          <Route path="communications" element={<MessagesPage />} />
          <Route path="messages" element={<MessagesPage />} />
          <Route path="recovery" element={<RecoveryPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="import" element={<ImportPage />} />
          <Route path="logout" element={<LogoutRedirect onLogout={logout} />} />
          <Route path="login" element={<Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

function LogoutRedirect({ onLogout }: { onLogout: () => void }) {
  useEffect(() => {
    onLogout();
  }, [onLogout]);

  return <Navigate to="/login" replace />;
}

