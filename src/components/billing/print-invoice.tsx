"use client";

import { useEffect } from "react";
import Image from "next/image";
import { formatPkr, formatPkrRate, parseMoneyMinor } from "@/lib/calculations/money";
import { BluetoothPrinterPanel } from "@/components/printer/bluetooth-printer-panel";
import { WhatsAppShareButton } from "@/components/billing/whatsapp-share-button";
import { buildInvoiceEscPosPayload } from "@/lib/printer/escpos";

type PrintInvoiceProps = {
  invoice: {
    id: string;
    invoice_number: string | null;
    internal_reference: string;
    invoice_date: string;
    customer_name_snapshot: string;
    customer_company_snapshot: string | null;
    brand_name_snapshot: string;
    subtotal: number | string;
    grand_total: number | string;
    amount_received: number | string;
    remaining_balance: number | string;
    notes: string | null;
    lifecycle_status: string;
    invoice_items: Array<{
      id: string;
      position: number;
      service_name_snapshot: string;
      quantity: number | string;
      billing_unit_snapshot: string;
      rate: number | string;
      amount: number | string;
    }>;
  };
  settings: {
    business_name: string | null;
    phone: string | null;
    email: string | null;
    address: string | null;
    terms_and_conditions: string | null;
  } | null;
  layout: "a4" | "58" | "80";
  autoPrint: boolean;
};

const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function isPrintLayout(value: string): value is "a4" | "58" | "80" {
  return value === "a4" || value === "58" || value === "80";
}

function formatBusinessDate(value: string) {
  const [year, month, day] = value.split("-");
  const monthIndex = Number(month) - 1;
  if (!year || !day || monthIndex < 0 || monthIndex > 11) return value;
  return `${day} ${monthNames[monthIndex]} ${year}`;
}

function formatMoney(value: number | string) {
  return formatPkr(parseMoneyMinor(String(value)));
}

export function PrintInvoice({ invoice, settings, layout, autoPrint }: PrintInvoiceProps) {
  useEffect(() => {
    if (!autoPrint) return;
    const timer = window.setTimeout(() => window.print(), 500);
    return () => window.clearTimeout(timer);
  }, [autoPrint]);

  const thermal = layout !== "a4";

  function changeLayout(nextLayout: "a4" | "58" | "80") {
    const url = new URL(window.location.href);
    url.searchParams.set("layout", nextLayout);
    url.searchParams.set("autoPrint", "0");
    window.location.assign(url);
  }

  return (
    <main
      className={thermal ? "thermal-print" : "a4-print"}
      data-layout={layout}
      style={thermal ? { width: `min(100%, ${layout}mm)` } : undefined}
    >
      <div className="print-toolbar">
        <label className="flex items-center gap-2 text-sm">
          Paper size
          <select
            aria-label="Paper size"
            className="h-10 border border-slate-300 bg-white px-2"
            value={layout}
            onChange={(event) => {
              if (isPrintLayout(event.target.value)) changeLayout(event.target.value);
            }}
          >
            <option value="a4">A4</option>
            <option value="58">58 mm receipt</option>
            <option value="80">80 mm receipt</option>
          </select>
        </label>
        <button type="button" onClick={() => window.print()}>
          Print / Save as PDF
        </button>
        {invoice.lifecycle_status === "Finalized" ? (
          <>
            <a href={`/api/invoices/${invoice.id}/pdf`} className="print-toolbar-link">
              Download PDF
            </a>
            <WhatsAppShareButton
              pdfUrl={`/api/invoices/${invoice.id}/pdf`}
              fallbackFilename={`${invoice.invoice_number || invoice.internal_reference}-${invoice.brand_name_snapshot}.pdf`}
              shareTitle={`Rashid Press Invoice ${invoice.invoice_number || invoice.internal_reference}`}
              shareText={`Rashid Press Invoice ${invoice.invoice_number || invoice.internal_reference} for ${invoice.customer_name_snapshot} (${formatMoney(invoice.grand_total)})`}
            />
          </>
        ) : null}
        <a href={`/dashboard/invoices/${invoice.id}`} className="print-toolbar-link">
          Back to invoice
        </a>
        <BluetoothPrinterPanel
          mode="toolbar"
          documentKey={`invoice:${invoice.id}`}
          paperLayout={layout}
          onBuildEscPos={(logoRaster, paperWidth) =>
            buildInvoiceEscPosPayload(invoice, settings, { logoRaster, paperWidth })
          }
        />
      </div>

      <div className="print-document">
        <header className="print-header">
          <Image
            src="/branding/rashid-press-logo.png"
            alt="Rashid Press"
            width={1535}
            height={1024}
            unoptimized
            className="print-logo"
          />
          <h1>{settings?.business_name || "Garments Billing & Stock Management"}</h1>
          {settings?.phone ? <p>{settings.phone}</p> : null}
          {settings?.email ? <p>{settings.email}</p> : null}
          {settings?.address ? <p>{settings.address}</p> : null}
          <h2>{invoice.lifecycle_status === "Draft" ? "DRAFT INVOICE" : "INVOICE"}</h2>
        </header>
        <section className="print-meta">
          <p>
            <strong>Invoice:</strong> {invoice.invoice_number || invoice.internal_reference}
          </p>
          <p>
            <strong>Date:</strong> {formatBusinessDate(invoice.invoice_date)}
          </p>
          <p>
            <strong>Customer:</strong> {invoice.customer_name_snapshot}
          </p>
          {invoice.customer_company_snapshot ? <p>{invoice.customer_company_snapshot}</p> : null}
          <p>
            <strong>Brand:</strong> {invoice.brand_name_snapshot}
          </p>
        </section>
        <table className="print-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Description</th>
              <th>Qty</th>
              <th>Unit</th>
              <th>Rate</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>
            {[...invoice.invoice_items]
              .sort((a, b) => a.position - b.position)
              .map((item, index) => (
                <tr key={item.id}>
                  <td>{index + 1}</td>
                  <td>{item.service_name_snapshot}</td>
                  <td>{item.quantity}</td>
                  <td>{item.billing_unit_snapshot}</td>
                  <td>{formatPkrRate(String(item.rate))}</td>
                  <td>{formatMoney(item.amount)}</td>
                </tr>
              ))}
          </tbody>
        </table>
        <section className="print-summary">
          <p>
            <span>Subtotal</span>
            <strong>{formatMoney(invoice.subtotal)}</strong>
          </p>
          <p>
            <span>Grand Total</span>
            <strong>{formatMoney(invoice.grand_total)}</strong>
          </p>
          <p>
            <span>Amount Received</span>
            <strong>{formatMoney(invoice.amount_received)}</strong>
          </p>
          <p>
            <span>Remaining Balance</span>
            <strong>{formatMoney(invoice.remaining_balance)}</strong>
          </p>
        </section>
        {invoice.notes ? (
          <p className="print-footer">
            <strong>Notes:</strong> {invoice.notes}
          </p>
        ) : null}
        {settings?.terms_and_conditions ? (
          <p className="print-footer">
            <strong>Terms:</strong> {settings.terms_and_conditions}
          </p>
        ) : null}
        <footer className="print-brand">Developed by M&amp;D Technologies</footer>
      </div>
    </main>
  );
}
