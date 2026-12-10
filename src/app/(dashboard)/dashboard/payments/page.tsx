import { connection } from "next/server";
import { requireOwner } from "@/lib/auth/owner";
import { applyCustomerCredit, postCustomerPayment, reverseCustomerPayment } from "@/app/actions/payments";
import { formatPkr, parseMoneyMinor } from "@/lib/calculations/money";

export default async function PaymentsPage() {
  await connection();
  const { supabase, user } = await requireOwner();
  const [customers, invoices, payments, credits] = await Promise.all([
    supabase.from("customers").select("id,name").eq("owner_id", user.id).eq("is_active", true).order("name"),
    supabase.from("invoices").select("id,internal_reference,invoice_number,customer_id,customer_name_snapshot,remaining_balance,lifecycle_status").eq("owner_id", user.id).eq("lifecycle_status", "Finalized").gt("remaining_balance", 0).order("invoice_date"),
    supabase.from("payments").select("id,receipt_number,payment_date,amount,payment_method,reference,status,customer_id").eq("owner_id", user.id).order("payment_date", { ascending: false }).limit(100),
    supabase.from("customer_credits").select("customer_id,balance").eq("owner_id", user.id),
  ]);
  const error = customers.error || invoices.error || payments.error || credits.error;

  return (
    <div>
      <div className="mb-6">
        <p className="text-sm font-medium text-blue-700">Finance</p>
        <h1 className="mt-1 text-2xl font-semibold">Payments</h1>
      </div>
      {error ? <div className="mb-5 border border-red-200 bg-red-50 p-4 text-sm text-red-800">Unable to load payment data. Apply migration 006 before using this module.</div> : null}
      <div className="grid gap-6 xl:grid-cols-[420px_minmax(0,1fr)]">
        <section className="border border-slate-200 bg-white p-5">
          <h2 className="font-semibold">Receive customer payment</h2>
          <form action={postCustomerPayment} className="mt-4 space-y-3">
            <label className="block text-sm font-medium">Customer
              <select name="customerId" required className="mt-2 h-11 w-full border border-slate-300 px-3">
                <option value="">Select customer</option>
                {(customers.data || []).map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}
              </select>
            </label>
            <label className="block text-sm font-medium">Specific invoice (optional)
              <select name="invoiceId" className="mt-2 h-11 w-full border border-slate-300 px-3">
                <option value="">Allocate to oldest invoices</option>
                {(invoices.data || []).map((invoice) => (
                  <option key={invoice.id} value={invoice.id}>
                    {invoice.invoice_number || invoice.internal_reference} - {invoice.customer_name_snapshot}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="min-w-0 text-sm font-medium">Amount
                <input name="amount" type="number" min="0.01" step="0.01" required className="mt-2 h-11 min-w-0 w-full border border-slate-300 px-3" />
              </label>
              <label className="min-w-0 text-sm font-medium">Date
                <input name="paymentDate" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} className="mt-2 h-11 min-w-0 w-full border border-slate-300 px-3" />
              </label>
            </div>
            <label className="block text-sm font-medium">Payment method
              <select name="paymentMethod" required className="mt-2 h-11 w-full border border-slate-300 px-3">
                <option value="Cash">Cash</option>
                <option value="Bank">Bank</option>
                <option value="JazzCash">JazzCash</option>
                <option value="EasyPaisa">EasyPaisa</option>
                <option value="Cheque">Cheque</option>
              </select>
            </label>
            <label className="block text-sm font-medium">Reference
              <input name="reference" className="mt-2 h-11 w-full border border-slate-300 px-3" placeholder="Cheque / transaction reference" />
            </label>
            <input name="idempotencyKey" type="hidden" value="" />
            <button type="submit" className="h-11 w-full bg-blue-700 text-sm font-semibold text-white">Record payment</button>
          </form>
        </section>

        <section className="border border-slate-200 bg-white">
          <div className="border-b border-slate-200 p-4">
            <h2 className="font-semibold">Payment history</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr><th className="p-3">Receipt</th><th className="p-3">Date</th><th className="p-3">Amount</th><th className="p-3">Method</th><th className="p-3">Status</th><th className="p-3">Action</th></tr>
              </thead>
              <tbody>
                {(payments.data || []).map((payment) => (
                  <tr key={payment.id} className="border-t border-slate-100">
                    <td className="p-3 font-medium">{payment.receipt_number}</td>
                    <td className="p-3">{payment.payment_date}</td>
                    <td className="p-3">{formatPkr(parseMoneyMinor(String(payment.amount)))}</td>
                    <td className="p-3">{payment.payment_method}</td>
                    <td className="p-3">{payment.status}</td>
                    <td className="p-3">
                      {payment.status === "Active" ? (
                        <form action={reverseCustomerPayment} className="flex gap-1">
                          <input type="hidden" name="paymentId" value={payment.id} />
                          <input name="reason" required placeholder="Reason" className="h-8 w-32 border border-slate-300 px-2 text-xs" />
                          <button className="text-xs font-semibold text-red-700" type="submit">Reverse</button>
                        </form>
                      ) : null}
                    </td>
                  </tr>
                ))}
                {!(payments.data || []).length ? <tr><td colSpan={6} className="p-8 text-center text-slate-500">No payments found.</td></tr> : null}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="mt-6 border border-slate-200 bg-white p-5">
        <h2 className="font-semibold">Available customer credits</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {(credits.data || []).map((credit) => {
            const customer = (customers.data || []).find((item) => item.id === credit.customer_id);
            return (
              <div key={credit.customer_id} className="border border-slate-200 p-3 text-sm">
                <p className="font-medium">{customer?.name || "Customer"}</p>
                <p className="mt-1 text-slate-600">{formatPkr(parseMoneyMinor(String(credit.balance)))}</p>
              </div>
            );
          })}
          {!(credits.data || []).length ? <p className="text-sm text-slate-500">No customer credit balances.</p> : null}
        </div>
        <form action={applyCustomerCredit} className="mt-5 grid gap-3 border-t border-slate-200 pt-5 md:grid-cols-[1fr_1fr_180px_auto]">
          <label className="grid gap-1 text-sm font-medium">Customer
            <select name="customerId" required className="h-11 border border-slate-300 px-3">
              <option value="">Select customer</option>
              {(customers.data || []).map((customer) => <option key={customer.id} value={customer.id}>{customer.name}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium">Invoice
            <select name="invoiceId" required className="h-11 border border-slate-300 px-3">
              <option value="">Select finalized invoice</option>
              {(invoices.data || []).map((invoice) => (
                <option key={invoice.id} value={invoice.id}>
                  {invoice.invoice_number || invoice.internal_reference} - {invoice.customer_name_snapshot}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium">Credit amount
            <input name="amount" type="number" min="0.01" step="0.01" required className="h-11 border border-slate-300 px-3" />
          </label>
          <button type="submit" className="h-11 self-end bg-slate-900 px-5 text-sm font-semibold text-white md:mt-0">Apply credit</button>
        </form>
      </section>
    </div>
  );
}
