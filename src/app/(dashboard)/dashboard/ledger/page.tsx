import { connection } from "next/server";
import { requireOwner } from "@/lib/auth/owner";
import { formatPkr, parseMoneyMinor } from "@/lib/calculations/money";
import { postCustomerOpeningBalance } from "@/app/actions/payments";

export default async function CustomerLedgerPage() {
  await connection();
  const { supabase, user } = await requireOwner();
  const [customers, ledger, credits] = await Promise.all([
    supabase.from("customers").select("id,name,opening_balance,opening_balance_date").eq("owner_id", user.id).order("name"),
    supabase.from("ledger_entries").select("id,entry_date,reference_type,reference_number,description,debit,credit,customer_id").eq("owner_id", user.id).order("entry_date", { ascending: false }).limit(500),
    supabase.from("customer_credits").select("customer_id,balance").eq("owner_id", user.id),
  ]);

  const customerById = new Map((customers.data || []).map((customer) => [customer.id, customer]));
  const creditById = new Map((credits.data || []).map((credit) => [credit.customer_id, credit.balance]));

  return (
    <div>
      <div className="mb-6">
        <p className="text-sm font-medium text-blue-700">Finance</p>
        <h1 className="mt-1 text-2xl font-semibold">Customer Ledger</h1>
      </div>
      {(customers.error || ledger.error || credits.error) ? (
        <div className="mb-5 border border-red-200 bg-red-50 p-4 text-sm text-red-800">Unable to load ledger data. Migration 006 must be applied for payment and credit tables.</div>
      ) : null}

      <section className="mb-6 border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">Post customer opening balance</h2>
        <p className="mt-1 text-sm text-slate-600">
          Positive values create a customer debit; negative values create a customer credit. This posts an opening ledger entry once by source reference.
        </p>
        <form action={postCustomerOpeningBalance} className="mt-4 grid gap-3 md:grid-cols-[1fr_180px_180px_auto]">
          <select name="customerId" required className="h-11 border border-slate-300 px-3 text-sm">
            <option value="">Select customer</option>
            {(customers.data || []).map((customer) => (
              <option key={customer.id} value={customer.id}>{customer.name}</option>
            ))}
          </select>
          <input name="amount" type="number" step="0.01" required placeholder="Opening amount" className="h-11 border border-slate-300 px-3 text-sm" />
          <input name="entryDate" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} className="h-11 border border-slate-300 px-3 text-sm" />
          <button type="submit" className="h-11 bg-slate-900 px-5 text-sm font-semibold text-white">Post opening balance</button>
        </form>
      </section>

      <section className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {(customers.data || []).map((customer) => (
          <article key={customer.id} className="border border-slate-200 bg-white p-4">
            <p className="text-sm font-semibold">{customer.name}</p>
            <p className="mt-2 text-xs text-slate-500">Opening balance</p>
            <p className="font-semibold">{formatPkr(parseMoneyMinor(String(customer.opening_balance)))}</p>
            <p className="mt-2 text-xs text-slate-500">Available credit</p>
            <p className="font-semibold">{formatPkr(parseMoneyMinor(String(creditById.get(customer.id) || "0")))}</p>
          </article>
        ))}
      </section>

      <section className="overflow-x-auto border border-slate-200 bg-white">
        <table className="w-full min-w-[850px] text-left text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="p-3">Date</th>
              <th className="p-3">Customer</th>
              <th className="p-3">Reference</th>
              <th className="p-3">Description</th>
              <th className="p-3 text-right">Debit</th>
              <th className="p-3 text-right">Credit</th>
            </tr>
          </thead>
          <tbody>
            {(ledger.data || []).map((entry) => (
              <tr key={entry.id} className="border-t border-slate-100">
                <td className="p-3">{entry.entry_date}</td>
                <td className="p-3">{customerById.get(entry.customer_id)?.name || "Customer"}</td>
                <td className="p-3">{entry.reference_number || entry.reference_type}</td>
                <td className="p-3">{entry.description}</td>
                <td className="p-3 text-right">{formatPkr(parseMoneyMinor(String(entry.debit)))}</td>
                <td className="p-3 text-right">{formatPkr(parseMoneyMinor(String(entry.credit)))}</td>
              </tr>
            ))}
            {!(ledger.data || []).length ? (
              <tr><td colSpan={6} className="p-8 text-center text-slate-500">No ledger transactions found.</td></tr>
            ) : null}
          </tbody>
        </table>
      </section>
    </div>
  );
}
