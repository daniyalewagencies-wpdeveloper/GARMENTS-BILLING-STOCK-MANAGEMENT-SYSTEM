"use client";

import { useActionState } from "react";
import { updatePassword } from "@/app/actions/auth";

export default function UpdatePasswordPage() {
  const [state, action, pending] = useActionState(updatePassword, null);

  return (
    <main className="grid min-h-screen place-items-center bg-slate-100 px-4">
      <section className="w-full max-w-md border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-700">Account recovery</p>
        <h1 className="mt-2 text-2xl font-semibold text-slate-950">Choose a new password</h1>

        {state?.error && (
          <div role="alert" className="mt-5 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {state.error}
          </div>
        )}

        <form action={action} className="mt-6 space-y-5">
          <div>
            <label htmlFor="password" className="mb-2 block text-sm font-medium text-slate-700">New password</label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              className="h-11 w-full border border-slate-300 px-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>
          <div>
            <label htmlFor="confirmPassword" className="mb-2 block text-sm font-medium text-slate-700">Confirm password</label>
            <input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              className="h-11 w-full border border-slate-300 px-3 text-sm outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
          </div>
          <button type="submit" disabled={pending} className="h-11 w-full bg-blue-700 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60">
            {pending ? "Updating..." : "Update password"}
          </button>
        </form>

        <p className="mt-8 border-t border-slate-200 pt-5 text-center text-xs text-slate-500">Developed by M&amp;D Technologies</p>
      </section>
    </main>
  );
}
