type AuthFailure = {
  code?: unknown;
  status?: unknown;
  message?: unknown;
};

export type AuthDiagnostic = {
  code: string | null;
  status: number | null;
  category: "rate_limited" | "client_error" | "unauthorized" | "provider_error" | "network_or_unknown";
};

/** Keep provider diagnostics useful while excluding messages and submitted account data. */
export function authDiagnostic(error: AuthFailure): AuthDiagnostic {
  const code = typeof error.code === "string" && /^[a-z0-9_-]{1,80}$/i.test(error.code)
    ? error.code
    : null;
  const status = typeof error.status === "number" && Number.isInteger(error.status)
    ? error.status
    : null;

  let category: AuthDiagnostic["category"] = "network_or_unknown";
  if (status === 429) category = "rate_limited";
  else if (status === 401) category = "unauthorized";
  else if (status !== null && status >= 500) category = "provider_error";
  else if (status !== null && status >= 400) category = "client_error";

  return { code, status, category };
}

function publicKeyKind(value: string | undefined): "missing" | "publishable" | "legacy_anon" | "legacy_elevated" | "unrecognized" {
  if (!value) return "missing";
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(value)) return "publishable";
  const parts = value.split(".");
  if (parts.length !== 3) return "unrecognized";
  try {
    const payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(atob(payload)) as { role?: unknown };
    return claims.role === "anon" ? "legacy_anon" : claims.role ? "legacy_elevated" : "unrecognized";
  } catch {
    return "unrecognized";
  }
}

/** Reports configuration presence and public-key class only; never returns env values. */
export function supabaseConfigDiagnostic() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  let validHttpUrl = false;
  if (url) {
    try {
      const parsed = new URL(url);
      validHttpUrl = parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch {
      validHttpUrl = false;
    }
  }

  const keyKind = publicKeyKind(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  return {
    urlConfigured: Boolean(url),
    validHttpUrl,
    publicKeyKind: keyKind,
    secretKeyConfigured: Boolean(process.env.SUPABASE_SECRET_KEY),
    legacyServiceRoleKeyConfigured: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
  };
}
