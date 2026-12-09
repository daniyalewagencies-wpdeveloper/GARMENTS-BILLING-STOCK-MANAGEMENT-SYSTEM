"use client";

import { formatPkr, parseMoneyMinor } from "@/lib/calculations/money";
import Link from "next/link";

export type CombinedStatementPrintInvoice = {
  id: string;
  invoice_number: string | null;
  internal_reference: string;
  invoice_date: string;
  customer_name_snapshot: string;
  brand_name_snapshot: string;
  subtotal: number | string;
};

export function CombinedStatementPrint({
  invoices,
  settings,
  layout,
}: {
  invoices: CombinedStatementPrintInvoice[];
  settings: { business_name: string | null; phone: string | null; address: string | null } | null;
  layout: "a4" | "58" | "80";
}) {
  const total = invoices.reduce(
    (sum, invoice) => sum + parseMoneyMinor(String(invoice.subtotal)),
    BigInt(0),
  );
  const thermal = layout !== "a4";

  return (
    <main className={thermal ? "thermal-print" : "a4-print"} data-layout={layout}>
      <div className="print-toolbar">
        <button type="button" onClick={() => window.print()}>Print / Save PDF</button>
        <Link className="print-toolbar-link" href="/dashboard/invoices">Back to invoices</Link>
      </div>
      <div className="print-document">
        <header className="print-header">
          <h1>{settings?.business_name || "Garments Billing & Stock Management"}</h1>
          {settings?.phone ? <p>{settings.phone}</p> : null}
          {settings?.address ? <p>{settings.address}</p> : null}
          <h2>COMBINED BILL STATEMENT</h2>
        </header>
        <table className="print-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Bill / Invoice</th>
              <th>Date</th>
              <th>Customer</th>
              <th>Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((invoice, index) => (
              <tr key={invoice.id}>
                <td>{index + 1}</td>
                <td>{invoice.invoice_number || invoice.internal_reference}</td>
                <td>{invoice.invoice_date}</td>
                <td>{invoice.customer_name_snapshot}</td>
                <td>{formatPkr(parseMoneyMinor(String(invoice.subtotal)))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <section className="print-summary">
          <p><span>Individual bills</span><strong>{invoices.length}</strong></p>
          <p><span>Combined grand total</span><strong>{formatPkr(total)}</strong></p>
        </section>
      </div>
      <footer className="print-brand">Developed by M&amp;D Technologies</footer>
    </main>
  );
}
