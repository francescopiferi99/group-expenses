import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useI18n } from '../../i18n/I18nContext';
import { useAuth } from '../../context/AuthContext';
import { Avatar } from '../common/Avatar';

export const TopHeader: React.FC = () => {
  const { t } = useI18n();
  const { profile } = useAuth();
  const location = useLocation();

  if (!profile) {
    return null;
  }

  const isSettings = location.pathname === '/settings';
  const shortName =
    profile.full_name.replace(/\(.*?\)/g, '').trim().split(/\s+/)[0] || profile.full_name;

  return (
    <header className="sticky top-0 z-40 h-14 border-b border-border bg-surface">
      <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
        {/* Left: Crisp Geometric Mark + Wordmark + Breadcrumb */}
        <div className="flex items-center gap-2.5 min-w-0">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <span className="w-6 h-6 rounded-[6px] bg-primary text-primary-fg flex items-center justify-center shrink-0">
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="M3 5.2h10M3 10.8h6.5"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span className="text-[15px] font-semibold tracking-[-0.02em] text-fg">
              {t.appName}
            </span>
          </Link>

          {location.pathname !== '/' && (
            <>
              <span className="text-fg-subtle text-sm select-none">/</span>
              <Link
                to="/"
                className="text-sm text-fg-muted hover:text-fg transition-colors truncate"
              >
                {isSettings ? t.nav.settings : t.nav.groups}
              </Link>
            </>
          )}
        </div>

        {/* Right: Symmetrical Avatar circle on mobile, Avatar + Name pill on sm+ */}
        <Link
          to={isSettings ? '/' : '/settings'}
          title={t.settings.title}
          className={`h-8 w-8 sm:w-auto sm:pl-1 sm:pr-3 rounded-full border inline-flex items-center justify-center sm:justify-start gap-2 text-xs font-medium shrink-0 transition-colors ${
            isSettings
              ? 'border-fg bg-surface-container text-fg'
              : 'border-border hover:border-border-strong bg-surface text-fg'
          }`}
        >
          <Avatar name={profile.full_name} avatarUrl={profile.avatar_url} size="xs" />
          <span className="hidden sm:inline max-w-28 truncate">{shortName}</span>
        </Link>
      </div>
    </header>
  );
};
