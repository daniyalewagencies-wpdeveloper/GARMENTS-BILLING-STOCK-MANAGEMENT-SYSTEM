"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { normalizeAuthEmail, publicAuthError, validateNewPassword } from "@/lib/auth/passwords";
import { isEmailIdentifier, validateUsername } from "@/lib/auth/usernames";
import { resolveOwnerEmailByUsername } from "@/lib/supabase/admin";
import { allowAuthAttempt } from "@/lib/auth/rate-limit";
import { authDiagnostic, supabaseConfigDiagnostic } from "@/lib/auth/diagnostics";

type ActionState = { error?: string; success?: string } | null;
const recoveryResponse = "If the account matches, recovery instructions will be sent to its registered email.";

const emailSchema = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address."));
const identifierSchema = z.object({
  identifier: z.string().trim().min(1, "Enter your username or email.").max(320),
});
const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Enter your username or email.").max(320),
  password: z.string().min(1, "Enter your password."),
});

function requestRateLimitKey(action: string) {
  return headers().then((requestHeaders) => {
    const address = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim()
      || requestHeaders.get("x-real-ip")
      || "unknown";
    return `${action}:${address}`;
  });
}

function appOriginFrom(value: string): string | null {
  try {
    const candidate = value.includes("://")
      ? value
      : `${value.startsWith("localhost") || value.startsWith("127.0.0.1") ? "http" : "https"}://${value}`;
    const url = new URL(candidate);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

async function getAppOrigin(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_VERCEL_URL;
  if (configured) {
    const origin = appOriginFrom(configured);
    if (origin) return origin;
    throw new Error("NEXT_PUBLIC_SITE_URL must be a valid HTTP or HTTPS URL.");
  }

  const requestHeaders = await headers();
  const forwardedHost = requestHeaders.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || requestHeaders.get("host");
  const forwardedProto = requestHeaders.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (host) {
    const origin = appOriginFrom(`${forwardedProto || (host.startsWith("localhost") ? "http" : "https")}://${host}`);
    if (origin) return origin;
  }
  return "http://localhost:3000";
}

export async function login(_state: ActionState, formData: FormData): Promise<ActionState> {
  const rawIdentifier = formData.get("identifier");
  const rawPassword = formData.get("password");
  const parsed = loginSchema.safeParse({
    identifier: rawIdentifier,
    // Passwords are deliberately not trimmed, lowercased, or otherwise changed.
    password: rawPassword,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Username/email or password is incorrect." };
  }

  const limitKey = await requestRateLimitKey("login");
  if (!allowAuthAttempt(limitKey, 20, 10 * 60_000)) {
    return { error: "Too many attempts. Wait a few minutes, then try again." };
  }

  let email: string | null;
  if (isEmailIdentifier(parsed.data.identifier)) {
    const parsedEmail = emailSchema.safeParse(normalizeAuthEmail(parsed.data.identifier));
    email = parsedEmail.success ? parsedEmail.data : null;
  } else {
    const username = validateUsername(parsed.data.identifier);
    email = username.error ? null : await resolveOwnerEmailByUsername(username.username);
  }
  const supabase = await createClient();
  if (!supabase) {
    console.error("[auth.login] Supabase public configuration is unavailable", supabaseConfigDiagnostic());
    return { error: "Authentication is not configured. Contact the system administrator." };
  }

  // Always go through Supabase Auth, including misses, so response shape and work are uniform.
  const { error } = await supabase.auth.signInWithPassword({
    email: email ?? "no-account@invalid.invalid",
    password: parsed.data.password,
  });
  if (error) {
    console.error("[auth.login] Supabase password sign-in failed", authDiagnostic(error));
    return {
      error: isEmailIdentifier(parsed.data.identifier)
        ? publicAuthError(error, "login")
        : "Username/email or password is incorrect.",
    };
  }

  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return { error: "Unable to verify your sign-in. Try again." };
  const { data: ownerProfile, error: profileError } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", userData.user.id)
    .maybeSingle();
  if (profileError || !ownerProfile) {
    await supabase.auth.signOut({ scope: "local" });
    return {
      error: profileError
        ? "We could not verify owner access. Try again or contact the system administrator."
        : "This account is not provisioned for owner access. Contact the system administrator.",
    };
  }

  redirect("/dashboard");
}

export async function resetPassword(_state: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = identifierSchema.safeParse({ identifier: formData.get("identifier") });
  if (!parsed.success) return { success: recoveryResponse };

  const limitKey = await requestRateLimitKey("recovery");
  if (!allowAuthAttempt(limitKey, 5, 60 * 60_000)) {
    return { success: recoveryResponse };
  }

  let email: string | null;
  if (isEmailIdentifier(parsed.data.identifier)) {
    const parsedEmail = emailSchema.safeParse(normalizeAuthEmail(parsed.data.identifier));
    email = parsedEmail.success ? parsedEmail.data : null;
  } else {
    const username = validateUsername(parsed.data.identifier);
    email = username.error ? null : await resolveOwnerEmailByUsername(username.username);
  }
  const supabase = await createClient();
  if (!supabase) return { success: recoveryResponse };

  let redirectTo: string;
  try {
    redirectTo = `${await getAppOrigin()}/auth/callback?next=/reset-password/update`;
  } catch {
    return { success: recoveryResponse };
  }

  // Use a reserved invalid domain on misses so every request follows the same Auth path.
  const { error } = await supabase.auth.resetPasswordForEmail(email ?? "no-account@invalid.invalid", { redirectTo });
  if (error) return { success: recoveryResponse };
  return { success: recoveryResponse };
}

export async function updatePassword(_state: ActionState, formData: FormData): Promise<ActionState> {
  const rawPassword = formData.get("password");
  const rawConfirmation = formData.get("confirmPassword");
  if (typeof rawPassword !== "string" || typeof rawConfirmation !== "string") {
    return { error: "Enter and confirm your new password." };
  }

  const validationError = validateNewPassword(rawPassword, rawConfirmation);
  if (validationError) return { error: validationError };

  const cookieStore = await cookies();
  if (!cookieStore.get("owner_password_recovery")) {
    return { error: "This recovery link is invalid or has expired. Request a new password reset link." };
  }

  const supabase = await createClient();
  if (!supabase) return { error: "Authentication is not configured. Contact the system administrator." };

  const { data: userData, error: sessionError } = await supabase.auth.getUser();
  if (sessionError || !userData.user) {
    cookieStore.delete("owner_password_recovery");
    return { error: "This recovery link is invalid or has expired. Request a new password reset link." };
  }

  const { data: ownerProfile, error: profileError } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", userData.user.id)
    .maybeSingle();
  if (profileError || !ownerProfile) {
    await supabase.auth.signOut({ scope: "local" });
    cookieStore.delete("owner_password_recovery");
    return { error: "This account is not provisioned for owner password recovery." };
  }

  const { error } = await supabase.auth.updateUser({ password: rawPassword });
  if (error) return { error: publicAuthError(error, "update") };

  const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
  cookieStore.delete("owner_password_recovery");
  if (signOutError) {
    return { error: "Your password was updated, but this session could not be closed. Return to sign in and log in again." };
  }

  redirect("/login?password=updated");
}

export async function logout() {
  const supabase = await createClient();
  if (supabase) await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
