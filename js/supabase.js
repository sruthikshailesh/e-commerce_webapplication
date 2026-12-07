// Creates the single Supabase client used by every page.
// The CDN script tag (see any .html file) exposes window.supabase first.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

export const supabase = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);
