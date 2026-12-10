"use client";

import { useActionState } from "react";
import { changeAccountEmail, changeAccountPassword, updateUsername } from "@/app/actions/account";
import { PasswordInput } from "@/components/auth/password-input";

type Action = (state: { error?: string; success?: string } | null, formData: FormData) => Promise<{ error?: string; success?: string } | null>;

function Feedback({ state }: { state: { error?: string; success?: string } | null }) {
  if (state?.error) return <p role="alert" className="mt-3 border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p>;
  if (state?.success) return <p role="status" className="mt-3 border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{state.success}</p>;
  return null;
}

function Submit({ pending, children }: { pending: boolean; children: string }) {
  return <button type="submit" disabled={pending} className="mt-4 h-10 bg-blue-700 px-4 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60">{pending ? "Saving…" : children}</button>;
}

export function AccountSecurity({ email, username }: { email: string; username: string | null }) {
  const [usernameState, usernameAction, usernamePending] = useActionState(updateUsername as Action, null);
  const [emailState, emailAction, emailPending] = useActionState(changeAccountEmail as Action, null);
  const [passwordState, passwordAction, passwordPending] = useActionState(changeAccountPassword as Action, null);

  return (
    <section className="border border-slate-200 bg-white p-5 sm:p-6">
      <div className="mb-5">
        <p className="text-sm font-medium text-blue-700">Owner account</p>
        <h2 className="mt-1 text-lg font-semibold text-slate-950">Account &amp; Security</h2>
        <p className="mt-1 text-sm text-slate-600">Changes are reverified against your existing owner account. Business records and account identity stay linked.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <form action={usernameAction} className="border-t border-slate-200 pt-5">
          <h3 className="font-semibold text-slate-900">Username</h3>
          <p className="mt-1 text-sm text-slate-600">Current username: <strong>{username || "Not set"}</strong></p>
          <label className="mt-4 grid gap-2 text-sm font-medium">New username
            <input name="username" defaultValue={username ?? ""} minLength={3} maxLength={30} autoComplete="username" required className="h-11 border border-slate-300 px-3" />
          </label>
          <label className="mt-3 block text-sm font-medium" htmlFor="username-current-password">Current password</label>
          <PasswordInput id="username-current-password" name="currentPassword" autoComplete="current-password" required />
          <Submit pending={usernamePending}>Update username</Submit>
          <Feedback state={usernameState} />
        </form>

        <form action={emailAction} className="border-t border-slate-200 pt-5">
          <h3 className="font-semibold text-slate-900">Email address</h3>
          <p className="mt-1 break-all text-sm text-slate-600">Registered email: <strong>{email}</strong></p>
          <label className="mt-4 grid gap-2 text-sm font-medium">New email
            <input name="email" type="email" autoComplete="email" required className="h-11 border border-slate-300 px-3" />
          </label>
          <label className="mt-3 block text-sm font-medium" htmlFor="email-current-password">Current password</label>
          <PasswordInput id="email-current-password" name="currentPassword" autoComplete="current-password" required />
          <Submit pending={emailPending}>Request email change</Submit>
          <Feedback state={emailState} />
        </form>

        <form action={passwordAction} className="border-t border-slate-200 pt-5 lg:col-span-2">
          <h3 className="font-semibold text-slate-900">Password</h3>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <label className="text-sm font-medium">Current password<PasswordInput id="change-current-password" name="currentPassword" autoComplete="current-password" required /></label>
            <label className="text-sm font-medium">New password<PasswordInput id="change-new-password" name="newPassword" autoComplete="new-password" minLength={8} required /></label>
            <label className="text-sm font-medium">Confirm new password<PasswordInput id="change-confirm-password" name="confirmPassword" autoComplete="new-password" minLength={8} required /></label>
          </div>
          <p className="mt-2 text-xs text-slate-500">Use at least 8 characters. A successful change closes all active sessions and returns you to sign in.</p>
          <Submit pending={passwordPending}>Change password</Submit>
          <Feedback state={passwordState} />
        </form>
      </div>
    </section>
  );
}
