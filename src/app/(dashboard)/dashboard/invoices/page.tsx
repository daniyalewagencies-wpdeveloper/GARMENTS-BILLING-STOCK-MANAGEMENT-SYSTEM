import Link from "next/link";
import { connection } from "next/server";
import { requireOwner } from "@/lib/auth/owner";
import { cancelInvoice, duplicateInvoiceAsDraft, finalizeInvoice } from "@/app/actions/billing";
import { formatPkr, parseMoneyMinor } from "@/lib/calculations/money";
import { WhatsAppShareButton } from "@/components/billing/whatsapp-share-button";

type InvoiceRow = {
  id: string;
  internal_reference: string;
  invoice_number: string | null;
  invoice_date: string;
  brand_name_snapshot: string;
  grand_total: number | string;
  lifecycle_status: string;
  payment_status: string;
  customer_name_snapshot: string;
};

export default async function InvoicesPage() {
  await connection();
  const { supabase, user } = await requireOwner();
  const invoices = await supabase
    .from("invoices")
    .select("id,internal_reference,invoice_number,invoice_date,brand_name_snapshot,grand_total,lifecycle_status,payment_status,customer_name_snapshot")
    .eq("owner_id", user.id)
    .order("invoice_date", { ascending: false });

  return (
    <div>
      <div className="mb-6 flex flex-wrap justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-blue-700">Billing</p>
          <h1 className="mt-1 text-2xl font-semibold">Invoices</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/dashboard/simple-bills" className="grid h-10 place-items-center bg-blue-700 px-4 text-sm font-semibold text-white">Quick Bill / Multiple Jobs</Link>
          <Link href="/dashboard/invoices/create" className="grid h-10 place-items-center border border-blue-700 px-4 text-sm font-semibold text-blue-700">
            Create ledger invoice (optional)
          </Link>
          <Link href="/dashboard/invoices/consolidated" className="grid h-10 place-items-center border border-blue-700 px-4 text-sm font-semibold text-blue-700">
            Consolidated
          </Link>
          <Link href="/dashboard/invoices/combined" className="grid h-10 place-items-center border border-slate-400 px-4 text-sm font-semibold text-slate-700">
            Combined statement
          </Link>
        </div>
      </div>

      {invoices.error ? (
        <div className="mb-5 border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          Unable to load invoices. Apply the database migrations first.
        </div>
      ) : null}

      <section className="overflow-x-auto border border-slate-200 bg-white">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="p-3">Invoice</th>
              <th className="p-3">Date</th>
              <th className="p-3">Customer</th>
              <th className="p-3">Brand</th>
              <th className="p-3">Grand total</th>
              <th className="p-3">Lifecycle</th>
              <th className="p-3">Payment</th>
              <th className="p-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {((invoices.data || []) as InvoiceRow[]).map((invoice) => (
              <tr key={invoice.id} className="border-t border-slate-100">
                <td className="p-3 font-medium">{invoice.invoice_number || invoice.internal_reference}</td>
                <td className="p-3">{invoice.invoice_date}</td>
                <td className="p-3">{invoice.customer_name_snapshot}</td>
                <td className="p-3">{invoice.brand_name_snapshot}</td>
                <td className="p-3">{formatPkr(parseMoneyMinor(String(invoice.grand_total)))}</td>
                <td className="p-3">{invoice.lifecycle_status}</td>
                <td className="p-3">{invoice.payment_status}</td>
                <td className="p-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <Link href={`/dashboard/invoices/${invoice.id}`} className="text-blue-700">View</Link>
                    <Link href={`/dashboard/invoices/${invoice.id}/print?layout=80`} className="text-slate-900 font-medium">Print</Link>
                    {invoice.lifecycle_status === "Finalized" ? (
                      <>
                        <a href={`/api/invoices/${invoice.id}/pdf`} className="text-blue-700">PDF</a>
                        <WhatsAppShareButton
                          compact
                          pdfUrl={`/api/invoices/${invoice.id}/pdf`}
                          fallbackFilename={`${invoice.invoice_number || invoice.internal_reference}-${invoice.brand_name_snapshot}.pdf`}
                          shareTitle={`Rashid Press Invoice ${invoice.invoice_number || invoice.internal_reference}`}
                          shareText={`Rashid Press Invoice ${invoice.invoice_number || invoice.internal_reference} for ${invoice.customer_name_snapshot} (${formatPkr(parseMoneyMinor(String(invoice.grand_total)))})`}
                        />
                      </>
                    ) : null}
                    <form action={duplicateInvoiceAsDraft}>
                      <input type="hidden" name="invoiceId" value={invoice.id} />
                      <button type="submit" className="text-blue-700">Duplicate</button>
                    </form>
                    {invoice.lifecycle_status === "Draft" ? (
                      <form action={finalizeInvoice}>
                        <input type="hidden" name="invoiceId" value={invoice.id} />
                        <button type="submit" className="text-emerald-700">Finalize</button>
                      </form>
                    ) : null}
                    {invoice.lifecycle_status === "Finalized" ? (
                      <form action={cancelInvoice} className="flex flex-wrap gap-1">
                        <input type="hidden" name="invoiceId" value={invoice.id} />
                        <input name="reason" required placeholder="Cancel reason" className="h-8 w-28 border border-slate-300 px-2 text-xs" />
                        <button type="submit" className="text-red-700">Cancel</button>
                      </form>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
            {!(invoices.data || []).length ? (
              <tr>
                <td colSpan={8} className="p-8 text-center text-slate-500">No invoices found.</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>
    </div>
  );
}
