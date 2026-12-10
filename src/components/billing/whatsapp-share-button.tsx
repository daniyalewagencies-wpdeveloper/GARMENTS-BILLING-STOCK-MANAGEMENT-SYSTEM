"use client";

import { useState } from "react";
import { Download, MessageCircle, Share2 } from "lucide-react";
import {
  buildWhatsAppTextUrl,
  parseContentDispositionFilename,
  supportsNativeFileShare,
} from "@/lib/billing/whatsapp-share";

type WhatsAppShareButtonProps = {
  pdfUrl: string;
  fallbackFilename: string;
  shareTitle: string;
  shareText: string;
  disabled?: boolean;
  compact?: boolean;
  className?: string;
};

function triggerBlobDownload(file: File) {
  const objectUrl = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = file.name;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 15_000);
}

export function WhatsAppShareButton({
  pdfUrl,
  fallbackFilename,
  shareTitle,
  shareText,
  disabled = false,
  compact = false,
  className = "",
}: WhatsAppShareButtonProps) {
  const [busy, setBusy] = useState(false);
  const [cachedPdf, setCachedPdf] = useState<File | null>(null);
  const [needsTapToShare, setNeedsTapToShare] = useState(false);
  const [fallbackMode, setFallbackMode] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function shareFileNow(file: File) {
    if (supportsNativeFileShare(file)) {
      try {
        await navigator.share({
          files: [file],
          title: shareTitle,
          text: shareText,
        });
        setStatus("Shared via system share menu.");
        setNeedsTapToShare(false);
        setFallbackMode(false);
        return;
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          setStatus("Share cancelled.");
          return;
        }
        if (err instanceof Error && err.name === "NotAllowedError") {
          // User gesture expired while PDF was generating; keep the File ready for a synchronous tap.
          setCachedPdf(file);
          setNeedsTapToShare(true);
          setStatus("PDF ready — tap 'Open Share Menu' to send on WhatsApp.");
          return;
        }
      }
    }

    // Download-and-share fallback when Web Share with PDF files is unavailable.
    triggerBlobDownload(file);
    setFallbackMode(true);
    setNeedsTapToShare(false);
    setStatus(`Downloaded ${file.name}. Tap 'Open WhatsApp' and attach the PDF.`);
  }

  async function handleShareClick() {
    if (busy || disabled) return;
    setError(null);
    setStatus(null);

    if (cachedPdf && needsTapToShare) {
      await shareFileNow(cachedPdf);
      return;
    }

    setBusy(true);
    try {
      const response = await fetch(pdfUrl, {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (!response.ok) {
        let message = `Unable to generate PDF (${response.status}).`;
        try {
          const json = (await response.json()) as { error?: string };
          if (json?.error) message = json.error;
        } catch {
          // Ignore non-JSON error body.
        }
        throw new Error(message);
      }

      const filename = parseContentDispositionFilename(
        response.headers.get("content-disposition"),
        fallbackFilename,
      );
      const blob = await response.blob();
      const file = new File([blob], filename, { type: "application/pdf" });
      setCachedPdf(file);
      await shareFileNow(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to share PDF.");
    } finally {
      setBusy(false);
    }
  }

  function handleDownloadFallback() {
    if (!cachedPdf) return;
    triggerBlobDownload(cachedPdf);
    setFallbackMode(true);
    setStatus(`Downloaded ${cachedPdf.name}. Attach it in WhatsApp.`);
  }

  const baseButtonClass = compact
    ? "inline-flex items-center gap-1.5 text-emerald-700 hover:underline disabled:opacity-50"
    : "inline-flex min-h-10 items-center justify-center gap-2 border border-emerald-700 bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50";

  return (
    <div className={compact ? "inline-flex flex-col items-start gap-1" : "inline-flex flex-col gap-2"}>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={disabled || busy}
          onClick={() => void handleShareClick()}
          className={`${baseButtonClass} ${className}`.trim()}
        >
          {needsTapToShare ? <Share2 className="size-4 shrink-0" /> : <MessageCircle className="size-4 shrink-0" />}
          <span>
            {busy
              ? "Preparing PDF…"
              : needsTapToShare
                ? "Open Share Menu"
                : compact
                  ? "WhatsApp"
                  : "Share on WhatsApp"}
          </span>
        </button>

        {needsTapToShare && cachedPdf && (
          <button
            type="button"
            onClick={handleDownloadFallback}
            className="inline-flex min-h-10 items-center gap-1.5 border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <Download className="size-3.5" />
            Download PDF
          </button>
        )}

        {(fallbackMode || needsTapToShare) && (
          <a
            href={buildWhatsAppTextUrl(shareText)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-1.5 border border-emerald-700 bg-white px-3 py-2 text-xs font-semibold text-emerald-700"
          >
            <MessageCircle className="size-3.5" />
            Open WhatsApp
          </a>
        )}
      </div>

      {status && (
        <p role="status" className="text-xs text-emerald-800">
          {status}
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
