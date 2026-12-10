import { connection } from "next/server";
import { requireOwner } from "@/lib/auth/owner";
import { formatPkr, parseMoneyMinor } from "@/lib/calculations/money";
import Link from "next/link";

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
  let expensesQuery = supabase.from("expenses").select("amount,status,expense_date,category_id").eq("owner_id", user.id);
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
  const [invoices, payments, expenses, stockLots, categories, quickBills] = await Promise.all([
    invoicesQuery,
    paymentsQuery,
    expensesQuery,
    supabase.from("stock_lots").select("received_quantity,used_quantity").eq("owner_id", user.id),
    supabase.from("expense_categories").select("id,name").eq("owner_id", user.id),
    supabase.rpc("simple_bill_summary",{p_from:from||null,p_to:to||null}).maybeSingle(),
  ]);
  const billed = (invoices.data || []).filter((row) => row.lifecycle_status === "Finalized").reduce((sum, row) => sum + parseMoneyMinor(String(row.grand_total)), BigInt(0));
  const received = (payments.data || []).filter((row) => row.status === "Active").reduce((sum, row) => sum + parseMoneyMinor(String(row.amount)), BigInt(0));
  const expensesTotal = (expenses.data || []).filter((row) => row.status === "Active").reduce((sum, row) => sum + parseMoneyMinor(String(row.amount)), BigInt(0));
  const receivedStock = (stockLots.data || []).reduce((sum, lot) => sum + Number(lot.received_quantity), 0);
  const usedStock = (stockLots.data || []).reduce((sum, lot) => sum + Number(lot.used_quantity), 0);
  const expenseByCategory = new Map<string, bigint>();
  for (const expense of (expenses.data || []).filter((row) => row.status === "Active")) {
    expenseByCategory.set(expense.category_id, (expenseByCategory.get(expense.category_id) || BigInt(0)) + parseMoneyMinor(String(expense.amount)));
  }

  return (
    <div>
      <div className="mb-6">
        <p className="text-sm font-medium text-blue-700">Business reports</p>
        <h1 className="mt-1 text-2xl font-semibold">Reports</h1>
      </div>
      <form className="mb-6 flex flex-wrap items-end gap-3 border border-slate-200 bg-white p-4">
        <label className="grid w-full gap-1 text-sm font-medium sm:w-auto">From date<input name="from" type="date" defaultValue={from} className="h-10 min-w-0 w-full border border-slate-300 px-3" /></label>
        <label className="grid w-full gap-1 text-sm font-medium sm:w-auto">To date<input name="to" type="date" defaultValue={to} className="h-10 min-w-0 w-full border border-slate-300 px-3" /></label>
        <button className="h-10 w-full bg-blue-700 px-4 text-sm font-semibold text-white sm:w-auto" type="submit">Apply filter</button>
        <Link className="inline-flex h-10 items-center border border-slate-300 px-4 text-sm font-semibold" href={`/api/reports/export?format=xlsx&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`}>Export Excel</Link>
        <Link className="inline-flex h-10 items-center border border-slate-300 px-4 text-sm font-semibold" href={`/api/reports/export?format=pdf&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`}>Export PDF</Link>
      </form>
      {(invoices.error || payments.error || expenses.error || stockLots.error || categories.error || quickBills.error) ? (
        <div className="mb-5 border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Some report tables are pending migration approval. No sample or fake metrics are shown.
        </div>
      ) : null}
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <article className="border border-slate-200 bg-white p-5"><p className="text-xs font-medium text-slate-500">Quick statements (document only)</p><p className="mt-2 text-2xl font-semibold">{quickBills.error||!quickBills.data?"Unavailable":formatPkr(parseMoneyMinor(String((quickBills.data as {total_amount:string}).total_amount)))}</p></article>
        <article className="border border-slate-200 bg-white p-5"><p className="text-xs font-medium text-slate-500">Ledger invoices (finalized)</p><p className="mt-2 text-2xl font-semibold">{invoices.error ? "Unavailable" : formatPkr(billed)}</p></article>
        <article className="border border-slate-200 bg-white p-5"><p className="text-xs font-medium text-slate-500">Payments received</p><p className="mt-2 text-2xl font-semibold">{payments.error ? "Unavailable" : formatPkr(received)}</p></article>
        <article className="border border-slate-200 bg-white p-5"><p className="text-xs font-medium text-slate-500">Active expenses</p><p className="mt-2 text-2xl font-semibold">{expenses.error ? "Unavailable" : formatPkr(expensesTotal)}</p></article>
        <article className="border border-slate-200 bg-white p-5"><p className="text-xs font-medium text-slate-500">Net recorded cash flow</p><p className="mt-2 text-2xl font-semibold">{payments.error || expenses.error ? "Unavailable" : formatPkr(received - expensesTotal)}</p></article>
      </section>
      <section className="mt-6 grid gap-3 sm:grid-cols-3">
        <article className="border border-slate-200 bg-white p-5"><p className="text-xs text-slate-500">Boriyan received</p><p className="mt-2 text-xl font-semibold">{stockLots.error ? "Unavailable" : receivedStock}</p></article>
        <article className="border border-slate-200 bg-white p-5"><p className="text-xs text-slate-500">Boriyan used</p><p className="mt-2 text-xl font-semibold">{stockLots.error ? "Unavailable" : usedStock}</p></article>
        <article className="border border-slate-200 bg-white p-5"><p className="text-xs text-slate-500">Available boriyan</p><p className="mt-2 text-xl font-semibold">{stockLots.error ? "Unavailable" : receivedStock-usedStock}</p></article>
      </section>
      <section className="mt-6 border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">Active expenses by category</h2>
        {expenses.error || categories.error ? <p className="mt-3 text-sm text-amber-800">Category totals unavailable because expense data could not be loaded.</p> : (
          <div className="mt-3 divide-y divide-slate-100">
            {(categories.data || []).map((category) => (
              <div key={category.id} className="flex justify-between gap-4 py-2 text-sm"><span>{category.name}</span><strong>{formatPkr(expenseByCategory.get(category.id) || BigInt(0))}</strong></div>
            ))}
            {categories.data?.length === 0 ? <p className="py-2 text-sm text-slate-500">No expense categories.</p> : null}
          </div>
        )}
      </section>
    </div>
  );
}
