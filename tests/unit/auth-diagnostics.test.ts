import { afterEach, describe, expect, it } from "vitest";
import { authDiagnostic, supabaseConfigDiagnostic } from "@/lib/auth/diagnostics";

describe("authentication diagnostics", () => {
  const original = {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL,
    anon: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    secret: process.env.SUPABASE_SECRET_KEY,
    service: process.env.SUPABASE_SERVICE_ROLE_KEY,
  };

  afterEach(() => {
    if (original.url === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = original.url;
    if (original.anon === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = original.anon;
    if (original.secret === undefined) delete process.env.SUPABASE_SECRET_KEY;
    else process.env.SUPABASE_SECRET_KEY = original.secret;
    if (original.service === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = original.service;
  });

  it("returns only sanitized provider fields and never includes message text", () => {
    const result = authDiagnostic({
      code: "unexpected_failure",
      status: 401,
      message: "sensitive provider response with account details",
    });
    expect(result).toEqual({ code: "unexpected_failure", status: 401, category: "unauthorized" });
    expect(JSON.stringify(result)).not.toContain("sensitive");
  });

  it("classifies transport failures without inventing provider details", () => {
    expect(authDiagnostic({ message: "fetch failed" })).toEqual({
      code: null,
      status: null,
      category: "network_or_unknown",
    });
  });

  it("reports environment presence and public key type without exposing values", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://private-project-ref.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "sb_publishable_test_key";
    process.env.SUPABASE_SECRET_KEY = "private-secret-value";
    const result = supabaseConfigDiagnostic();
    expect(result).toEqual({
      urlConfigured: true,
      validHttpUrl: true,
      publicKeyKind: "publishable",
      secretKeyConfigured: true,
      legacyServiceRoleKeyConfigured: false,
    });
    expect(JSON.stringify(result)).not.toContain("private");
  });
});
