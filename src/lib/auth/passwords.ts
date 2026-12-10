export function normalizeAuthEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateNewPassword(password: string, confirmation: string): string | null {
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (password !== confirmation) return "Passwords do not match.";
  return null;
}

type AuthErrorLike = { code?: string; status?: number; message?: string };

/** Map provider errors to useful messages without exposing internal response details. */
export function publicAuthError(error: AuthErrorLike, context: "login" | "recovery" | "update") {
  const code = error.code?.toLowerCase() ?? "";
  const message = error.message?.toLowerCase() ?? "";

  if (context === "login" && (code === "invalid_credentials" || code === "invalid_grant" || message.includes("invalid login credentials"))) {
    return "Username/email or password is incorrect.";
  }
  if (context === "recovery" && code === "over_email_send_rate_limit") {
    return "The password recovery email limit has been reached. Wait before requesting another link.";
  }
  if (code === "over_request_rate_limit") {
    return "Too many requests. Wait a few minutes, then try again.";
  }
  if (code.includes("rate_limit") || code === "too_many_requests" || error.status === 429) {
    return "Too many attempts. Wait before trying again.";
  }
  if (context === "login" && code === "email_not_confirmed") {
    return "This owner account is not confirmed. Contact the system administrator.";
  }
  if (context === "update" && (code === "weak_password" || message.includes("password should"))) {
    return "Choose a password that meets the authentication policy (at least 8 characters).";
  }
  if (error.status === undefined || error.status === 0 || error.status >= 500 || /network|fetch|timeout|connection/.test(message)) {
    return "Unable to connect to authentication. Check your connection and try again.";
  }
  return context === "recovery"
    ? "Unable to send reset instructions right now. Try again later."
    : context === "update"
      ? "Unable to update the password. Your recovery link may have expired; request a new one."
      : "Unable to sign in right now. Try again later.";
}

export function recoveryDestination(value: string | null): "/reset-password/update" | "/dashboard" {
  return value === "/reset-password/update" ? value : "/dashboard";
}
