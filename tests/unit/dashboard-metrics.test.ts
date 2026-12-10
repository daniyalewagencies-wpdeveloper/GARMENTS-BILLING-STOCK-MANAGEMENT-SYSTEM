import { describe, expect, it } from "vitest";
import { calculateDashboardMetrics } from "@/lib/dashboard/metrics";
import { formatPkr } from "@/lib/calculations/money";

describe("dashboard financial and stock acceptance metrics", () => {
  it("uses exact invoice, payment, expense, cash-flow and boriyan totals", () => {
    const metrics = calculateDashboardMetrics({
      invoices: [
        { grand_total: "488764.00", remaining_balance: "188764.00", lifecycle_status: "Finalized" },
        { grand_total: "999999.00", remaining_balance: "999999.00", lifecycle_status: "Draft" },
        { grand_total: "100.00", remaining_balance: "0.00", lifecycle_status: "Cancelled" },
      ],
      payments: [
        { amount: "200000.00", status: "Active" },
        { amount: "100000.00", status: "Active" },
        { amount: "5.00", status: "Reversed" },
      ],
      expenses: [
        { amount: "62500.00", status: "Active" },
        { amount: "500.00", status: "Reversed" },
      ],
      stockLots: [{ received_quantity: 10, used_quantity: 2 }],
    });

    expect(formatPkr(metrics.billed)).toBe("Rs. 488,764.00");
    expect(formatPkr(metrics.outstanding)).toBe("Rs. 188,764.00");
    expect(formatPkr(metrics.received)).toBe("Rs. 300,000.00");
    expect(formatPkr(metrics.expenseTotal)).toBe("Rs. 62,500.00");
    expect(formatPkr(metrics.netRecordedCashFlow)).toBe("Rs. 237,500.00");
    expect(metrics.availableStock).toBe(8);
  });

  it("reports genuine zero totals as zero for a successful empty result", () => {
    const metrics = calculateDashboardMetrics({ invoices: [], payments: [], expenses: [], stockLots: [] });
    expect(metrics.billed).toBe(BigInt(0));
    expect(metrics.received).toBe(BigInt(0));
    expect(metrics.expenseTotal).toBe(BigInt(0));
    expect(metrics.availableStock).toBe(0);
  });
});
