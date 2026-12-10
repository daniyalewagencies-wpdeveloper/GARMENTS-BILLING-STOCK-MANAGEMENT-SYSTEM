import { describe, expect, it } from "vitest";
import {
  buildWhatsAppTextUrl,
  parseContentDispositionFilename,
  supportsNativeFileShare,
} from "@/lib/billing/whatsapp-share";

describe("WhatsApp PDF sharing helpers", () => {
  it("parses plain and UTF-8 Content-Disposition filenames cleanly", () => {
    expect(
      parseContentDispositionFilename('attachment; filename="INV-001-Zara.pdf"', "fallback.pdf"),
    ).toBe("INV-001-Zara.pdf");

    expect(
      parseContentDispositionFilename(
        "attachment; filename*=UTF-8''Rashid%20Press-001.pdf",
        "fallback.pdf",
      ),
    ).toBe("Rashid Press-001.pdf");

    expect(parseContentDispositionFilename(null, "fallback.pdf")).toBe("fallback.pdf");
  });

  it("builds a private-safe WhatsApp share link without paid APIs or public invoice URLs", () => {
    const url = buildWhatsAppTextUrl("Rashid Press Invoice INV-001 — Rs. 67,172.00");
    expect(url).toBe(
      "https://wa.me/?text=Rashid%20Press%20Invoice%20INV-001%20%E2%80%94%20Rs.%2067%2C172.00",
    );
    expect(url).not.toContain("/api/");
  });

  it("safely detects native file sharing support", () => {
    const fakeFile = { name: "invoice.pdf", type: "application/pdf" } as unknown as File;
    expect(supportsNativeFileShare(fakeFile)).toBe(false);
  });
});
