import Link from "next/link";
import { connection } from "next/server";
import { requireOwner } from "@/lib/auth/owner";
import { formatPkr, parseMoneyMinor } from "@/lib/calculations/money";
import { BusinessCharts } from "@/components/dashboard/business-charts";
import { calculateDashboardMetrics } from "@/lib/dashboard/metrics";

export default async function DashboardPage() {
  await connection();
  const { supabase, user } = await requireOwner();
  const [invoices, payments, expenses, lots, dailyEntries, quickBills] = await Promise.all([
    supabase.from("invoices").select("invoice_date,grand_total,remaining_balance,lifecycle_status,payment_status").eq("owner_id", user.id),
    supabase.from("payments").select("payment_date,amount,status").eq("owner_id", user.id),
    supabase.from("expenses").select("expense_date,amount,status").eq("owner_id", user.id),
    supabase.from("stock_lots").select("received_quantity,used_quantity").eq("owner_id", user.id),
    supabase.from("daily_entries").select("id,status").eq("owner_id", user.id).eq("status", "Unbilled"),
    supabase.rpc("simple_bill_summary",{p_from:null,p_to:null}).maybeSingle(),
  ]);

  const invoiceRows = invoices.data || [];
  const paymentRows = payments.data || [];
  const expenseRows = expenses.data || [];
  const lotRows = lots.data || [];
  const finalizedInvoices = invoiceRows.filter((invoice) => invoice.lifecycle_status === "Finalized");
  const metrics = calculateDashboardMetrics({ invoices: invoiceRows, payments: paymentRows, expenses: expenseRows, stockLots: lotRows });
  const queryFailures = [
    { source: "Invoices", error: invoices.error },
    { source: "Quick bills", error: quickBills.error },
    { source: "Payments", error: payments.error },
    { source: "Expenses", error: expenses.error },
    { source: "Stock lots", error: lots.error },
    { source: "Unbilled entries", error: dailyEntries.error },
  ].filter((failure) => Boolean(failure.error));

  const monthKey = (date: string) => date.slice(0, 7);
  const karachiMonth = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi", year: "numeric", month: "2-digit" }).format(new Date());
  const [currentYear, currentMonth] = karachiMonth.split("-").map(Number);
  const monthNames = Array.from({ length: 6 }, (_, index) => {
    const absoluteMonth = currentYear * 12 + currentMonth - 1 - (5 - index);
    const year = Math.floor(absoluteMonth / 12);
    const month = absoluteMonth % 12 + 1;
    return { key: `${year}-${String(month).padStart(2, "0")}`, label: new Intl.DateTimeFormat("en-PK", { timeZone: "Asia/Karachi", month: "short" }).format(new Date(Date.UTC(year, month - 1, 1))) };
  });
  const chartUnavailable = Boolean(invoices.error || payments.error || expenses.error);
  const chartData = chartUnavailable ? [] : monthNames.map(({ key, label }) => ({
    month: label,
    billed: Number(finalizedInvoices.filter((invoice) => monthKey(invoice.invoice_date) === key)
      .reduce((sum, invoice) => sum + parseMoneyMinor(String(invoice.grand_total)), BigInt(0)) / BigInt(100)),
    payments: Number(paymentRows.filter((payment) => payment.status === "Active" && monthKey(payment.payment_date) === key)
      .reduce((sum, payment) => sum + parseMoneyMinor(String(payment.amount)), BigInt(0)) / BigInt(100)),
    expenses: Number(expenseRows.filter((expense) => expense.status === "Active" && monthKey(expense.expense_date) === key)
      .reduce((sum, expense) => sum + parseMoneyMinor(String(expense.amount)), BigInt(0)) / BigInt(100)),
  }));

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><div>
        <p className="text-sm font-medium text-blue-700">Workspace</p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-950">Dashboard</h1>
      </div><Link href="/dashboard/simple-bills" className="rounded bg-blue-700 px-5 py-3 text-sm font-semibold text-white">+ Create Quick Bill</Link></div>
      {queryFailures.length ? (
        <section role="alert" className="mb-5 border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <p className="font-semibold">Some dashboard data could not be loaded. Affected metrics are marked unavailable, not zero.</p>
          <ul className="mt-2 space-y-1">
            {queryFailures.map(({ source, error }) => (
              <li key={source}><strong>{source}:</strong> {error?.code ? `${error.code} — ` : ""}{error?.message}</li>
            ))}
          </ul>
        </section>
      ) : null}
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {[
          ["Quick bill statements (document only)", quickBills.error || !quickBills.data ? "Unavailable" : formatPkr(parseMoneyMinor(String((quickBills.data as {total_amount:string}).total_amount)))],
          ["Ledger invoices (finalized)", invoices.error ? "Unavailable" : formatPkr(metrics.billed)],
          ["Payments received", payments.error ? "Unavailable" : formatPkr(metrics.received)],
          ["Outstanding balance", invoices.error ? "Unavailable" : formatPkr(metrics.outstanding)],
          ["Active expenses", expenses.error ? "Unavailable" : formatPkr(metrics.expenseTotal)],
          ["Net recorded cash flow", payments.error || expenses.error ? "Unavailable" : formatPkr(metrics.netRecordedCashFlow)],
          ["Unbilled entries", dailyEntries.error ? "Unavailable" : String(dailyEntries.data?.length || 0)],
          ["Boriyan received", lots.error ? "Unavailable" : metrics.receivedStock.toLocaleString("en-PK")],
          ["Boriyan used", lots.error ? "Unavailable" : metrics.usedStock.toLocaleString("en-PK")],
          ["Boriyan available", lots.error ? "Unavailable" : metrics.availableStock.toLocaleString("en-PK")],
        ].map(([label, value]) => (
          <article key={label} className="border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">{label}</p>
            <p className="mt-2 text-xl font-semibold text-slate-950">{value}</p>
          </article>
        ))}
      </section>
      <p className="mt-3 text-xs text-slate-500">Quick bills are calculation-only documents and are not posted to the receivables ledger. Net recorded cash flow is recorded payments minus active expenses (including salary payments), not profit.</p>
      <div className="mt-6">
        {chartUnavailable ? (
          <div className="border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Monthly chart unavailable because one or more invoice, payment or expense queries failed. See the query errors above.</div>
        ) : <BusinessCharts data={chartData} />}
      </div>
    </div>
  );
}
