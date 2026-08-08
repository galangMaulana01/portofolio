import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Server-only Supabase client using the service role key.
 * This app has no end-user auth (internal warehouse tool) -- access control
 * is at the network/deployment level, not RLS, so the service role client
 * is used everywhere reads/writes happen (Server Components + Server Actions).
 */
export function supabaseServer() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error(
      "SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY belum diset. Lihat .env.example."
    );
  }

  return createClient(url, key, {
    auth: { persistSession: false },
  });
}
