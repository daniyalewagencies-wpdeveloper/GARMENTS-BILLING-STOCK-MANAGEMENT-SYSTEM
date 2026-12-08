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
  subtotal: number | string;
  customer_id: string;
  lifecycle_status: string;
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

  const [invoiceResult, settings] = await Promise.all([
    supabase
      .from("invoices")
      .select("id,invoice_number,internal_reference,invoice_date,customer_id,customer_name_snapshot,brand_name_snapshot,subtotal,lifecycle_status")
      .eq("owner_id", user.id)
      .in("id", ids)
      .eq("lifecycle_status", "Finalized"),
    supabase
      .from("business_settings")
      .select("business_name,phone,address")
      .eq("owner_id", user.id)
      .maybeSingle(),
  ]);

  if (invoiceResult.error || !invoiceResult.data) {
    return <div className="p-6 text-sm text-red-700">Unable to load selected bills.</div>;
  }
  let invoices: InvoiceRow[];
  try {
    invoices = selectStatementInvoices(ids, invoiceResult.data as InvoiceRow[]);
  } catch (error) {
    return <div className="p-6 text-sm text-red-700">{error instanceof Error ? error.message : "Invalid statement selection."}</div>;
  }
  const safeLayout = layout === "58" ? "58" : layout === "80" ? "80" : "a4";
  return (
    <CombinedStatementPrint
      invoices={invoices}
      settings={settings.data}
      layout={safeLayout}
    />
  );
}
