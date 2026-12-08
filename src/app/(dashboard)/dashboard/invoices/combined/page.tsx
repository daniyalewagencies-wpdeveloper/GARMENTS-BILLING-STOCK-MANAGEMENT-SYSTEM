import { connection } from "next/server";
import { requireOwner } from "@/lib/auth/owner";
import { CombinedStatementForm } from "@/components/billing/combined-statement-form";

export default async function CombinedStatementPage() {
  await connection();
  const { supabase, user } = await requireOwner();
  const invoices = await supabase
    .from("invoices")
    .select("id,invoice_number,internal_reference,invoice_date,customer_id,customer_name_snapshot,subtotal,lifecycle_status")
    .eq("owner_id", user.id)
    .eq("lifecycle_status", "Finalized")
    .order("invoice_date", { ascending: false });

  return (
    <div>
      <div className="mb-6">
        <p className="text-sm font-medium text-blue-700">Invoices</p>
        <h1 className="mt-1 text-2xl font-semibold">Combined Bill Statement</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          Select saved invoices to build a read-only statement. Printing or reprinting does not create duplicate financial records.
        </p>
      </div>
      {invoices.error ? (
        <div className="mb-5 border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          Unable to load saved invoices. Apply the database migrations first.
        </div>
      ) : null}
      <section className="border border-slate-200 bg-white p-4 sm:p-6">
        <CombinedStatementForm invoices={(invoices.data || []) as Array<{
          id: string;
          invoice_number: string | null;
          internal_reference: string;
          invoice_date: string;
          customer_id: string;
          customer_name_snapshot: string;
          subtotal: number | string;
          lifecycle_status: string;
        }>} />
      </section>
    </div>
  );
}
