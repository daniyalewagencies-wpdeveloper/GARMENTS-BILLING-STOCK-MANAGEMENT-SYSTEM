import { parseMoneyMinor, sumAmounts } from "@/lib/calculations/money";

export type StatementInvoice = {
  id: string;
  customer_id: string;
  lifecycle_status: string;
  subtotal: number | string;
};

/** Validate a read-only statement selection and return bills in requested order. */
export function selectStatementInvoices<T extends StatementInvoice>(
  requestedIds: string[],
  invoices: T[],
): T[] {
  if (!requestedIds.length) throw new Error("Select at least one finalized bill.");
  if (new Set(requestedIds).size !== requestedIds.length) {
    throw new Error("A bill cannot appear more than once in a statement.");
  }

  const byId = new Map(invoices.map((invoice) => [invoice.id, invoice]));
  const selected = requestedIds.map((id) => byId.get(id));
  if (selected.some((invoice) => !invoice)) {
    throw new Error("One or more selected bills are unavailable.");
  }

  const bills = selected as T[];
  if (bills.some((invoice) => invoice.lifecycle_status !== "Finalized")) {
    throw new Error("Only finalized bills can be included in a statement.");
  }
  if (new Set(bills.map((invoice) => invoice.customer_id)).size !== 1) {
    throw new Error("A statement can include bills for one customer only.");
  }
  return bills;
}

export function statementTotal(invoices: StatementInvoice[]): bigint {
  return sumAmounts(invoices.map((invoice) => parseMoneyMinor(String(invoice.subtotal))));
}
