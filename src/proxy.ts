import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { hasSupabaseConfig } from "@/lib/auth/config";

export async function proxy(request: NextRequest) {
  const url = request.nextUrl.clone();
  const protectedRoute =
    url.pathname.startsWith("/dashboard") ||
    url.pathname.startsWith("/settings") ||
    url.pathname === "/reset-password/update";

  if (!hasSupabaseConfig()) {
    if (protectedRoute) {
      url.pathname = "/login";
      url.searchParams.set("configuration", "missing");
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const { data } = await supabase.auth.getUser();
  const isPasswordUpdate = url.pathname === "/reset-password/update";
  if (protectedRoute && !data.user) {
    url.pathname = "/login";
    url.searchParams.delete("configuration");
    if (isPasswordUpdate) url.searchParams.set("error", "invalid_reset_link");
    return NextResponse.redirect(url);
  }

  if (isPasswordUpdate && !request.cookies.get("owner_password_recovery")) {
    url.pathname = "/login";
    url.search = "?error=invalid_reset_link";
    return NextResponse.redirect(url);
  }

  const ownerError = url.searchParams.has("error") && ["not_owner", "owner_unavailable"].includes(url.searchParams.get("error") || "");
  if (((url.pathname === "/login" && !ownerError) || url.pathname === "/reset-password" || url.pathname === "/reset-password/") && data.user) {
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/settings/:path*",
    "/login",
    "/reset-password",
    "/reset-password/:path*",
    "/auth/callback/:path*",
  ],
};
