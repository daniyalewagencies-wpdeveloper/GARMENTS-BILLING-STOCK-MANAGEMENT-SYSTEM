import { describe, expect, it } from "vitest";
import {
  amountInWords,
  calculateLineAmount,
  formatPkr,
  formatPkrRate,
  parseMoneyMinor,
  sumAmounts,
} from "@/lib/calculations/money";

describe("Phase 4 money calculations", () => {
  it("calculates the Zara Boys grand total exactly", () => {
    const rows = [
      ["2602", "6"], ["14825", "2"], ["5154", "6"],
      ["8024", "40"], ["8024", "11"], ["559", "6"],
    ] as const;
    const total = sumAmounts(rows.map(([quantity, rate]) => calculateLineAmount(quantity, rate)));
    expect(total).toBe(BigInt(48_876_400));
    expect(formatPkr(total)).toBe("Rs. 488,764.00");
  });

  it("rejects unsafe monetary strings", () => {
    expect(() => parseMoneyMinor("NaN")).toThrow();
    expect(() => parseMoneyMinor("12.12345")).toThrow();
    expect(() => parseMoneyMinor("10000000000000000")).toThrow();
    expect(() => calculateLineAmount("1.00001", "1")).toThrow();
    expect(() => calculateLineAmount("1", "100000000000000")).toThrow();
    expect(() => calculateLineAmount("99999999999999", "99999999999999")).toThrow();
  });

  it("formats PKR amount in words", () => {
    expect(amountInWords(parseMoneyMinor("488764"))).toContain("Rupees Only");
  });

  it("calculates and sums line amounts using integer minor units", () => {
    expect(calculateLineAmount("1000", "6")).toBe(BigInt(600_000));
    expect(sumAmounts([BigInt(600_000), BigInt(480_000), BigInt(481_200)]))
      .toBe(BigInt(1_561_200));
    expect(formatPkr(BigInt(1_561_200))).toBe("Rs. 15,612.00");
  });

  it("rounds each source line to cents before consolidation", () => {
    const sourceLineAmounts = [
      calculateLineAmount("1", "0.005"),
      calculateLineAmount("1", "0.005"),
    ];

    expect(sourceLineAmounts).toEqual([BigInt(1), BigInt(1)]);
    expect(sumAmounts(sourceLineAmounts)).toBe(BigInt(2));
    expect(calculateLineAmount("2", "0.005")).toBe(BigInt(1));
    expect(formatPkrRate("0.005")).toBe("Rs. 0.005");
  });
});
