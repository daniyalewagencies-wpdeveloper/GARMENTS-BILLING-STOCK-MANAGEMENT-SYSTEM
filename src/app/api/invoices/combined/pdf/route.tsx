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

  const [invoiceResult, settings] = await Promise.all([
    supabase
      .from("invoices")
      .select("id,invoice_number,internal_reference,invoice_date,customer_id,customer_name_snapshot,customer_company_snapshot,brand_name_snapshot,subtotal,lifecycle_status")
      .eq("owner_id", user.id)
      .eq("lifecycle_status", "Finalized")
      .in("id", ids),
    supabase
      .from("business_settings")
      .select("business_name,phone,address")
      .eq("owner_id", user.id)
      .maybeSingle(),
  ]);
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
    })),
    businessName: settings.data?.business_name || "Garments Billing & Stock Management",
    businessPhone: settings.data?.phone || undefined,
    businessAddress: settings.data?.address || undefined,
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
