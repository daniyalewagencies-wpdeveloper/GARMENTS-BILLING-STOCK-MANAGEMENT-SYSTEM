import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default function Home() {
  return (
    <Suspense fallback={null}>
      <AuthenticatedRootRedirect />
    </Suspense>
  );
}

async function AuthenticatedRootRedirect() {
  await connection();
  const supabase = await createClient();
  if (!supabase) {
    return redirect("/login?configuration=missing");
  }

  const { data } = await supabase.auth.getUser();
  return redirect(data.user ? "/dashboard" : "/login");
}
