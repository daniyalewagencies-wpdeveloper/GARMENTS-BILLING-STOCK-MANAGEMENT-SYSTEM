import { readFileSync } from "node:fs";
import { join } from "node:path";

const logoPath = join(process.cwd(), "public", "branding", "rashid-press-logo.png");

/** Read the checked-in logo into the PDF itself; generated documents never fetch an external URL. */
export function getRashidPressLogoDataUri() {
  if (typeof window !== "undefined") throw new Error("PDF branding is available only on the server.");
  return `data:image/png;base64,${readFileSync(logoPath).toString("base64")}`;
}
