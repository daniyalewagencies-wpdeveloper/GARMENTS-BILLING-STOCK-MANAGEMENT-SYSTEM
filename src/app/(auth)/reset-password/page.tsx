"use client";

import { useActionState } from "react";
import { resetPassword } from "@/app/actions/auth";
import Link from "next/link";

export default function ResetPasswordPage() {
  const [state, action, pending] = useActionState(resetPassword, null);

  return (
    <main className="grid min-h-screen place-items-center bg-slate-100 px-4">
      <section className="w-full max-w-md border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-700">Account recovery</p>
        <h1 className="mt-2 text-2xl font-semibold text-slate-950">Reset password</h1>

        {state?.error && (
          <div role="alert" className="mt-5 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {state.error}
          </div>
        )}
        {state?.success && (
          <div role="status" className="mt-5 border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {state.success}
          </div>
        )}

        <form action={action} className="mt-6 space-y-5">
          <div>
            <label htmlFor="email" className="mb-2 block text-sm font-medium text-slate-700">Email address</label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              className="h-11 w-full border border-slate-300 px-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>
          <button type="submit" disabled={pending} className="h-11 w-full bg-blue-700 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60">
            {pending ? "Sending..." : "Send reset instructions"}
          </button>
        </form>

        <Link href="/login" className="mt-5 block text-center text-sm font-medium text-blue-700 hover:underline">Back to sign in</Link>
        <p className="mt-8 border-t border-slate-200 pt-5 text-center text-xs text-slate-500">Developed by M&amp;D Technologies</p>
      </section>
    </main>
  );
}
