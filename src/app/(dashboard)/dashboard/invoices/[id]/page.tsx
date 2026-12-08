import { connection } from "next/server";
import { requireOwner } from "@/lib/auth/owner";
import { formatPkr, formatPkrRate, parseMoneyMinor } from "@/lib/calculations/money";

type InvoiceItem = {
  id: string;
  position: number;
  service_name_snapshot: string;
  quantity: number | string;
  billing_unit_snapshot: string;
  rate: number | string;
  amount: number | string;
};

type InvoiceDetails = {
  invoice_number: string | null;
  internal_reference: string;
  invoice_date: string;
  customer_name_snapshot: string;
  customer_company_snapshot: string | null;
  brand_name_snapshot: string;
  grand_total: number | string;
  remaining_balance: number | string;
  amount_received: number | string;
  lifecycle_status: string;
  payment_status: string;
  notes: string | null;
  invoice_items: InvoiceItem[];
};

export default async function InvoiceDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const { supabase, user } = await requireOwner();
  const invoice = await supabase
    .from("invoices")
    .select("*,invoice_items(*)")
    .eq("id", id)
    .eq("owner_id", user.id)
    .single();

  if (invoice.error || !invoice.data) {
    return <div className="border border-red-200 bg-red-50 p-4 text-sm text-red-800">Invoice not found or unavailable.</div>;
  }

  const details = invoice.data as InvoiceDetails;
  const items = [...details.invoice_items].sort((a, b) => a.position - b.position);

  return (
    <div>
      <div className="mb-6 flex justify-between">
        <div>
          <p className="text-sm font-medium text-blue-700">Invoice details</p>
          <h1 className="mt-1 text-2xl font-semibold">{details.invoice_number || details.internal_reference}</h1>
        </div>
        {details.lifecycle_status === "Finalized" ? (
          <a href={`/api/invoices/${id}/pdf`} className="grid h-10 place-items-center bg-blue-700 px-4 text-sm font-semibold text-white">
            Download PDF
          </a>
        ) : null}
      </div>

      <section className="border border-slate-200 bg-white p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs text-slate-500">Customer</p>
            <p className="font-medium">{details.customer_name_snapshot}</p>
            {details.customer_company_snapshot ? (
              <p className="text-sm text-slate-500">{details.customer_company_snapshot}</p>
            ) : null}
          </div>
          <div>
            <p className="text-xs text-slate-500">Invoice date</p>
            <p className="font-medium">{details.invoice_date}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Brand</p>
            <p className="font-medium">{details.brand_name_snapshot}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Status</p>
            <p className="font-medium">{details.lifecycle_status} / {details.payment_status}</p>
          </div>
        </div>

        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="p-3">Service</th>
                <th className="p-3">Quantity</th>
                <th className="p-3">Unit</th>
                <th className="p-3">Rate</th>
                <th className="p-3">Amount</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id} className="border-t border-slate-100">
                  <td className="p-3">{item.service_name_snapshot}</td>
                  <td className="p-3">{item.quantity}</td>
                  <td className="p-3">{item.billing_unit_snapshot}</td>
                  <td className="p-3">{formatPkrRate(String(item.rate))}</td>
                  <td className="p-3">{formatPkr(parseMoneyMinor(String(item.amount)))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="ml-auto mt-6 max-w-xs space-y-2 text-sm">
          <div className="flex justify-between">
            <span>Grand total</span>
            <strong>{formatPkr(parseMoneyMinor(String(details.grand_total)))}</strong>
          </div>
          <div className="flex justify-between">
            <span>Amount received</span>
            <strong>{formatPkr(parseMoneyMinor(String(details.amount_received)))}</strong>
          </div>
          <div className="flex justify-between">
            <span>Remaining balance</span>
            <strong>{formatPkr(parseMoneyMinor(String(details.remaining_balance)))}</strong>
          </div>
        </div>
      </section>
    </div>
  );
}
