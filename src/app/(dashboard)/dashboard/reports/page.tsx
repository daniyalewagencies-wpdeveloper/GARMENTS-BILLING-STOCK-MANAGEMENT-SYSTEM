import { connection } from "next/server";
import { requireOwner } from "@/lib/auth/owner";
import { formatPkr, parseMoneyMinor } from "@/lib/calculations/money";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  await connection();
  const { from = "", to = "" } = await searchParams;
  const { supabase, user } = await requireOwner();
  let invoicesQuery = supabase.from("invoices").select("subtotal,grand_total,amount_received,lifecycle_status,invoice_date").eq("owner_id", user.id);
  let paymentsQuery = supabase.from("payments").select("amount,status,payment_date").eq("owner_id", user.id);
  let expensesQuery = supabase.from("expenses").select("amount,status,expense_date").eq("owner_id", user.id);
  if (from) {
    invoicesQuery = invoicesQuery.gte("invoice_date", from);
    paymentsQuery = paymentsQuery.gte("payment_date", from);
    expensesQuery = expensesQuery.gte("expense_date", from);
  }
  if (to) {
    invoicesQuery = invoicesQuery.lte("invoice_date", to);
    paymentsQuery = paymentsQuery.lte("payment_date", to);
    expensesQuery = expensesQuery.lte("expense_date", to);
  }
  const [invoices, payments, expenses, stockLots] = await Promise.all([
    invoicesQuery,
    paymentsQuery,
    expensesQuery,
    supabase.from("stock_lots").select("received_quantity,used_quantity").eq("owner_id", user.id),
  ]);
  const billed = (invoices.data || []).filter((row) => row.lifecycle_status !== "Cancelled").reduce((sum, row) => sum + parseMoneyMinor(String(row.grand_total)), BigInt(0));
  const received = (payments.data || []).filter((row) => row.status === "Active").reduce((sum, row) => sum + parseMoneyMinor(String(row.amount)), BigInt(0));
  const expensesTotal = (expenses.data || []).filter((row) => row.status === "Active").reduce((sum, row) => sum + parseMoneyMinor(String(row.amount)), BigInt(0));
  const receivedStock = (stockLots.data || []).reduce((sum, lot) => sum + Number(lot.received_quantity), 0);
  const usedStock = (stockLots.data || []).reduce((sum, lot) => sum + Number(lot.used_quantity), 0);

  return (
    <div>
      <div className="mb-6">
        <p className="text-sm font-medium text-blue-700">Business reports</p>
        <h1 className="mt-1 text-2xl font-semibold">Reports</h1>
      </div>
      <form className="mb-6 flex flex-wrap items-end gap-3 border border-slate-200 bg-white p-4">
        <label className="grid gap-1 text-sm font-medium">From date<input name="from" type="date" defaultValue={from} className="h-10 border border-slate-300 px-3" /></label>
        <label className="grid gap-1 text-sm font-medium">To date<input name="to" type="date" defaultValue={to} className="h-10 border border-slate-300 px-3" /></label>
        <button className="h-10 bg-blue-700 px-4 text-sm font-semibold text-white" type="submit">Apply filter</button>
      </form>
      {(invoices.error || payments.error || expenses.error || stockLots.error) ? (
        <div className="mb-5 border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Some report tables are pending migration approval. No sample or fake metrics are shown.
        </div>
      ) : null}
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <article className="border border-slate-200 bg-white p-5"><p className="text-xs font-medium text-slate-500">Actual billed</p><p className="mt-2 text-2xl font-semibold">{formatPkr(billed)}</p></article>
        <article className="border border-slate-200 bg-white p-5"><p className="text-xs font-medium text-slate-500">Payments received</p><p className="mt-2 text-2xl font-semibold">{formatPkr(received)}</p></article>
        <article className="border border-slate-200 bg-white p-5"><p className="text-xs font-medium text-slate-500">Active expenses</p><p className="mt-2 text-2xl font-semibold">{formatPkr(expensesTotal)}</p></article>
        <article className="border border-slate-200 bg-white p-5"><p className="text-xs font-medium text-slate-500">Net recorded cash flow</p><p className="mt-2 text-2xl font-semibold">{formatPkr(received - expensesTotal)}</p></article>
      </section>
      <section className="mt-6 grid gap-3 sm:grid-cols-3">
        <article className="border border-slate-200 bg-white p-5"><p className="text-xs text-slate-500">Boriyan received</p><p className="mt-2 text-xl font-semibold">{receivedStock}</p></article>
        <article className="border border-slate-200 bg-white p-5"><p className="text-xs text-slate-500">Boriyan used</p><p className="mt-2 text-xl font-semibold">{usedStock}</p></article>
        <article className="border border-slate-200 bg-white p-5"><p className="text-xs text-slate-500">Available boriyan</p><p className="mt-2 text-xl font-semibold">{receivedStock-usedStock}</p></article>
      </section>
    </div>
  );
}
