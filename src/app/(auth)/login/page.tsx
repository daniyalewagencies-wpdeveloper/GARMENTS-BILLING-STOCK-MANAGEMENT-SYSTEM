"use client";

import { Suspense, useActionState } from "react";
import { login } from "@/app/actions/auth";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { PasswordInput } from "@/components/auth/password-input";

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="grid min-h-screen place-items-center bg-slate-100"><p className="text-sm text-slate-600">Loading sign in...</p></main>}>
      <LoginPageContent />
    </Suspense>
  );
}

function LoginPageContent() {
  const searchParams = useSearchParams();
  const [state, action, pending] = useActionState(login, null);

  return (
    <main className="grid min-h-screen place-items-center bg-slate-100 px-4">
      <section className="w-full max-w-md border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-700">Owner sign in</p>
          <h1 className="mt-2 text-2xl font-semibold text-slate-950">Garments Billing & Stock Management</h1>
        </div>

        {searchParams.get("configuration") === "missing" && (
          <div className="mb-5 border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Supabase configuration is missing. Add the values from <code>.env.example</code> before signing in.
          </div>
        )}

        {searchParams.get("error") === "invalid_reset_link" && (
          <div role="alert" className="mb-5 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            This reset link is invalid, already used, or expired. Open the latest link in the same browser within five minutes, or request a new one after the rate limit clears.
          </div>
        )}

        {searchParams.get("password") === "updated" && (
          <div role="status" className="mb-5 border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            Your password has been updated. Sign in with your new password.
          </div>
        )}
        {searchParams.get("password") === "changed" && (
          <div role="status" className="mb-5 border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            Your password changed and active sessions were closed. Sign in with the new password.
          </div>
        )}

        {searchParams.get("error") === "not_owner" && (
          <div role="alert" className="mb-5 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            This account is not provisioned for owner access. Contact the system administrator.
          </div>
        )}
        {searchParams.get("error") === "owner_unavailable" && (
          <div role="alert" className="mb-5 border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Owner access could not be verified. Try again later or contact the system administrator.
          </div>
        )}

        {state?.error && (
          <div role="alert" className="mb-5 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {state.error}
          </div>
        )}

        <form action={action} className="space-y-5">
          <div>
            <label htmlFor="identifier" className="mb-2 block text-sm font-medium text-slate-700">Username or email</label>
            <input
              id="identifier"
              name="identifier"
              type="text"
              autoComplete="username"
              required
              className="h-11 w-full border border-slate-300 px-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>
          <div>
            <label htmlFor="password" className="mb-2 block text-sm font-medium text-slate-700">Password</label>
            <PasswordInput
              id="password"
              name="password"
              autoComplete="current-password"
              required
            />
          </div>
          <button
            type="submit"
            disabled={pending}
            className="h-11 w-full bg-blue-700 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
          >
            {pending ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <div className="mt-5 space-y-2 text-center text-sm">
          <Link href="/reset-password" className="block font-medium text-blue-700 hover:underline">Forgot username or password?</Link>
          <p className="text-xs text-slate-500">Forgot your username? Sign in with your registered email and find it in Settings → Account &amp; Security.</p>
        </div>
        <p className="mt-8 border-t border-slate-200 pt-5 text-center text-xs text-slate-500">
          Developed by M&amp;D Technologies
        </p>
      </section>
    </main>
  );
}
