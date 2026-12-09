import { randomBytes } from "node:crypto";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { hasSupabaseConfig } from "@/lib/auth/config";
import { recoveryDestination } from "@/lib/auth/passwords";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const flowId = request.nextUrl.searchParams.get("sb_flow_id");
  const next = recoveryDestination(request.nextUrl.searchParams.get("next"));
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!code || !hasSupabaseConfig() || !url || !key) {
    return invalidResetRedirect(request);
  }

  // Write the exchanged Supabase session directly onto the redirect response. This makes
  // the PKCE session available to the subsequent protected reset-page request.
  const response = NextResponse.redirect(new URL(next, request.url));
  response.headers.set("Cache-Control", "private, no-store");
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { error } = await supabase.auth.exchangeCodeForSession(
    code,
    flowId ? { flowId } : undefined,
  );
  if (error) return invalidResetRedirect(request);

  if (next === "/reset-password/update") {
    response.cookies.set("owner_password_recovery", randomBytes(32).toString("base64url"), {
      httpOnly: true,
      secure: request.nextUrl.protocol === "https:",
      sameSite: "lax",
      path: "/reset-password/update",
      maxAge: 15 * 60,
    });
  }
  return response;
}

function invalidResetRedirect(request: NextRequest) {
  const response = NextResponse.redirect(new URL("/login?error=invalid_reset_link", request.url));
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
