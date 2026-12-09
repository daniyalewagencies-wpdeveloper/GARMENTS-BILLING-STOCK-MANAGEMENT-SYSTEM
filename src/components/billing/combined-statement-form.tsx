"use client";

import { useMemo, useState } from "react";
import { formatPkr, parseMoneyMinor } from "@/lib/calculations/money";
import { statementTotal } from "@/lib/billing/combined-statement";

type Invoice = {
  id: string;
  invoice_number: string | null;
  internal_reference: string;
  invoice_date: string;
  customer_id: string;
  customer_name_snapshot: string;
  subtotal: number | string;
  lifecycle_status: string;
};

export function CombinedStatementForm({ invoices }: { invoices: Invoice[] }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [layout, setLayout] = useState<"a4" | "58" | "80">("a4");
  const selectedInvoices = useMemo(
    () => invoices.filter((invoice) => selected.includes(invoice.id)),
    [invoices, selected],
  );
  const selectedCustomerIds = new Set(selectedInvoices.map((invoice) => invoice.customer_id));
  const selectionHasMultipleCustomers = selectedCustomerIds.size > 1;

  return (
    <div className="space-y-5">
      <section className="overflow-x-auto border border-slate-200">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="p-3">Select</th>
              <th className="p-3">Bill</th>
              <th className="p-3">Date</th>
              <th className="p-3">Customer</th>
              <th className="p-3">Status</th>
              <th className="p-3">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((invoice) => (
              <tr key={invoice.id} className="border-t border-slate-100">
                <td className="p-3">
                  <input
                    type="checkbox"
                    checked={selected.includes(invoice.id)}
                    onChange={(event) =>
                      setSelected((current) =>
                        event.target.checked
                          ? [...current, invoice.id]
                          : current.filter((id) => id !== invoice.id),
                      )
                    }
                  />
                </td>
                <td className="p-3 font-medium">{invoice.invoice_number || invoice.internal_reference}</td>
                <td className="p-3">{invoice.invoice_date}</td>
                <td className="p-3">{invoice.customer_name_snapshot}</td>
                <td className="p-3">{invoice.lifecycle_status}</td>
                <td className="p-3">{formatPkr(parseMoneyMinor(String(invoice.subtotal)))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-sm text-slate-600">{selected.length} bills selected{selectionHasMultipleCustomers ? " · Select bills for one customer" : ""}</p>
        <p className="text-lg font-semibold">Combined grand total: {formatPkr(statementTotal(selectedInvoices))}</p>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-2 text-sm font-medium">
          Print format
          <select
            value={layout}
            onChange={(event) => setLayout(event.target.value as "a4" | "58" | "80")}
            className="h-11 border border-slate-300 px-3"
          >
            <option value="a4">A4</option>
            <option value="58">58 mm</option>
            <option value="80">80 mm</option>
          </select>
        </label>
        <button
          type="button"
          disabled={!selected.length || selectionHasMultipleCustomers}
          onClick={() => {
            const ids = encodeURIComponent(selected.join(","));
            window.open(
              `/dashboard/invoices/combined/print?invoiceIds=${ids}&layout=${layout}`,
              "_blank",
              "noopener,noreferrer",
            );
          }}
          className="h-11 border border-blue-700 px-5 text-sm font-semibold text-blue-700 disabled:opacity-50"
        >
          Print Preview
        </button>
        <button
          type="button"
          disabled={!selected.length || selectionHasMultipleCustomers}
          onClick={() => {
            const ids = encodeURIComponent(selected.join(","));
            window.open(
              `/api/invoices/combined/pdf?invoiceIds=${ids}`,
              "_blank",
              "noopener,noreferrer",
            );
          }}
          className="h-11 border border-slate-400 px-5 text-sm font-semibold text-slate-700 disabled:opacity-50"
        >
          Download Combined PDF
        </button>
      </div>
    </div>
  );
}
