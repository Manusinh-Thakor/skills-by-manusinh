import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export const isDemo = import.meta.env.VITE_DEMO === '1';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined;

/** Problems with the setup, shown on screen instead of a blank page. */
export function configProblem(): string | null {
  if (isDemo) return null;
  if (!url || !key) return 'Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY. Copy .env.example to .env.local and fill both in.';
  if (!/^https:\/\/.+/.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1)/.test(url)) return 'VITE_SUPABASE_URL should look like https://<project-ref>.supabase.co';
  if (/^sb_secret_/.test(key) || looksLikeServiceRole(key)) {
    return 'The key in .env.local is a secret (service role) key. Use the publishable or anon key instead, and keep the secret key out of this app.';
  }
  return null;
}

function looksLikeServiceRole(k: string): boolean {
  const part = k.split('.')[1];
  if (!part) return false;
  try {
    const json = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')));
    return json?.role === 'service_role';
  } catch {
    return false;
  }
}

let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (!client) {
    if (configProblem()) throw new Error(configProblem() ?? 'Supabase is not set up');
    client = createClient(url!, key!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
  }
  return client;
}
