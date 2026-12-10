"use client";

import { formatPkr, parseMoneyMinor } from "@/lib/calculations/money";
import Link from "next/link";
import Image from "next/image";

export type CombinedStatementPrintInvoice = {
  id: string;
  invoice_number: string | null;
  internal_reference: string;
  invoice_date: string;
  customer_name_snapshot: string;
  brand_name_snapshot: string;
  style_number: string | null;
  subtotal: number | string;
  items: Array<{ service_name_snapshot: string; quantity: number | string; rate: number | string; amount: number | string }>;
};

export function CombinedStatementPrint({
  invoices,
}: {
  invoices: CombinedStatementPrintInvoice[];
}) {
  const total = invoices.reduce((sum, invoice) => sum + parseMoneyMinor(String(invoice.subtotal)), BigInt(0));
  return (
    <main className="a4-print">
      <div className="print-toolbar">
        <button type="button" onClick={() => window.print()}>Print / Save PDF</button>
        <Link className="print-toolbar-link" href="/dashboard/invoices">Back to invoices</Link>
      </div>
      <div className="print-document combined-statement-document">
        <header className="combined-statement-header">
          <Image src="/branding/rashid-press-logo.png" alt="Rashid Press" width={1535} height={1024} unoptimized className="print-logo" />
          <h1>RASHID PRESS</h1>
          <p>CONSOLIDATED BILL STATEMENT</p>
        </header>
        {invoices.map((invoice, index) => (
          <section className="combined-job" key={invoice.id}>
            <h2>{index + 1}. {invoice.brand_name_snapshot}{invoice.style_number ? ` ${invoice.style_number}` : ""} — {invoice.customer_name_snapshot}</h2>
            <table className="print-table">
              <thead><tr><th>Description</th><th>Calculation</th><th>Amount</th></tr></thead>
              <tbody>
                {invoice.items.map((item, itemIndex) => (
                  <tr key={`${invoice.id}-${itemIndex}`}>
                    <td>{item.service_name_snapshot}</td>
                    <td className="combined-calculation">{String(item.quantity)} × {String(item.rate)}</td>
                    <td>{formatPkr(parseMoneyMinor(String(item.amount)))}</td>
                  </tr>
                ))}
                <tr className="combined-bill-total"><td>Bill Total</td><td></td><td>{formatPkr(parseMoneyMinor(String(invoice.subtotal)))}</td></tr>
              </tbody>
            </table>
          </section>
        ))}
        <section className="combined-grand-total"><span>GRAND TOTAL</span><strong>{formatPkr(total)}</strong></section>
        <p className="combined-statement-note">Prepared from saved bills. Amounts are shown as written/calculated.</p>
      </div>
      <footer className="print-brand">Developed by M&amp;D Technologies</footer>
    </main>
  );
}
