import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getAuthRedirectUrl, isSupabaseConfigured, supabase } from '../lib/supabase';
import { fetchOrEnsureProfile, updateUserProfile } from '../lib/dataService';
import type { Profile } from '../types/models';
import { useTheme } from '../themes/ThemeContext';
import { useI18n } from '../i18n/I18nContext';

const DEMO_SESSION_KEY = 'equisplit_demo_active';

interface AuthContextValue {
  profile: Profile | null;
  loading: boolean;
  isDemo: boolean;
  isSupabaseReady: boolean;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string, fullName: string) => Promise<{ needsConfirmation: boolean }>;
  signInWithGoogle: () => Promise<void>;
  enterDemoMode: () => Promise<void>;
  signOut: () => Promise<void>;
  saveProfileChanges: (patch: Partial<Pick<Profile, 'full_name' | 'preferred_design' | 'preferred_mode' | 'preferred_language'>>) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [isDemo, setIsDemo] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DEMO_SESSION_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const { hydrateFromProfile } = useTheme();
  const { hydrateLanguage } = useI18n();

  const applyProfilePreferences = useCallback(
    (p: Profile) => {
      hydrateFromProfile(p.preferred_design, p.preferred_mode);
      hydrateLanguage(p.preferred_language);
    },
    [hydrateFromProfile, hydrateLanguage]
  );

  useEffect(() => {
    let mounted = true;

    async function init() {
      if (isDemo) {
        const demoProfile = await fetchOrEnsureProfile({ id: 'demo-user-alex' }, true);
        if (mounted) {
          setProfile(demoProfile);
          setLoading(false);
        }
        return;
      }

      if (!isSupabaseConfigured) {
        if (mounted) setLoading(false);
        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session?.user) {
        const loaded = await fetchOrEnsureProfile(session.user, false);
        if (mounted) {
          setProfile(loaded);
          applyProfilePreferences(loaded);
        }
      }
      if (mounted) setLoading(false);
    }

    void init();

    if (!isSupabaseConfigured) {
      return () => {
        mounted = false;
      };
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'TOKEN_REFRESHED') {
        return;
      }
      if (session?.user) {
        void fetchOrEnsureProfile(session.user, false).then((loaded) => {
          if (mounted) {
            setIsDemo(false);
            setProfile((prev) => {
              if (
                prev &&
                prev.id === loaded.id &&
                prev.full_name === loaded.full_name &&
                prev.email === loaded.email &&
                prev.avatar_url === loaded.avatar_url &&
                prev.preferred_mode === loaded.preferred_mode &&
                prev.preferred_language === loaded.preferred_language &&
                prev.preferred_design === loaded.preferred_design
              ) {
                return prev;
              }
              return loaded;
            });
            applyProfilePreferences(loaded);
            setLoading(false);
          }
        });
      } else if (!isDemo && mounted) {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [isDemo, applyProfilePreferences]);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase environment variables are not configured yet.');
    }
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw new Error(error.message);
  }, []);

  const signUpWithEmail = useCallback(
    async (email: string, password: string, fullName: string) => {
      if (!isSupabaseConfigured) {
        throw new Error('Supabase environment variables are not configured yet.');
      }
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: getAuthRedirectUrl(),
          data: {
            full_name: fullName.trim(),
          },
        },
      });
      if (error) throw new Error(error.message);
      return { needsConfirmation: !data.session };
    },
    []
  );

  const signInWithGoogle = useCallback(async () => {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase environment variables are not configured yet.');
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: getAuthRedirectUrl(),
      },
    });
    if (error) throw new Error(error.message);
  }, []);

  const enterDemoMode = useCallback(async () => {
    try {
      localStorage.setItem(DEMO_SESSION_KEY, 'true');
    } catch {
      // ignore
    }
    setIsDemo(true);
    const demoProfile = await fetchOrEnsureProfile({ id: 'demo-user-alex' }, true);
    setProfile(demoProfile);
  }, []);

  const signOut = useCallback(async () => {
    if (isDemo) {
      try {
        localStorage.removeItem(DEMO_SESSION_KEY);
      } catch {
        // ignore
      }
      setIsDemo(false);
      setProfile(null);
      return;
    }
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
    setProfile(null);
  }, [isDemo]);

  const saveProfileChanges = useCallback(
    async (
      patch: Partial<
        Pick<Profile, 'full_name' | 'preferred_design' | 'preferred_mode' | 'preferred_language'>
      >
    ) => {
      if (!profile) return;
      const updated = await updateUserProfile(profile.id, patch, isDemo);
      if (updated) {
        setProfile(updated);
      } else {
        setProfile((prev) => (prev ? { ...prev, ...patch } : prev));
      }
    },
    [profile, isDemo]
  );

  return (
    <AuthContext.Provider
      value={{
        profile,
        loading,
        isDemo,
        isSupabaseReady: isSupabaseConfigured,
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        enterDemoMode,
        signOut,
        saveProfileChanges,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
