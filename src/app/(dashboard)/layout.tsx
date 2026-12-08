import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/layout/app-shell";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-100" aria-label="Loading protected application" />}>
      <ProtectedDashboard>{children}</ProtectedDashboard>
    </Suspense>
  );
}

async function ProtectedDashboard({ children }: { children: React.ReactNode }) {
  await connection();
  const supabase = await createClient();
  if (!supabase) {
    redirect("/login?configuration=missing");
  }

  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    redirect("/login");
  }

  return <AppShell>{children}</AppShell>;
}
