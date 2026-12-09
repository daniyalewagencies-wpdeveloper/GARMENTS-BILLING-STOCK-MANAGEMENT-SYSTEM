import { connection } from "next/server";
import { requireOwner } from "@/lib/auth/owner";
import { formatPkr, parseMoneyMinor } from "@/lib/calculations/money";
import { BusinessCharts } from "@/components/dashboard/business-charts";

export default async function DashboardPage() {
  await connection();
  const { supabase, user } = await requireOwner();
  const [invoices, payments, expenses, lots, dailyEntries] = await Promise.all([
    supabase.from("invoices").select("invoice_date,grand_total,remaining_balance,lifecycle_status,payment_status").eq("owner_id", user.id),
    supabase.from("payments").select("payment_date,amount,status").eq("owner_id", user.id),
    supabase.from("expenses").select("expense_date,amount,status").eq("owner_id", user.id),
    supabase.from("stock_lots").select("received_quantity,used_quantity").eq("owner_id", user.id),
    supabase.from("daily_entries").select("id,status").eq("owner_id", user.id).eq("status", "Unbilled"),
  ]);

  const invoiceRows = invoices.data || [];
  const paymentRows = payments.data || [];
  const expenseRows = expenses.data || [];
  const lotRows = lots.data || [];
  const activeInvoices = invoiceRows.filter((invoice) => invoice.lifecycle_status !== "Cancelled");
  const totalBilled = activeInvoices.reduce((sum, invoice) => sum + parseMoneyMinor(String(invoice.grand_total)), BigInt(0));
  const outstanding = activeInvoices.reduce((sum, invoice) => sum + parseMoneyMinor(String(invoice.remaining_balance)), BigInt(0));
  const received = paymentRows.filter((payment) => payment.status === "Active").reduce((sum, payment) => sum + parseMoneyMinor(String(payment.amount)), BigInt(0));
  const expenseTotal = expenseRows.filter((expense) => expense.status === "Active").reduce((sum, expense) => sum + parseMoneyMinor(String(expense.amount)), BigInt(0));
  const receivedStock = lotRows.reduce((sum, lot) => sum + Number(lot.received_quantity), 0);
  const usedStock = lotRows.reduce((sum, lot) => sum + Number(lot.used_quantity), 0);
  const availableStock = receivedStock - usedStock;

  const monthKey = (date: string) => date.slice(0, 7);
  const monthNames = Array.from({ length: 6 }, (_, index) => {
    const date = new Date();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() - (5 - index));
    return { key: date.toISOString().slice(0, 7), label: date.toLocaleString("en-PK", { month: "short", timeZone: "UTC" }) };
  });
  const chartData = monthNames.map(({ key, label }) => ({
    month: label,
    billed: Number(activeInvoices.filter((invoice) => monthKey(invoice.invoice_date) === key)
      .reduce((sum, invoice) => sum + parseMoneyMinor(String(invoice.grand_total)), BigInt(0)) / BigInt(100)),
    payments: Number(paymentRows.filter((payment) => payment.status === "Active" && monthKey(payment.payment_date) === key)
      .reduce((sum, payment) => sum + parseMoneyMinor(String(payment.amount)), BigInt(0)) / BigInt(100)),
    expenses: Number(expenseRows.filter((expense) => expense.status === "Active" && monthKey(expense.expense_date) === key)
      .reduce((sum, expense) => sum + parseMoneyMinor(String(expense.amount)), BigInt(0)) / BigInt(100)),
  }));

  return (
    <div>
      <div className="mb-6">
        <p className="text-sm font-medium text-blue-700">Workspace</p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-950">Dashboard</h1>
      </div>
      {(invoices.error || payments.error || expenses.error || lots.error || dailyEntries.error) ? (
        <div className="mb-5 border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Some live modules have pending migration verification. Metrics below are shown only for successfully loaded real records.
        </div>
      ) : null}
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {[
          ["Actual billed", formatPkr(totalBilled)],
          ["Payments received", formatPkr(received)],
          ["Outstanding balance", formatPkr(outstanding)],
          ["Active expenses", formatPkr(expenseTotal)],
          ["Unbilled entries", String(dailyEntries.data?.length || 0)],
          ["Boriyan received", receivedStock.toLocaleString("en-PK")],
          ["Boriyan used", usedStock.toLocaleString("en-PK")],
          ["Boriyan available", availableStock.toLocaleString("en-PK")],
        ].map(([label, value]) => (
          <article key={label} className="border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">{label}</p>
            <p className="mt-2 text-xl font-semibold text-slate-950">{value}</p>
          </article>
        ))}
      </section>
      <div className="mt-6">
        <BusinessCharts data={chartData} />
      </div>
    </div>
  );
}
