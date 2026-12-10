"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireOwner } from "@/lib/auth/owner";
import { normalizeAuthEmail, publicAuthError, validateNewPassword } from "@/lib/auth/passwords";
import { normalizeUsername, validateUsername } from "@/lib/auth/usernames";

type AccountActionState = { error?: string; success?: string } | null;
const emailSchema = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address."));

async function verifyCurrentPassword(
  supabase: Awaited<ReturnType<typeof requireOwner>>["supabase"],
  email: string | undefined,
  userId: string,
  password: FormDataEntryValue | null,
) {
  if (!email || typeof password !== "string" || !password) return false;
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return false;
  const { data } = await supabase.auth.getUser();
  return data.user?.id === userId;
}

export async function updateUsername(_state: AccountActionState, formData: FormData): Promise<AccountActionState> {
  const { supabase, user } = await requireOwner();
  const parsed = validateUsername(String(formData.get("username") ?? ""));
  if (parsed.error) return { error: parsed.error };
  if (!(await verifyCurrentPassword(supabase, user.email, user.id, formData.get("currentPassword")))) {
    return { error: "Current password could not be verified." };
  }

  const { error } = await supabase
    .from("profiles")
    .update({ username: normalizeUsername(parsed.username) })
    .eq("id", user.id);
  if (error?.code === "23505") return { error: "That username is unavailable. Choose another." };
  if (error?.code === "23514") return { error: "Username format is invalid." };
  if (error) return { error: "Unable to update username. Confirm the username migration is installed in this environment." };

  revalidatePath("/settings");
  return { success: "Username updated. Your email and password are unchanged." };
}

export async function changeAccountEmail(_state: AccountActionState, formData: FormData): Promise<AccountActionState> {
  const { supabase, user } = await requireOwner();
  const parsed = emailSchema.safeParse(normalizeAuthEmail(String(formData.get("email") ?? "")));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Enter a valid email address." };
  if (parsed.data === normalizeAuthEmail(user.email ?? "")) return { error: "Enter a different email address." };
  if (!(await verifyCurrentPassword(supabase, user.email, user.id, formData.get("currentPassword")))) {
    return { error: "Current password could not be verified." };
  }

  const { error } = await supabase.auth.updateUser({ email: parsed.data });
  if (error) return { error: publicAuthError(error, "update") };
  return { success: "If the address is eligible, Supabase will send the verification email. Your current email remains active until verification completes." };
}

export async function changeAccountPassword(_state: AccountActionState, formData: FormData): Promise<AccountActionState> {
  const { supabase, user } = await requireOwner();
  const currentPassword = formData.get("currentPassword");
  const newPassword = formData.get("newPassword");
  const confirmation = formData.get("confirmPassword");
  if (typeof newPassword !== "string" || typeof confirmation !== "string") {
    return { error: "Enter and confirm the new password." };
  }
  const validationError = validateNewPassword(newPassword, confirmation);
  if (validationError) return { error: validationError };
  if (typeof currentPassword !== "string" || currentPassword === newPassword) {
    return { error: "Choose a new password that differs from your current password." };
  }
  if (!(await verifyCurrentPassword(supabase, user.email, user.id, currentPassword))) {
    return { error: "Current password could not be verified." };
  }

  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) return { error: publicAuthError(error, "update") };
  const { error: signOutError } = await supabase.auth.signOut({ scope: "global" });
  if (signOutError) return { error: "Password updated, but other sessions could not be closed. Sign out and back in with the new password." };
  redirect("/login?password=changed");
}
