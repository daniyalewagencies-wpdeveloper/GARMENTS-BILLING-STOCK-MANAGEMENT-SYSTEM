import { parseMoneyMinor } from "@/lib/calculations/money";

export type DashboardInvoiceRow = {
  grand_total: string | number;
  remaining_balance: string | number;
  lifecycle_status: string;
};

export type DashboardPaymentRow = {
  amount: string | number;
  status: string;
};

export type DashboardExpenseRow = {
  amount: string | number;
  status: string;
};

export type DashboardStockLotRow = {
  received_quantity: number;
  used_quantity: number;
};

export function calculateDashboardMetrics({
  invoices,
  payments,
  expenses,
  stockLots,
}: {
  invoices: DashboardInvoiceRow[];
  payments: DashboardPaymentRow[];
  expenses: DashboardExpenseRow[];
  stockLots: DashboardStockLotRow[];
}) {
  const finalizedInvoices = invoices.filter((invoice) => invoice.lifecycle_status === "Finalized");
  const billed = finalizedInvoices.reduce((sum, invoice) => sum + parseMoneyMinor(String(invoice.grand_total)), BigInt(0));
  const outstanding = finalizedInvoices.reduce((sum, invoice) => sum + parseMoneyMinor(String(invoice.remaining_balance)), BigInt(0));
  const received = payments.filter((payment) => payment.status === "Active")
    .reduce((sum, payment) => sum + parseMoneyMinor(String(payment.amount)), BigInt(0));
  const expenseTotal = expenses.filter((expense) => expense.status === "Active")
    .reduce((sum, expense) => sum + parseMoneyMinor(String(expense.amount)), BigInt(0));
  const receivedStock = stockLots.reduce((sum, lot) => sum + Number(lot.received_quantity), 0);
  const usedStock = stockLots.reduce((sum, lot) => sum + Number(lot.used_quantity), 0);

  return {
    billed,
    outstanding,
    received,
    expenseTotal,
    netRecordedCashFlow: received - expenseTotal,
    receivedStock,
    usedStock,
    availableStock: receivedStock - usedStock,
  };
}
