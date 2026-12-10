export function parseContentDispositionFilename(
  headerValue: string | null | undefined,
  fallback: string,
): string {
  if (!headerValue) return fallback;
  const utf8Match = headerValue.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].replace(/["']/g, "").trim()) || fallback;
    } catch {
      return fallback;
    }
  }
  const plainMatch = headerValue.match(/filename="?([^";]+)"?/i);
  if (plainMatch?.[1]) {
    const cleaned = plainMatch[1].trim();
    return cleaned || fallback;
  }
  return fallback;
}

export function buildWhatsAppTextUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function supportsNativeFileShare(file: File): boolean {
  if (typeof navigator === "undefined" || typeof navigator.share !== "function") {
    return false;
  }
  if (typeof navigator.canShare !== "function") {
    return false;
  }
  try {
    return navigator.canShare({ files: [file] });
  } catch {
    return false;
  }
}
