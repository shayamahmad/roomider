import { createBrowserClient } from '@supabase/ssr';
import { getSupabaseConfig } from './config';

// For Client Components (runs in the browser).
export function createClient() {
  const { url, key } = getSupabaseConfig();
  return createBrowserClient(url, key);
}
