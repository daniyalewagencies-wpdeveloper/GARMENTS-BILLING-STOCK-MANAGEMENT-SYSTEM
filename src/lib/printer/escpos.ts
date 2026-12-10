import { formatPkr, formatPkrRate, parseMoneyMinor } from "@/lib/calculations/money";
import { billTotal, statementData, type SimpleBill } from "@/lib/billing/simple-bill";

export type ThermalPaperWidth = 80 | 58;

export const ESC_INIT = [0x1b, 0x40] as const;
export const ESC_ALIGN_LEFT = [0x1b, 0x61, 0x00] as const;
export const ESC_ALIGN_CENTER = [0x1b, 0x61, 0x01] as const;
export const ESC_ALIGN_RIGHT = [0x1b, 0x61, 0x02] as const;
export const ESC_BOLD_OFF = [0x1b, 0x45, 0x00] as const;
export const ESC_BOLD_ON = [0x1b, 0x45, 0x01] as const;
export const ESC_MODE_NORMAL = [0x1b, 0x21, 0x00] as const;
export const ESC_MODE_DOUBLE_HEIGHT = [0x1b, 0x21, 0x10] as const;
export const ESC_MODE_DOUBLE_BOTH = [0x1b, 0x21, 0x30] as const;

export function getColumnsForPaper(paperWidth: ThermalPaperWidth): number {
  return paperWidth === 58 ? 32 : 48;
}

export function sanitizeEscPosText(value: string): string {
  return value
    .replaceAll("×", "x")
    .replaceAll("—", "-")
    .replaceAll("–", "-")
    .replaceAll("·", "|")
    .replaceAll("•", "*")
    .replaceAll("“", '"')
    .replaceAll("”", '"')
    .replaceAll("‘", "'")
    .replaceAll("’", "'")
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, " ")
    .replace(/[^\x20-\x7e\n]/g, " ")
    .replace(/[ \t]+/g, " ")
    .trim();
}

export function wrapEscPosText(text: string, width: number): string[] {
  const clean = sanitizeEscPosText(text);
  if (!clean) return [""];
  const lines: string[] = [];
  for (const rawLine of clean.split("\n")) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      lines.push("");
      continue;
    }
    const words = trimmed.split(" ");
    let current = "";
    for (const word of words) {
      if (!current) {
        if (word.length <= width) {
          current = word;
        } else {
          for (let i = 0; i < word.length; i += width) {
            const slice = word.slice(i, i + width);
            if (slice.length === width && i + width < word.length) {
              lines.push(slice);
            } else {
              current = slice;
            }
          }
        }
      } else if (current.length + 1 + word.length <= width) {
        current += ` ${word}`;
      } else {
        lines.push(current);
        if (word.length <= width) {
          current = word;
        } else {
          current = "";
          for (let i = 0; i < word.length; i += width) {
            const slice = word.slice(i, i + width);
            if (slice.length === width && i + width < word.length) {
              lines.push(slice);
            } else {
              current = slice;
            }
          }
        }
      }
    }
    if (current) lines.push(current);
  }
  return lines.length ? lines : [""];
}

export function formatTwoColumnRow(left: string, right: string, width = 48): string {
  const cleanLeft = sanitizeEscPosText(left);
  const cleanRight = sanitizeEscPosText(right);
  if (!cleanRight) return wrapEscPosText(cleanLeft, width).join("\n");
  if (cleanRight.length >= width) {
    return `${wrapEscPosText(cleanLeft, width).join("\n")}\n${cleanRight.slice(0, width)}`;
  }
  const availableLeft = width - cleanRight.length - 1;
  if (cleanLeft.length <= availableLeft) {
    const spaces = " ".repeat(width - cleanLeft.length - cleanRight.length);
    return `${cleanLeft}${spaces}${cleanRight}`;
  }
  const wrapped = wrapEscPosText(cleanLeft, width);
  const lastLine = wrapped[wrapped.length - 1] ?? "";
  if (lastLine.length <= availableLeft) {
    const spaces = " ".repeat(width - lastLine.length - cleanRight.length);
    wrapped[wrapped.length - 1] = `${lastLine}${spaces}${cleanRight}`;
    return wrapped.join("\n");
  }
  wrapped.push(`${" ".repeat(width - cleanRight.length)}${cleanRight}`);
  return wrapped.join("\n");
}

export function formatDivider(char = "-", width = 48): string {
  return char.repeat(width);
}

class EscPosBuilder {
  private chunks: number[] = [];

  bytes(data: readonly number[] | Uint8Array): this {
    for (let i = 0; i < data.length; i += 1) {
      this.chunks.push(data[i] & 0xff);
    }
    return this;
  }

  init(): this {
    return this.bytes(ESC_INIT);
  }

  align(alignment: "left" | "center" | "right"): this {
    if (alignment === "center") return this.bytes(ESC_ALIGN_CENTER);
    if (alignment === "right") return this.bytes(ESC_ALIGN_RIGHT);
    return this.bytes(ESC_ALIGN_LEFT);
  }

  bold(enabled: boolean): this {
    return this.bytes(enabled ? ESC_BOLD_ON : ESC_BOLD_OFF);
  }

  mode(mode: "normal" | "double-height" | "double-both"): this {
    if (mode === "double-both") return this.bytes(ESC_MODE_DOUBLE_BOTH);
    if (mode === "double-height") return this.bytes(ESC_MODE_DOUBLE_HEIGHT);
    return this.bytes(ESC_MODE_NORMAL);
  }

  line(text = ""): this {
    const ascii = text.replace(/[^\x20-\x7e\n]/g, " ");
    for (let i = 0; i < ascii.length; i += 1) {
      this.chunks.push(ascii.charCodeAt(i) & 0xff);
    }
    this.chunks.push(0x0a);
    return this;
  }

  wrappedLines(text: string, width: number): this {
    for (const row of wrapEscPosText(text, width)) {
      this.line(row);
    }
    return this;
  }

  feed(lines = 4): this {
    const count = Math.max(0, Math.min(255, Math.floor(lines)));
    return this.bytes([0x1b, 0x64, count]);
  }

  raster(rasterBytes: Uint8Array | null | undefined): this {
    if (!rasterBytes || rasterBytes.length < 8) return this;
    return this.align("center").bytes(rasterBytes).line("");
  }

  build(): Uint8Array {
    return new Uint8Array(this.chunks);
  }
}

function formatDateReadable(value: string): string {
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const [year, month, day] = value.split("-");
  const monthIndex = Number(month) - 1;
  if (!year || !day || monthIndex < 0 || monthIndex > 11) return value;
  return `${day} ${monthNames[monthIndex]} ${year}`;
}

export function buildTestPrintPayload(options?: {
  paperWidth?: ThermalPaperWidth;
  printerLabel?: string;
  logoRaster?: Uint8Array | null;
  timestamp?: string;
}): Uint8Array {
  const paperWidth = options?.paperWidth ?? 80;
  const cols = getColumnsForPaper(paperWidth);
  const b = new EscPosBuilder();
  const ruler = Array.from({ length: cols }, (_, i) => String((i + 1) % 10)).join("");
  const now = options?.timestamp || new Date().toISOString().replace("T", " ").slice(0, 19);

  b.init();
  b.raster(options?.logoRaster);
  b.align("center").bold(true).mode("double-height").line("RASHID PRESS").mode("normal").bold(false);
  b.line(`POSPRO MP-300 ${paperWidth}mm TEST PRINT`);
  b.line(formatDivider("=", cols));
  b.align("left");
  b.line(formatTwoColumnRow("Paper Width", `${paperWidth}mm (${cols} cols)`, cols));
  if (options?.printerLabel) {
    b.line(formatTwoColumnRow("Printer", options.printerLabel, cols));
  }
  b.line(formatTwoColumnRow("Printed", now, cols));
  b.line(formatDivider("-", cols));
  b.line("Alignment Ruler:");
  b.line(ruler);
  b.line(formatTwoColumnRow("1. Pressing x 100", "Rs. 2,500.00", cols));
  b.line(formatTwoColumnRow("2. Packing x 50", "Rs. 1,000.00", cols));
  b.line(formatDivider("-", cols));
  b.bold(true).line(formatTwoColumnRow("TEST TOTAL", "Rs. 3,500.00", cols)).bold(false);
  b.line(formatDivider("=", cols));
  b.align("center").line("Alignment & Logo Verified");
  b.line("Developed by M&D Technologies");
  b.feed(4);
  return b.build();
}

export type PrintableInvoiceInput = {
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
    position: number;
    service_name_snapshot: string;
    quantity: number | string;
    billing_unit_snapshot: string;
    rate: number | string;
    amount: number | string;
  }>;
};

export type PrintableSettingsInput = {
  business_name: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  terms_and_conditions: string | null;
} | null;

export function buildInvoiceEscPosPayload(
  invoice: PrintableInvoiceInput,
  settings: PrintableSettingsInput,
  options?: { paperWidth?: ThermalPaperWidth; logoRaster?: Uint8Array | null },
): Uint8Array {
  const paperWidth = options?.paperWidth ?? 80;
  const cols = getColumnsForPaper(paperWidth);
  const b = new EscPosBuilder();
  const businessName = settings?.business_name || "RASHID PRESS";

  b.init();
  b.raster(options?.logoRaster);
  b.align("center").bold(true).mode("double-height").wrappedLines(businessName.toUpperCase(), cols).mode("normal").bold(false);
  if (settings?.phone) b.wrappedLines(settings.phone, cols);
  if (settings?.email) b.wrappedLines(settings.email, cols);
  if (settings?.address) b.wrappedLines(settings.address, cols);
  b.bold(true).line(invoice.lifecycle_status === "Draft" ? "DRAFT INVOICE" : "INVOICE").bold(false);
  b.line(formatDivider("=", cols));

  b.align("left");
  b.line(formatTwoColumnRow("Invoice", invoice.invoice_number || invoice.internal_reference, cols));
  b.line(formatTwoColumnRow("Date", formatDateReadable(invoice.invoice_date), cols));
  b.line(formatTwoColumnRow("Customer", invoice.customer_name_snapshot, cols));
  if (invoice.customer_company_snapshot) {
    b.line(formatTwoColumnRow("Company", invoice.customer_company_snapshot, cols));
  }
  b.line(formatTwoColumnRow("Brand", invoice.brand_name_snapshot, cols));
  b.line(formatDivider("-", cols));
  b.bold(true).line(formatTwoColumnRow("ITEM / CALCULATION", "AMOUNT", cols)).bold(false);
  b.line(formatDivider("-", cols));

  const items = [...invoice.invoice_items].sort((a, z) => a.position - z.position);
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    b.wrappedLines(`${i + 1}. ${item.service_name_snapshot}`, cols);
    const calc = `   ${item.quantity} ${item.billing_unit_snapshot} x ${formatPkrRate(String(item.rate))}`;
    const amount = formatPkr(parseMoneyMinor(String(item.amount)));
    b.line(formatTwoColumnRow(calc, amount, cols));
  }

  b.line(formatDivider("-", cols));
  b.line(formatTwoColumnRow("Subtotal", formatPkr(parseMoneyMinor(String(invoice.subtotal))), cols));
  b.bold(true).line(formatTwoColumnRow("Grand Total", formatPkr(parseMoneyMinor(String(invoice.grand_total))), cols)).bold(false);
  b.line(formatTwoColumnRow("Received", formatPkr(parseMoneyMinor(String(invoice.amount_received))), cols));
  b.line(formatTwoColumnRow("Balance", formatPkr(parseMoneyMinor(String(invoice.remaining_balance))), cols));
  b.line(formatDivider("=", cols));

  if (invoice.notes) {
    b.wrappedLines(`Notes: ${invoice.notes}`, cols);
  }
  if (settings?.terms_and_conditions) {
    b.wrappedLines(`Terms: ${settings.terms_and_conditions}`, cols);
  }
  b.align("center").line("Developed by M&D Technologies");
  b.feed(4);
  return b.build();
}

export function buildSimpleBillEscPosPayload(
  bill: SimpleBill,
  options?: { paperWidth?: ThermalPaperWidth; logoRaster?: Uint8Array | null },
): Uint8Array {
  const paperWidth = options?.paperWidth ?? 80;
  const cols = getColumnsForPaper(paperWidth);
  const data = statementData(bill);
  const b = new EscPosBuilder();

  b.init();
  b.raster(options?.logoRaster);
  b.align("center").bold(true).mode("double-height").wrappedLines(bill.business_name.toUpperCase(), cols).mode("normal").bold(false);
  b.line("CONSOLIDATED BILL STATEMENT");
  b.line(`${bill.bill_date} | ${data.statementNumber.slice(0, 16)}`);
  if (bill.status === "Voided") {
    b.bold(true).wrappedLines(`VOIDED - ${bill.void_reason || "Cancelled"}`, cols).bold(false);
  }
  b.line(formatDivider("=", cols));
  b.align("left");

  data.bills.forEach((job, jobIndex) => {
    b.bold(true).wrappedLines(`${jobIndex + 1}. ${job.title}`, cols).bold(false);
    for (const row of job.items) {
      b.wrappedLines(`  ${row.description}`, cols);
      b.line(
        formatTwoColumnRow(
          `   ${row.quantity} x ${row.rate}`,
          formatPkr(parseMoneyMinor(row.amount)),
          cols,
        ),
      );
    }
    b.bold(true)
      .line(formatTwoColumnRow("  Bill Total", formatPkr(parseMoneyMinor(job.subtotal)), cols))
      .bold(false);
    b.line(formatDivider("-", cols));
  });

  b.bold(true)
    .mode("double-height")
    .line(formatTwoColumnRow("GRAND TOTAL", formatPkr(billTotal(bill.jobs)), cols))
    .mode("normal")
    .bold(false);
  b.line(formatDivider("=", cols));
  b.align("center").line("Developed by M&D Technologies");
  b.feed(4);
  return b.build();
}

export type PrintableCombinedInvoiceInput = {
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

export function buildCombinedStatementEscPosPayload(
  invoices: PrintableCombinedInvoiceInput[],
  options?: { paperWidth?: ThermalPaperWidth; logoRaster?: Uint8Array | null },
): Uint8Array {
  const paperWidth = options?.paperWidth ?? 80;
  const cols = getColumnsForPaper(paperWidth);
  const total = invoices.reduce((sum, invoice) => sum + parseMoneyMinor(String(invoice.subtotal)), BigInt(0));
  const b = new EscPosBuilder();

  b.init();
  b.raster(options?.logoRaster);
  b.align("center").bold(true).mode("double-height").line("RASHID PRESS").mode("normal").bold(false);
  b.line("CONSOLIDATED BILL STATEMENT");
  b.line(formatDivider("=", cols));
  b.align("left");

  invoices.forEach((invoice, index) => {
    const title = `${index + 1}. ${invoice.brand_name_snapshot}${invoice.style_number ? ` ${invoice.style_number}` : ""} - ${invoice.customer_name_snapshot}`;
    b.bold(true).wrappedLines(title, cols).bold(false);
    for (const item of invoice.items) {
      b.wrappedLines(`  ${item.service_name_snapshot}`, cols);
      b.line(
        formatTwoColumnRow(
          `   ${String(item.quantity)} x ${String(item.rate)}`,
          formatPkr(parseMoneyMinor(String(item.amount))),
          cols,
        ),
      );
    }
    b.bold(true)
      .line(formatTwoColumnRow("  Bill Total", formatPkr(parseMoneyMinor(String(invoice.subtotal))), cols))
      .bold(false);
    b.line(formatDivider("-", cols));
  });

  b.bold(true)
    .mode("double-height")
    .line(formatTwoColumnRow("GRAND TOTAL", formatPkr(total), cols))
    .mode("normal")
    .bold(false);
  b.line(formatDivider("=", cols));
  b.align("center").wrappedLines("Prepared from saved bills.", cols);
  b.line("Developed by M&D Technologies");
  b.feed(4);
  return b.build();
}
