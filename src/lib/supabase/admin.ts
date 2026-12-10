import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { normalizeUsername } from "@/lib/auth/usernames";

/** The Supabase secret/service key is server-only and is never passed to a Client Component. */
export function createAdminClient() {
  if (typeof window !== "undefined") throw new Error("Supabase admin access is available only on the server.");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;

  return createSupabaseClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

/** Resolve a username only inside a server action; never return the email to the browser. */
export async function resolveOwnerEmailByUsername(value: string): Promise<string | null> {
  const admin = createAdminClient();
  if (!admin) return null;

  const username = normalizeUsername(value);
  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("id")
    .eq("username", username)
    .maybeSingle();
  if (profileError || !profile) return null;

  const { data, error } = await admin.auth.admin.getUserById(profile.id);
  if (error || !data.user?.email) return null;
  return data.user.email;
}
