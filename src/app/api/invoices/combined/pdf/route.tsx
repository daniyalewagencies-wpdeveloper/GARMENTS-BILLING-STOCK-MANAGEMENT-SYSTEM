import { NextResponse, type NextRequest } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { requireOwner } from "@/lib/auth/owner";
import { CombinedStatementPdf } from "@/lib/pdf/combined-statement";
import { parseMoneyMinor } from "@/lib/calculations/money";
import { selectStatementInvoices } from "@/lib/billing/combined-statement";

export async function GET(request: NextRequest) {
  const { supabase, user } = await requireOwner();
  const ids = (request.nextUrl.searchParams.get("invoiceIds") || "")
    .split(",")
    .filter(Boolean);
  if (!ids.length) return NextResponse.json({ error: "No bills selected" }, { status: 400 });
  if (new Set(ids).size !== ids.length) {
    return NextResponse.json({ error: "A bill cannot appear more than once in a statement" }, { status: 400 });
  }

  const invoiceResult = await supabase
    .from("invoices")
    .select("id,invoice_number,internal_reference,invoice_date,customer_id,customer_name_snapshot,customer_company_snapshot,brand_name_snapshot,style_number,subtotal,lifecycle_status")
    .eq("owner_id", user.id)
    .eq("lifecycle_status", "Finalized")
    .in("id", ids);
  if (invoiceResult.error || !invoiceResult.data?.length) {
    return NextResponse.json({ error: "Selected bills not found" }, { status: 404 });
  }

  let invoices;
  try {
    invoices = selectStatementInvoices(ids, invoiceResult.data);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Invalid statement selection" },
      { status: 400 },
    );
  }
  const itemResult = await supabase
    .from("invoice_items")
    .select("invoice_id,service_name_snapshot,quantity,rate,amount,position")
    .eq("owner_id", user.id)
    .in("invoice_id", ids)
    .order("position", { ascending: true });
  if (itemResult.error) {
    return NextResponse.json({ error: "Unable to load saved bill details" }, { status: 500 });
  }
  const itemsByInvoice = new Map<string, typeof itemResult.data>();
  for (const item of itemResult.data || []) {
    const group = itemsByInvoice.get(item.invoice_id) || [];
    group.push(item);
    itemsByInvoice.set(item.invoice_id, group);
  }
  if (invoices.some((invoice) => !itemsByInvoice.get(invoice.id)?.length)) {
    return NextResponse.json({ error: "A selected bill has no saved line items" }, { status: 422 });
  }
  const first = invoices[0];
  const total = invoices.reduce(
    (sum, invoice) => sum + parseMoneyMinor(String(invoice.subtotal)),
    BigInt(0),
  );
  const data = {
    statementNumber: `COMB-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}`,
    statementDate: new Date().toISOString().slice(0, 10),
    customerName: first.customer_name_snapshot,
    customerCompany: first.customer_company_snapshot || undefined,
    brandName: first.brand_name_snapshot,
    bills: invoices.map((invoice) => ({
      invoiceNumber: invoice.invoice_number || invoice.internal_reference,
      invoiceDate: invoice.invoice_date,
      subtotal: String(invoice.subtotal),
      title: `${invoice.brand_name_snapshot}${invoice.style_number ? ` ${invoice.style_number}` : ""} — ${invoice.customer_name_snapshot}`,
      items: (itemsByInvoice.get(invoice.id) || []).map((item) => ({
        description: item.service_name_snapshot,
        quantity: String(item.quantity),
        rate: String(item.rate),
        amount: String(item.amount),
      })),
    })),
    businessName: "Rashid Press",
  };

  const buffer = await renderToBuffer(<CombinedStatementPdf data={data} />);
  const filename = `Combined-Statement-${total}.pdf`;
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
