import React, { useEffect } from 'react';
import { HashRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import './utils/pwaInstall';
import { AuthProvider, useAuth } from './context/AuthContext';
import { I18nProvider } from './i18n/I18nContext';
import { ThemeProvider } from './themes/ThemeContext';
import { TopHeader } from './components/layout/TopHeader';
import { AuthPage } from './components/auth/AuthPage';
import { GroupsDashboard } from './components/groups/GroupsDashboard';
import { JoinInvitePage } from './components/groups/JoinInvitePage';
import { GroupDetailPage } from './components/groups/GroupDetailPage';
import { SettingsPage } from './components/settings/SettingsPage';

const PENDING_INVITE_KEY = 'equisplit_pending_invite_path';

const AppRoutes: React.FC = () => {
  const { profile, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  // Preserve /join/:code across OAuth redirects
  useEffect(() => {
    if (!profile && location.pathname.startsWith('/join/')) {
      try {
        sessionStorage.setItem(PENDING_INVITE_KEY, location.pathname);
      } catch {
        // ignore
      }
    } else if (profile) {
      try {
        const pending = sessionStorage.getItem(PENDING_INVITE_KEY);
        if (pending) {
          sessionStorage.removeItem(PENDING_INVITE_KEY);
          if (location.pathname !== pending) {
            navigate(pending, { replace: true });
          }
        }
      } catch {
        // ignore
      }
    }
  }, [profile, location.pathname, navigate]);

  if (loading) {
    return (
      <div className="min-h-dvh flex flex-col">
        <TopHeader />
        <div className="flex-1 flex items-center justify-center">
          <div className="w-9 h-9 rounded-full border-2 border-primary border-t-transparent animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh flex flex-col">
      <TopHeader />
      <main className="flex-1">
        {!profile ? (
          <AuthPage />
        ) : (
          <Routes>
            <Route path="/" element={<GroupsDashboard />} />
            <Route path="/group/:groupId" element={<GroupDetailPage />} />
            <Route path="/join/:code" element={<JoinInvitePage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </main>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <I18nProvider>
        <HashRouter>
          <AuthProvider>
            <AppRoutes />
          </AuthProvider>
        </HashRouter>
      </I18nProvider>
    </ThemeProvider>
  );
};

export default App;
