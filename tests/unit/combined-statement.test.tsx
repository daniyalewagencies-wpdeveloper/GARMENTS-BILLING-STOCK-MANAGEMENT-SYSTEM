import { renderToBuffer } from "@react-pdf/renderer";
import { writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CombinedStatementPdf } from "@/lib/pdf/combined-statement";
import { InvoicePdf } from "@/lib/pdf/invoice";
import { formatPkr } from "@/lib/calculations/money";
import { selectStatementInvoices, statementTotal } from "@/lib/billing/combined-statement";

describe("Rashid Press combined bill statement", () => {
  const savedBills = ["67172", "55256", "63096", "32532"].map((subtotal, index) => ({
    id: `bill-${index + 1}`,
    customer_id: "rashid-press",
    lifecycle_status: "Finalized",
    subtotal,
  }));

  it("totals four individual bills to PKR 218,056 exactly", () => {
    const selected = selectStatementInvoices(savedBills.map((bill) => bill.id), savedBills);
    const total = statementTotal(selected);
    expect(total).toBe(BigInt(21_805_600));
    expect(formatPkr(total)).toBe("Rs. 218,056.00");
  });

  it("rejects duplicate, unavailable, draft, and mixed-customer bills", () => {
    expect(() => selectStatementInvoices(["bill-1", "bill-1"], savedBills)).toThrow(/more than once/);
    expect(() => selectStatementInvoices(["missing"], savedBills)).toThrow(/unavailable/);
    expect(() => selectStatementInvoices(["draft"], [
      { ...savedBills[0], id: "draft", lifecycle_status: "Draft" },
    ])).toThrow(/finalized/);
    expect(() => selectStatementInvoices(["bill-1", "other"], [
      savedBills[0], { ...savedBills[1], id: "other", customer_id: "another-customer" },
    ])).toThrow(/one customer/);
  });

  it("generates a local Rashid Press PDF fixture without posting data", async () => {
    const pdf = await renderToBuffer(
      <CombinedStatementPdf
        data={{
          statementNumber: "COMBINED-FIXTURE-001",
          statementDate: "09 Dec 2026",
          customerName: "Rashid Press",
          customerCompany: "Rashid Press",
          brandName: "Combined Statement Fixture",
          businessName: "Rashid Press",
          bills: [
            { invoiceNumber: "RSP-001", invoiceDate: "09 Dec 2026", title: "BOYS SHORTS — JOB 1", subtotal: "67172", items: [
              { description: "Packing", quantity: "3,331", rate: "20", amount: "66620" },
              { description: "Checking", quantity: "92", rate: "6", amount: "552" },
            ] },
            { invoiceNumber: "RSP-002", invoiceDate: "09 Dec 2026", title: "SHORTS — JOB 2", subtotal: "55256", items: [
              { description: "Checking", quantity: "6,907", rate: "8", amount: "55256" },
            ] },
            { invoiceNumber: "RSP-003", invoiceDate: "09 Dec 2026", title: "PANT — JOB 3", subtotal: "63096", items: [
              { description: "Checking", quantity: "4,562", rate: "8", amount: "36496" },
              { description: "Style", quantity: "2,660", rate: "10", amount: "26600" },
            ] },
            { invoiceNumber: "RSP-004", invoiceDate: "09 Dec 2026", title: "PANT — JOB 4", subtotal: "32532", items: [
              { description: "Checking", quantity: "2,704", rate: "8", amount: "21632" },
              { description: "Style", quantity: "1,090", rate: "10", amount: "10900" },
            ] },
          ],
        }}
      />,
    );

    expect(pdf.byteLength).toBeGreaterThan(1000);
    expect(pdf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(pdf.toString("binary")).toMatch(/\/Subtype\s*\/Image/);
    await writeFile(join(tmpdir(), "rashid-press-four-bills-test.pdf"), pdf);
  }, 15_000);

  it("embeds the original artwork in a regular invoice PDF", async () => {
    const pdf = await renderToBuffer(<InvoicePdf data={{
      invoiceNumber: "RSP-LOGO-FIXTURE",
      amountInWords: "One thousand rupees only",
      invoiceDate: "2026-12-10",
      customerName: "Logo Test Customer",
      brandName: "Test Brand",
      subtotal: "100000",
      grandTotal: "100000",
      received: "0",
      balance: "100000",
      items: [{ name: "Pressing", quantity: "1", unit: "job", rate: "1000", amount: "1000" }],
      businessName: "Rashid Press",
    }} />);
    expect(pdf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(pdf.toString("binary")).toMatch(/\/Subtype\s*\/Image/);
    await writeFile(join(tmpdir(), "rashid-press-invoice-test.pdf"), pdf);
  }, 15_000);
});
