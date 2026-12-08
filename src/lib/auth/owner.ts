import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function requireOwner() {
  await connection();
  const supabase = await createClient();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    throw new Error("Authentication required.");
  }
  return { supabase, user: data.user };
}
