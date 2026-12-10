import ExcelJS from "exceljs";
import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import { NextResponse, type NextRequest } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { requireOwner } from "@/lib/auth/owner";
import { formatPkr, parseMoneyMinor } from "@/lib/calculations/money";

const pdfStyles = StyleSheet.create({
  page: { padding: 40, fontSize: 10, fontFamily: "Helvetica", color: "#111827" },
  title: { fontSize: 18, fontWeight: "bold", marginBottom: 4 },
  period: { color: "#475569", marginBottom: 18 },
  line: { flexDirection: "row", justifyContent: "space-between", borderBottomWidth: 1, borderColor: "#e2e8f0", paddingVertical: 8 },
  footer: { position: "absolute", left: 40, right: 40, bottom: 24, textAlign: "center", color: "#64748b", fontSize: 8 },
});

export async function GET(request: NextRequest) {
  const { supabase, user } = await requireOwner();
  const from = request.nextUrl.searchParams.get("from") || "";
  const to = request.nextUrl.searchParams.get("to") || "";
  const format = request.nextUrl.searchParams.get("format");
  if (format !== "xlsx" && format !== "pdf") {
    return NextResponse.json({ error: "Choose xlsx or pdf format" }, { status: 400 });
  }

  let invoicesQuery = supabase.from("invoices").select("invoice_number,internal_reference,invoice_date,customer_name_snapshot,grand_total,remaining_balance,lifecycle_status").eq("owner_id", user.id);
  let paymentsQuery = supabase.from("payments").select("receipt_number,payment_date,amount,payment_method,status").eq("owner_id", user.id);
  let expensesQuery = supabase.from("expenses").select("expense_date,description,amount,payment_method,status,category_id").eq("owner_id", user.id);
  if (from) {
    invoicesQuery = invoicesQuery.gte("invoice_date", from);
    paymentsQuery = paymentsQuery.gte("payment_date", from);
    expensesQuery = expensesQuery.gte("expense_date", from);
  }
  if (to) {
    invoicesQuery = invoicesQuery.lte("invoice_date", to);
    paymentsQuery = paymentsQuery.lte("payment_date", to);
    expensesQuery = expensesQuery.lte("expense_date", to);
  }
  const [invoices, payments, expenses, categories,quickBills] = await Promise.all([
    invoicesQuery.order("invoice_date", { ascending: true }),
    paymentsQuery.order("payment_date", { ascending: true }),
    expensesQuery.order("expense_date", { ascending: true }),
    supabase.from("expense_categories").select("id,name").eq("owner_id", user.id),
    supabase.rpc("simple_bill_summary",{p_from:from||null,p_to:to||null}).maybeSingle(),
  ]);
  if (invoices.error || payments.error || expenses.error || categories.error || quickBills.error || !quickBills.data) {
    return NextResponse.json({ error: "Unable to load all report data for export. Verify migrations 006 and 007." }, { status: 503 });
  }

  const quickSummary=quickBills.data as {bill_count:number|string;total_amount:string};
  const quickTotal=formatPkr(parseMoneyMinor(String(quickSummary.total_amount)));
  const validInvoices = (invoices.data || []).filter((item) => item.lifecycle_status === "Finalized");
  const activePayments = (payments.data || []).filter((item) => item.status === "Active");
  const activeExpenses = (expenses.data || []).filter((item) => item.status === "Active");
  const billed = validInvoices.reduce((sum, item) => sum + parseMoneyMinor(String(item.grand_total)), BigInt(0));
  const received = activePayments.reduce((sum, item) => sum + parseMoneyMinor(String(item.amount)), BigInt(0));
  const expenseTotal = activeExpenses.reduce((sum, item) => sum + parseMoneyMinor(String(item.amount)), BigInt(0));
  const categoryNames = new Map((categories.data || []).map((category) => [category.id, category.name]));
  const period = from || to ? `${from || "Beginning"} to ${to || "Today"}` : "All dates";

  if (format === "pdf") {
    const pdf = await renderToBuffer(
      <Document title="Garments business report">
        <Page size="A4" style={pdfStyles}>
          <Text style={pdfStyles.title}>Business Summary Report</Text>
          <Text style={pdfStyles.period}>{period}</Text>
          <View style={pdfStyles.line}><Text>Quick statements (document only)</Text><Text>{String(quickSummary.bill_count)} · {quickTotal}</Text></View>
          <View style={pdfStyles.line}><Text>Finalized invoices</Text><Text>{validInvoices.length} · {formatPkr(billed)}</Text></View>
          <View style={pdfStyles.line}><Text>Active payments received</Text><Text>{formatPkr(received)}</Text></View>
          <View style={pdfStyles.line}><Text>Active recorded expenses</Text><Text>{formatPkr(expenseTotal)}</Text></View>
          <View style={pdfStyles.line}><Text>Net recorded cash flow</Text><Text>{formatPkr(received - expenseTotal)}</Text></View>
          <Text style={{ marginTop: 18, fontSize: 13, fontWeight: "bold" }}>Expense categories</Text>
          {Array.from(new Set(activeExpenses.map((item) => item.category_id))).map((categoryId) => {
            const amount = activeExpenses.filter((item) => item.category_id === categoryId).reduce((sum, item) => sum + parseMoneyMinor(String(item.amount)), BigInt(0));
            return <View key={categoryId} style={pdfStyles.line}><Text>{categoryNames.get(categoryId) || "Uncategorized"}</Text><Text>{formatPkr(amount)}</Text></View>;
          })}
          <Text style={pdfStyles.footer}>Net recorded cash flow is payments minus active expenses; it is not profit. Developed by M&amp;D Technologies.</Text>
        </Page>
      </Document>,
    );
    return new NextResponse(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": 'attachment; filename="business-report.pdf"', "Cache-Control": "private, no-store" } });
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "M&D Technologies";
  const summary = workbook.addWorksheet("Summary");
  summary.addRows([
    ["Business Summary Report", period],
    ["Quick statements (document only)", String(quickSummary.bill_count), quickTotal],
    ["Finalized invoices", validInvoices.length, formatPkr(billed)],
    ["Active payments received", "", formatPkr(received)],
    ["Active recorded expenses", "", formatPkr(expenseTotal)],
    ["Net recorded cash flow (not profit)", "", formatPkr(received - expenseTotal)],
  ]);
  const invoiceSheet = workbook.addWorksheet("Invoices");
  invoiceSheet.addRow(["Invoice", "Date", "Customer", "Status", "Grand total", "Balance"]);
  for (const item of invoices.data || []) invoiceSheet.addRow([item.invoice_number || item.internal_reference, item.invoice_date, item.customer_name_snapshot, item.lifecycle_status, String(item.grand_total), String(item.remaining_balance)]);
  const paymentSheet = workbook.addWorksheet("Payments");
  paymentSheet.addRow(["Receipt", "Date", "Amount", "Method", "Status"]);
  for (const item of payments.data || []) paymentSheet.addRow([item.receipt_number, item.payment_date, String(item.amount), item.payment_method, item.status]);
  const expenseSheet = workbook.addWorksheet("Expenses");
  expenseSheet.addRow(["Date", "Category", "Description", "Amount", "Method", "Status"]);
  for (const item of expenses.data || []) expenseSheet.addRow([item.expense_date, categoryNames.get(item.category_id) || "", item.description, String(item.amount), item.payment_method, item.status]);
  for (const sheet of workbook.worksheets) {
    sheet.columns.forEach((column, index) => { column.width = Math.min(38, Math.max(14, ...sheet.getColumn(index + 1).values.map((value) => String(value ?? "").length + 2))); });
    sheet.views = [{ state: "frozen", ySplit: 1 }];
  }
  const bytes = await workbook.xlsx.writeBuffer();
  return new NextResponse(new Uint8Array(bytes), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": 'attachment; filename="business-report.xlsx"', "Cache-Control": "private, no-store" } });
}
