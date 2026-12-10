import Link from "next/link";
import { requireOwner } from "@/lib/auth/owner";
import { SimpleBillForm } from "@/components/billing/simple-bill-form";
import { WhatsAppShareButton } from "@/components/billing/whatsapp-share-button";
import { formatPkr, parseMoneyMinor } from "@/lib/calculations/money";
import { statementNumber, type SimpleJob } from "@/lib/billing/simple-bill";

export default async function SimpleBillsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; q?: string }>;
}) {
  const { supabase, user } = await requireOwner();
  const { from = "", to = "", q = "" } = await searchParams;
  let billQuery = supabase
    .from("simple_bills")
    .select("id,bill_date,business_name,total:total::text,jobs,status")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);
  if (/^\d{4}-\d{2}-\d{2}$/.test(from)) billQuery = billQuery.gte("bill_date", from);
  if (/^\d{4}-\d{2}-\d{2}$/.test(to)) billQuery = billQuery.lte("bill_date", to);
  const [services, customers, rates, bills] = await Promise.all([
    supabase
      .from("services")
      .select("id,name,default_rate:default_rate::text")
      .eq("owner_id", user.id)
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("customers")
      .select("id,name")
      .eq("owner_id", user.id)
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("customer_service_rates")
      .select("customer_id,service_id,rate:rate::text")
      .eq("owner_id", user.id)
      .eq("is_active", true),
    billQuery,
  ]);
  const history = (bills.data || []).filter(
    (b) => !q.trim() || `${b.id} ${JSON.stringify(b.jobs)}`.toLowerCase().includes(q.trim().toLowerCase()),
  );

  return (
    <div className="space-y-5">
      <header>
        <p className="text-sm text-blue-700">Billing</p>
        <h1 className="text-2xl font-semibold">Quick Bill / Combined Statement</h1>
        <p className="mt-1 text-sm text-slate-600">
          Select services, enter pieces and rates, add jobs, then save or print. No payment transaction required.
        </p>
      </header>
      {bills.error && (
        <p role="alert" className="border border-amber-300 bg-amber-50 p-3 text-sm">
          Saved bills unavailable: {bills.error.message}. Apply reviewed migration 009.
        </p>
      )}
      {(services.error || customers.error || rates.error) && (
        <p role="alert" className="bg-amber-50 p-3 text-sm">
          Saved rates could not be loaded. Enter rates manually.
        </p>
      )}
      <SimpleBillForm
        date={new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Karachi",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(new Date())}
        services={services.data || []}
        customers={customers.data || []}
        rates={rates.data || []}
      />
      <section className="rounded border border-slate-200 bg-white p-4">
        <h2 className="font-semibold">Recent saved statements</h2>
        <p className="text-xs text-slate-500">
          Latest 100 calculation-only bills (date filters applied first). For receivables and manual payments use the existing Invoices module.
        </p>
        <form className="mt-3 flex flex-wrap gap-2">
          <input
            aria-label="From date"
            name="from"
            type="date"
            defaultValue={from}
            className="h-10 min-w-0 w-full border px-2 py-2 text-sm sm:w-auto"
          />
          <input
            aria-label="To date"
            name="to"
            type="date"
            defaultValue={to}
            className="h-10 min-w-0 w-full border px-2 py-2 text-sm sm:w-auto"
          />
          <input
            aria-label="Search recent statements"
            name="q"
            placeholder="Job or customer"
            defaultValue={q}
            className="h-10 min-w-0 w-full border px-2 py-2 text-sm sm:w-56"
          />
          <button className="h-10 w-full border bg-slate-50 px-4 text-sm font-medium sm:w-auto">
            Filter
          </button>
        </form>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr>
                <th className="p-2">Reference</th>
                <th className="p-2">Date</th>
                <th className="p-2">Jobs / customer</th>
                <th className="p-2">Total</th>
                <th className="p-2">Status</th>
                <th className="p-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {history.map((b) => {
                const totalLabel = formatPkr(parseMoneyMinor(String(b.total)));
                return (
                  <tr key={b.id} className="border-t">
                    <td className="p-2 font-mono text-xs">{statementNumber(b.id).slice(0, 16)}…</td>
                    <td className="p-2">{b.bill_date}</td>
                    <td className="max-w-72 p-2 text-xs">
                      {(b.jobs as SimpleJob[])
                        .map((j) => j.title + (j.customerName ? ` (${j.customerName})` : ""))
                        .join("; ")}
                    </td>
                    <td className="p-2">{totalLabel}</td>
                    <td className="p-2">{b.status}</td>
                    <td className="p-2">
                      <div className="flex flex-wrap items-center gap-3">
                        <Link className="text-blue-700" href={`/dashboard/simple-bills/${b.id}`}>
                          View / print
                        </Link>
                        {b.status !== "Voided" && (
                          <WhatsAppShareButton
                            compact
                            pdfUrl={`/api/simple-bills/${b.id}/pdf`}
                            fallbackFilename={`Rashid-Press-${b.id}.pdf`}
                            shareTitle={`${b.business_name || "Rashid Press"} Bill (${b.bill_date})`}
                            shareText={`${b.business_name || "Rashid Press"} statement dated ${b.bill_date} — Grand Total: ${totalLabel}`}
                          />
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!bills.error && !history.length && (
          <p className="py-3 text-sm text-slate-500">No matching quick bills.</p>
        )}
      </section>
    </div>
  );
}
