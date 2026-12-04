import { createClient } from '@supabase/supabase-js';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const rawAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

export const isSupabaseConfigured =
  Boolean(rawUrl) &&
  Boolean(rawAnonKey) &&
  !rawUrl.includes('your-project-id') &&
  !rawAnonKey.includes('your-supabase-anon');

export const supabase = createClient(
  isSupabaseConfigured ? rawUrl : 'https://placeholder-unconfigured.supabase.co',
  isSupabaseConfigured ? rawAnonKey : 'placeholder-anon-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  }
);

/**
 * Returns a clean OAuth redirect URL that works both locally and on GitHub Pages subpaths
 * (e.g., https://username.github.io/group-expenses/).
 */
export function getAuthRedirectUrl(): string {
  const { origin, pathname } = window.location;
  return `${origin}${pathname}`;
}
