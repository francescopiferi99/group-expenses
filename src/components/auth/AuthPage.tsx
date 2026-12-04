import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { GoogleColorIcon } from '../../icons/Icons';

export const AuthPage: React.FC = () => {
  const {
    isSupabaseReady,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    enterDemoMode,
  } = useAuth();
  const { t } = useI18n();

  const [authTab, setAuthTab] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setBusy(true);

    try {
      if (authTab === 'signin') {
        await signInWithEmail(email, password);
      } else {
        const res = await signUpWithEmail(email, password, fullName || email.split('@')[0]);
        if (res.needsConfirmation) {
          setInfoMessage(t.auth.checkEmailConfirm);
          setAuthTab('signin');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google OAuth failed');
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-[360px] space-y-6">
        {/* Minimal Brand Header */}
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2">
            <span className="w-6 h-6 rounded-[6px] bg-primary text-primary-fg flex items-center justify-center">
              <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path
                  d="M3 5.2h10M3 10.8h6.5"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span className="text-sm font-semibold tracking-[-0.02em] text-fg">
              {t.appName}
            </span>
          </div>
          <h1 className="text-xl font-semibold tracking-[-0.02em] text-fg pt-1">
            {authTab === 'signin' ? t.auth.welcomeBack : t.auth.createAccount}
          </h1>
          <p className="text-[13px] text-fg-muted">
            {authTab === 'signin' ? t.auth.signInSubtitle : t.auth.signUpSubtitle}
          </p>
        </div>

        {/* Auth Form Card */}
        <div className="card p-5 space-y-4">
          {error && (
            <div className="px-3 py-2 rounded-lg bg-negative-bg text-negative-fg text-xs font-medium">
              {error}
            </div>
          )}
          {infoMessage && (
            <div className="px-3 py-2 rounded-lg bg-positive-bg text-positive-fg text-xs font-medium">
              {infoMessage}
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
            {authTab === 'signup' && (
              <div>
                <label className="field-label">{t.auth.fullName}</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t.auth.fullNamePlaceholder}
                  className="input-field"
                />
              </div>
            )}

            <div>
              <label className="field-label">{t.auth.email}</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.auth.emailPlaceholder}
                className="input-field"
              />
            </div>

            <div>
              <label className="field-label">{t.auth.password}</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.auth.passwordPlaceholder}
                className="input-field"
              />
            </div>

            <button
              type="submit"
              disabled={busy || !isSupabaseReady}
              className="btn-primary w-full h-10"
            >
              {authTab === 'signin' ? t.auth.signIn : t.auth.signUp}
            </button>
          </form>

          <div className="relative flex items-center justify-center py-0.5">
            <div className="border-t border-border w-full" />
            <span className="px-2.5 text-xs text-fg-subtle bg-surface">{t.auth.orContinueWith}</span>
            <div className="border-t border-border w-full" />
          </div>

          <button
            type="button"
            disabled={busy || !isSupabaseReady}
            onClick={() => void handleGoogle()}
            className="btn-secondary w-full h-10"
          >
            <GoogleColorIcon size={16} />
            <span>{t.auth.continueWithGoogle}</span>
          </button>

          {!isSupabaseReady && (
            <div className="pt-2 border-t border-border space-y-2.5">
              <p className="text-xs text-fg-muted leading-relaxed">
                {t.auth.demoBannerDesc}
              </p>
              <button
                type="button"
                onClick={() => void enterDemoMode()}
                className="btn-secondary w-full h-9 text-xs"
              >
                {t.auth.enterDemoMode}
              </button>
            </div>
          )}
        </div>

        <p className="text-center text-xs text-fg-muted">
          {authTab === 'signin' ? t.auth.noAccount : t.auth.haveAccount}{' '}
          <button
            type="button"
            onClick={() => {
              setAuthTab(authTab === 'signin' ? 'signup' : 'signin');
              setError(null);
            }}
            className="font-medium text-fg underline underline-offset-4 hover:opacity-80"
          >
            {authTab === 'signin' ? t.auth.switchToSignUp : t.auth.switchToSignIn}
          </button>
        </p>
      </div>
    </div>
  );
};
