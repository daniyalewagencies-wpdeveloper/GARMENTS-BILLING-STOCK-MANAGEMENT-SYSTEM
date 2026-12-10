import { requireOwner } from "@/lib/auth/owner";
import { CombinedStatementPrint } from "@/components/billing/combined-statement-print";
import { selectStatementInvoices } from "@/lib/billing/combined-statement";

type InvoiceRow = {
  id: string;
  invoice_number: string | null;
  internal_reference: string;
  invoice_date: string;
  customer_name_snapshot: string;
  brand_name_snapshot: string;
  style_number: string | null;
  subtotal: number | string;
  customer_id: string;
  lifecycle_status: string;
  items: Array<{ service_name_snapshot: string; quantity: number | string; rate: number | string; amount: number | string }>;
};

export default async function CombinedStatementPrintPage({
  searchParams,
}: {
  searchParams: Promise<{ invoiceIds?: string; layout?: string }>;
}) {
  const { invoiceIds = "", layout = "a4" } = await searchParams;
  const ids = invoiceIds.split(",").filter(Boolean);
  const { supabase, user } = await requireOwner();
  if (!ids.length) return <div className="p-6 text-sm text-red-700">No bills selected.</div>;

  const invoiceResult = await supabase
    .from("invoices")
    .select("id,invoice_number,internal_reference,invoice_date,customer_id,customer_name_snapshot,brand_name_snapshot,style_number,subtotal,lifecycle_status")
    .eq("owner_id", user.id)
    .in("id", ids)
    .eq("lifecycle_status", "Finalized");

  if (invoiceResult.error || !invoiceResult.data) {
    return <div className="p-6 text-sm text-red-700">Unable to load selected bills.</div>;
  }
  let invoices: InvoiceRow[];
  try {
    invoices = selectStatementInvoices(ids, invoiceResult.data as InvoiceRow[]);
  } catch (error) {
    return <div className="p-6 text-sm text-red-700">{error instanceof Error ? error.message : "Invalid statement selection."}</div>;
  }
  const itemResult = await supabase
    .from("invoice_items")
    .select("invoice_id,service_name_snapshot,quantity,rate,amount,position")
    .eq("owner_id", user.id)
    .in("invoice_id", ids)
    .order("position", { ascending: true });
  if (itemResult.error) return <div className="p-6 text-sm text-red-700">Unable to load saved bill details.</div>;
  invoices = invoices.map((invoice) => ({
    ...invoice,
    items: (itemResult.data || []).filter((item) => item.invoice_id === invoice.id),
  }));
  if (invoices.some((invoice) => !invoice.items.length)) {
    return <div className="p-6 text-sm text-red-700">A selected bill has no saved line items.</div>;
  }
  const safeLayout = layout === "58" ? "58" : layout === "80" ? "80" : "a4";
  return (
    <CombinedStatementPrint
      invoices={invoices}
      layout={safeLayout}
    />
  );
}
