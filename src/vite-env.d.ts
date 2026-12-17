/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Supabase project URL. Without it (and the key below) the app runs entirely in the browser. */
  readonly VITE_SUPABASE_URL?: string;
  /** Supabase anon key. Public by design: data is protected by row level security, not by hiding this key. */
  readonly VITE_SUPABASE_ANON_KEY?: string;
}
