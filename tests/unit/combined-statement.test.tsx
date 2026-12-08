import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { renderToBuffer } from "@react-pdf/renderer";
import { describe, expect, it } from "vitest";
import { CombinedStatementPdf } from "@/lib/pdf/combined-statement";
import { formatPkr, parseMoneyMinor, sumAmounts } from "@/lib/calculations/money";
import { selectStatementInvoices, statementTotal } from "@/lib/billing/combined-statement";

describe("Rashid Press combined bill statement", () => {
  const savedBills = ["50000", "60000", "30056", "78000"].map((subtotal, index) => ({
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
          businessName: "Garments Billing & Stock Management",
          bills: [
            { invoiceNumber: "RSP-001", invoiceDate: "09 Dec 2026", subtotal: "50000" },
            { invoiceNumber: "RSP-002", invoiceDate: "09 Dec 2026", subtotal: "60000" },
            { invoiceNumber: "RSP-003", invoiceDate: "09 Dec 2026", subtotal: "30056" },
            { invoiceNumber: "RSP-004", invoiceDate: "09 Dec 2026", subtotal: "78000" },
          ],
        }}
      />,
    );

    const fixtureDirectory = join(process.cwd(), "artifacts", "pdf-fixtures");
    mkdirSync(fixtureDirectory, { recursive: true });
    const fixturePath = join(fixtureDirectory, "rashid-press-combined-statement.pdf");
    writeFileSync(fixturePath, pdf);

    expect(pdf.byteLength).toBeGreaterThan(1000);
    expect(pdf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
  });
});
