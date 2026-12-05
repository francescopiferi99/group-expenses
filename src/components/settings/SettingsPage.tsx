import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import {
  CheckIcon,
  DownloadAppIcon,
  LogOutIcon,
  SettingsSlidersIcon,
  UploadFileIcon,
} from '../../icons/Icons';
import { ACCENT_PALETTES, useTheme } from '../../themes/ThemeContext';
import type { AccentPaletteId, Language, ThemePreference } from '../../types/models';
import { usePwaInstall } from '../../utils/pwaInstall';
import { Avatar } from '../common/Avatar';
import { InstallAppModal } from '../common/InstallAppModal';
import { SegmentedControl } from '../common/SegmentedControl';
import { CategoryRulesModal } from './CategoryRulesModal';
import { SplitwiseImportModal } from './SplitwiseImportModal';

export const SettingsPage: React.FC = () => {
  const { profile, isDemo, signOut, saveProfileChanges } = useAuth();
  const { themePreference, setThemePreference, palette, setPalette } = useTheme();
  const { language, setLanguage, t } = useI18n();
  const { isStandalone, platform, canPromptNatively, triggerNativePrompt } = usePwaInstall();

  const [displayName, setDisplayName] = useState(profile?.full_name ?? '');
  const [savedToast, setSavedToast] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    await saveProfileChanges({ full_name: displayName.trim() });
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  const handleInstallApp = async () => {
    if (canPromptNatively) {
      const outcome = await triggerNativePrompt();
      if (outcome !== 'unavailable') return;
    }
    setInstallModalOpen(true);
  };

  const handleThemeChange = (next: ThemePreference) => {
    setThemePreference(next);
    if (next === 'light' || next === 'dark') {
      void saveProfileChanges({ preferred_mode: next });
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <h1 className="text-xl sm:text-2xl font-semibold tracking-[-0.02em] text-fg">
        {t.settings.title}
      </h1>

      {/* Profile Card */}
      {profile && (
        <section className="card p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Avatar name={profile.full_name} avatarUrl={profile.avatar_url} size="lg" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-fg truncate">{profile.full_name}</p>
                {profile.email && (
                  <p className="text-xs text-fg-muted truncate">{profile.email}</p>
                )}
              </div>
            </div>
            {isDemo && (
              <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-surface-container text-fg-muted border border-border shrink-0">
                {t.auth.demoModeBadge}
              </span>
            )}
          </div>

          <form onSubmit={(e) => void handleSaveName(e)} className="space-y-1.5">
            <label className="field-label">{t.settings.displayName}</label>
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="input-field flex-1"
              />
              <button type="submit" className="btn-primary shrink-0">
                {savedToast && <CheckIcon size={15} />}
                <span>{savedToast ? t.settings.profileSaved : t.settings.saveProfile}</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Clean Preferences Rows */}
      <section className="card list-divide overflow-hidden">
        <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-sm font-medium text-fg">{t.theme.modeLabel}</span>
          <div className="w-full sm:w-56">
            <SegmentedControl<ThemePreference>
              size="sm"
              value={themePreference}
              onChange={handleThemeChange}
              options={[
                { value: 'system', label: t.theme.system },
                { value: 'light', label: t.theme.light },
                { value: 'dark', label: t.theme.dark },
              ]}
            />
          </div>
        </div>

        <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-sm font-medium text-fg">{t.theme.paletteLabel}</span>
            <p className="text-xs text-fg-muted">{t.theme.palettes[palette]}</p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {ACCENT_PALETTES.map((item) => {
              const active = palette === item.id;
              const label = t.theme.palettes[item.id as AccentPaletteId];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPalette(item.id)}
                  title={label}
                  aria-label={label}
                  style={{ background: item.swatch }}
                  className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform ${
                    active
                      ? 'ring-2 ring-fg ring-offset-2 ring-offset-surface scale-105'
                      : 'opacity-85 hover:opacity-100'
                  }`}
                >
                  {active && <CheckIcon size={12} className="text-white drop-shadow" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="px-5 py-4 flex items-center justify-between gap-4">
          <span className="text-sm font-medium text-fg">{t.theme.language}</span>
          <div className="w-44">
            <SegmentedControl<Language>
              size="sm"
              value={language}
              onChange={(next) => {
                setLanguage(next);
                void saveProfileChanges({ preferred_language: next });
              }}
              options={[
                { value: 'it', label: t.theme.italian },
                { value: 'en', label: t.theme.english },
              ]}
            />
          </div>
        </div>
      </section>

      {/* Install App, Categories/Rules & Splitwise Import */}
      <section className="card list-divide overflow-hidden">
        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-fg">{t.settings.installTitle}</h2>
            <p className="text-xs text-fg-muted leading-relaxed">{t.settings.installDesc}</p>
          </div>
          {isStandalone ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-positive-bg text-positive-fg text-xs font-medium shrink-0 self-start sm:self-center">
              <CheckIcon size={13} />
              <span>{t.settings.installedBadge}</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => void handleInstallApp()}
              className="btn-secondary shrink-0 self-start sm:self-center"
            >
              <DownloadAppIcon size={15} className="text-fg-muted" />
              <span>{t.settings.installBtn}</span>
            </button>
          )}
        </div>

        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-fg">{t.settings.rulesTitle}</h2>
            <p className="text-xs text-fg-muted leading-relaxed">{t.settings.rulesDesc}</p>
          </div>
          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            className="btn-secondary shrink-0 self-start sm:self-center"
          >
            <SettingsSlidersIcon size={15} className="text-fg-muted" />
            <span>{t.settings.rulesBtn}</span>
          </button>
        </div>

        <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-fg">{t.settings.splitwiseTitle}</h2>
            <p className="text-xs text-fg-muted leading-relaxed">
              {t.settings.splitwiseDesc}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="btn-secondary shrink-0 self-start sm:self-center"
          >
            <UploadFileIcon size={15} className="text-fg-muted" />
            <span>{t.settings.splitwiseBtn}</span>
          </button>
        </div>
      </section>

      {/* Sign Out */}
      {profile && (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => void signOut()}
            className="btn-secondary w-full text-negative hover:text-negative"
          >
            <LogOutIcon size={15} />
            <span>{t.auth.signOut}</span>
          </button>
        </div>
      )}

      <InstallAppModal
        open={installModalOpen}
        onClose={() => setInstallModalOpen(false)}
        platform={platform}
      />
      <CategoryRulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <SplitwiseImportModal open={importOpen} onClose={() => setImportOpen(false)} />
    </div>
  );
};
