import "server-only";
import { createClient } from "@supabase/supabase-js";

/** Server-only client with the secret key. Bypasses RLS: use only for public mini-sites, bookings and cron. */
export function createAdmin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
