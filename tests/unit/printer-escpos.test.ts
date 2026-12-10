import { describe, expect, it } from "vitest";
import {
  buildCombinedStatementEscPosPayload,
  buildInvoiceEscPosPayload,
  buildSimpleBillEscPosPayload,
  buildTestPrintPayload,
  formatTwoColumnRow,
  getColumnsForPaper,
  sanitizeEscPosText,
} from "@/lib/printer/escpos";
import { rgbaToEscPosRaster } from "@/lib/printer/raster";
import {
  BLUETOOTH_SPP_UUID,
  buildRawBtDirectUrl,
  buildRawBtIntentUrl,
  checkDuplicatePrint,
  computePayloadFingerprint,
  detectPrinterCapabilities,
  recordCompletedPrint,
  resetPrintDeduplicatorForTests,
} from "@/lib/printer/transport";

function decodeAscii(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => (b === 0x0a ? "\n" : b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : ""))
    .join("");
}

describe("POSPRO MP-300 ESC/POS formatting & raster graphics", () => {
  it("uses 48 columns for 80mm paper and 32 columns for 58mm paper", () => {
    expect(getColumnsForPaper(80)).toBe(48);
    expect(getColumnsForPaper(58)).toBe(32);

    const row80 = formatTwoColumnRow("1. Pressing x 100", "Rs. 2,500.00", 48);
    expect(row80).toHaveLength(48);
    expect(row80.endsWith("Rs. 2,500.00")).toBe(true);

    const wrappedRow = formatTwoColumnRow(
      "Very Long Garment Service Description That Wraps Cleanly",
      "Rs. 218,056.00",
      48,
    );
    const lines = wrappedRow.split("\n");
    expect(lines.length).toBeGreaterThanOrEqual(2);
    for (const line of lines) {
      expect(line.length).toBeLessThanOrEqual(48);
    }
    expect(lines[lines.length - 1].endsWith("Rs. 218,056.00")).toBe(true);
  });

  it("sanitizes thermal text to safe ASCII without losing multipliers", () => {
    expect(sanitizeEscPosText("3,331 × 20 — Rashid Press · Job")).toBe("3,331 x 20 - Rashid Press | Job");
  });

  it("encodes monochrome RGBA artwork into standard GS v 0 ESC/POS raster bytes", () => {
    // 8x2 image: row 0 = 4 black pixels + 4 white pixels (0xF0); row 1 = transparent (composited to white -> 0x00)
    const rgba = new Uint8ClampedArray(8 * 2 * 4);
    for (let x = 0; x < 4; x += 1) {
      rgba[x * 4] = 0;
      rgba[x * 4 + 1] = 0;
      rgba[x * 4 + 2] = 0;
      rgba[x * 4 + 3] = 255;
    }
    for (let x = 4; x < 8; x += 1) {
      rgba[x * 4] = 255;
      rgba[x * 4 + 1] = 255;
      rgba[x * 4 + 2] = 255;
      rgba[x * 4 + 3] = 255;
    }
    // Row 1 remains RGBA(0,0,0,0) transparent -> alpha-composited on white -> 0x00

    const raster = rgbaToEscPosRaster(rgba, 8, 2);
    expect(raster.widthBytes).toBe(1);
    expect(Array.from(raster.bytes)).toEqual([
      0x1d, 0x76, 0x30, 0x00, // GS v 0 normal mode
      0x01, 0x00, // xL=1, xH=0 (1 byte = 8 dots wide)
      0x02, 0x00, // yL=2, yH=0 (2 dots tall)
      0xf0, // row 0: 11110000
      0x00, // row 1: 00000000 (transparent composites to white)
    ]);
  });

  it("builds valid ESC/POS payloads for test print, invoice, quick bill, and combined statement", () => {
    const dummyLogo = new Uint8Array([0x1d, 0x76, 0x30, 0x00, 0x01, 0x00, 0x01, 0x00, 0xff]);
    const testBytes = buildTestPrintPayload({ paperWidth: 80, logoRaster: dummyLogo });
    expect(testBytes[0]).toBe(0x1b);
    expect(testBytes[1]).toBe(0x40);
    const testText = decodeAscii(testBytes);
    expect(testText).toContain("RASHID PRESS");
    expect(testText).toContain("POSPRO MP-300 80mm TEST PRINT");
    expect(testText).toContain("Developed by M&D Technologies");

    const invoiceBytes = buildInvoiceEscPosPayload(
      {
        invoice_number: "INV-009",
        internal_reference: "INT-009",
        invoice_date: "2026-12-10",
        customer_name_snapshot: "Asif Mamu",
        customer_company_snapshot: "Zara Boys",
        brand_name_snapshot: "Zara",
        subtotal: "67172",
        grand_total: "67172",
        amount_received: "20000",
        remaining_balance: "47172",
        notes: "Urgent pressing",
        lifecycle_status: "Finalized",
        invoice_items: [
          {
            position: 1,
            service_name_snapshot: "Packing",
            quantity: "3331",
            billing_unit_snapshot: "pieces",
            rate: "20",
            amount: "66620",
          },
        ],
      },
      {
        business_name: "Rashid Press",
        phone: "0300-0000000",
        email: null,
        address: "Lahore",
        terms_and_conditions: null,
      },
      { paperWidth: 80, logoRaster: dummyLogo },
    );
    const invoiceText = decodeAscii(invoiceBytes);
    expect(invoiceText).toContain("RASHID PRESS");
    expect(invoiceText).toContain("INV-009");
    expect(invoiceText).toContain("Asif Mamu");
    expect(invoiceText).toContain("Rs. 67,172.00");
    expect(invoiceText).toContain("Developed by M&D Technologies");

    const billBytes = buildSimpleBillEscPosPayload(
      {
        id: "bill-1234",
        bill_date: "2026-12-10",
        business_name: "Rashid Press",
        status: "Saved",
        void_reason: null,
        total: "67172",
        jobs: [
          {
            title: "BOYS SHORTS - ASIF MAMU",
            rows: [
              { service: "Packing", quantity: "3331", rate: "20" },
              { service: "Checking", quantity: "92", rate: "6" },
            ],
          },
        ],
      },
      { paperWidth: 80, logoRaster: dummyLogo },
    );
    expect(decodeAscii(billBytes)).toContain("BOYS SHORTS - ASIF MAMU");
    expect(decodeAscii(billBytes)).toContain("Rs. 67,172.00");

    const combinedBytes = buildCombinedStatementEscPosPayload([
      {
        id: "inv-1",
        invoice_number: "RSP-1",
        internal_reference: "RSP-1",
        invoice_date: "2026-12-10",
        customer_name_snapshot: "Asif Mamu",
        brand_name_snapshot: "Zara",
        style_number: "S-1",
        subtotal: "55256",
        items: [{ service_name_snapshot: "Checking", quantity: "6907", rate: "8", amount: "55256" }],
      },
    ]);
    expect(decodeAscii(combinedBytes)).toContain("Rs. 55,256.00");
    expect(decodeAscii(combinedBytes)).toContain("Developed by M&D Technologies");
  });

  it("uses official Bluetooth SIG SPP UUID and builds valid RawBT bridge URLs", () => {
    expect(BLUETOOTH_SPP_UUID).toBe("00001101-0000-1000-8000-00805f9b34fb");

    const androidCaps = detectPrinterCapabilities(
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36",
    );
    expect(androidCaps.isAndroid).toBe(true);
    expect(androidCaps.isChrome).toBe(true);
    expect(androidCaps.supportsRawBtBridge).toBe(true);
    expect(androidCaps.recommendedMode).toBe("android-rawbt");

    const sample = new Uint8Array([0x1b, 0x40, 0x4f, 0x4b, 0x0a]);
    const intentUrl = buildRawBtIntentUrl(sample);
    expect(intentUrl).toMatch(/^intent:base64,[A-Za-z0-9+/=]+#Intent;scheme=rawbt;package=ru\.a402d\.rawbtprinter;end;$/);
    expect(buildRawBtDirectUrl(sample)).toMatch(/^rawbt:base64,[A-Za-z0-9+/=]+$/);
  });

  it("prevents accidental duplicate prints inside the dedupe window", () => {
    resetPrintDeduplicatorForTests();
    const payload = buildTestPrintPayload({ paperWidth: 80, timestamp: "2026-12-10 12:00:00" });
    const fp = computePayloadFingerprint(payload);

    expect(checkDuplicatePrint("invoice:1", fp, 8000, 10_000).isDuplicate).toBe(false);
    recordCompletedPrint("invoice:1", fp, 10_000);

    const immediate = checkDuplicatePrint("invoice:1", fp, 8000, 12_000);
    expect(immediate.isDuplicate).toBe(true);
    expect(immediate.secondsAgo).toBe(2);

    const later = checkDuplicatePrint("invoice:1", fp, 8000, 20_000);
    expect(later.isDuplicate).toBe(false);
  });
});
