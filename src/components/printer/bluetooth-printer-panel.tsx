"use client";

import { useEffect, useState } from "react";
import { Bluetooth, BluetoothConnected, Printer, RefreshCw, Unplug, Usb } from "lucide-react";
import {
  buildTestPrintPayload,
  type ThermalPaperWidth,
} from "@/lib/printer/escpos";
import { getCachedMonochromeLogoRaster, loadMonochromeLogoRaster } from "@/lib/printer/raster";
import {
  type PrinterConnectionState,
  type PrinterTransportMode,
  useThermalPrinter,
} from "@/lib/printer/transport";

type BluetoothPrinterPanelProps = {
  mode: "settings" | "toolbar";
  documentKey?: string;
  paperLayout?: "a4" | "58" | "80";
  onBuildEscPos?: (logoRaster: Uint8Array | null, paperWidth: ThermalPaperWidth) => Uint8Array;
  disabled?: boolean;
};

function statusBadgeStyle(state: PrinterConnectionState): { label: string; className: string } {
  switch (state) {
    case "connected":
      return { label: "Connected", className: "border-emerald-300 bg-emerald-50 text-emerald-800" };
    case "bridge-ready":
      return { label: "Android Bridge Ready", className: "border-blue-300 bg-blue-50 text-blue-800" };
    case "connecting":
    case "reconnecting":
      return { label: "Connecting…", className: "border-amber-300 bg-amber-50 text-amber-800" };
    case "error":
      return { label: "Connection Error", className: "border-red-300 bg-red-50 text-red-800" };
    default:
      return { label: "Disconnected", className: "border-slate-300 bg-slate-100 text-slate-700" };
  }
}

export function BluetoothPrinterPanel({
  mode,
  documentKey = "thermal-doc",
  paperLayout = "80",
  onBuildEscPos,
  disabled = false,
}: BluetoothPrinterPanelProps) {
  const printer = useThermalPrinter();
  const [bleUuidInput, setBleUuidInput] = useState(printer.config.bleServiceUuid || "");
  const [logoRaster, setLogoRaster] = useState<Uint8Array | null>(() =>
    getCachedMonochromeLogoRaster("/branding/rashid-press-logo.png", paperLayout === "58" ? 192 : 280),
  );
  const [duplicatePrompt, setDuplicatePrompt] = useState<{
    message: string;
    bytes: Uint8Array;
  } | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  const effectiveThermalWidth: ThermalPaperWidth =
    paperLayout === "58" ? 58 : paperLayout === "80" ? 80 : printer.config.paperWidth;
  const targetLogoDots = effectiveThermalWidth === 58 ? 192 : 280;

  useEffect(() => {
    let active = true;
    void loadMonochromeLogoRaster("/branding/rashid-press-logo.png", targetLogoDots)
      .then((raster) => {
        if (active) setLogoRaster(raster);
      })
      .catch(() => {
        if (active) setLogoRaster(null);
      });
    return () => {
      active = false;
    };
  }, [targetLogoDots]);

  const badge = statusBadgeStyle(printer.state);

  async function runPrintBytes(key: string, bytes: Uint8Array, allowDuplicate = false) {
    setFeedback(null);
    setDuplicatePrompt(null);
    const result = await printer.dispatchPrint({
      documentKey: key,
      bytes,
      allowDuplicate,
    });
    if (result.ok) {
      setFeedback({
        type: "ok",
        text:
          result.method === "android-rawbt"
            ? "Sent ESC/POS job to Android RawBT Print Bridge."
            : `Printed successfully via ${result.method}.`,
      });
    } else if (result.reason === "duplicate") {
      setDuplicatePrompt({ message: result.message, bytes });
    } else {
      setFeedback({ type: "error", text: result.message });
    }
  }

  function handleTestPrint(allowDuplicate = false) {
    const bytes = buildTestPrintPayload({
      paperWidth: effectiveThermalWidth,
      printerLabel: printer.connectedLabel || printer.config.deviceName,
      logoRaster: logoRaster ?? getCachedMonochromeLogoRaster("/branding/rashid-press-logo.png", targetLogoDots),
    });
    void runPrintBytes("test-print", bytes, allowDuplicate);
  }

  function handleDocumentThermalPrint(allowDuplicate = false) {
    if (!onBuildEscPos) return;
    const cachedLogo = logoRaster ?? getCachedMonochromeLogoRaster("/branding/rashid-press-logo.png", targetLogoDots);
    const bytes = onBuildEscPos(cachedLogo, effectiveThermalWidth);
    void runPrintBytes(documentKey, bytes, allowDuplicate);
  }

  if (mode === "toolbar") {
    return (
      <div className="print-toolbar-printer w-full rounded border border-slate-200 bg-slate-50 p-3 text-left text-xs sm:text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 rounded border px-2 py-1 text-xs font-semibold ${badge.className}`}>
              {printer.state === "connected" ? <BluetoothConnected className="size-3.5" /> : <Bluetooth className="size-3.5" />}
              {badge.label}
            </span>
            <span className="text-xs text-slate-600">
              {printer.connectedLabel || printer.statusMessage}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onBuildEscPos && (
              <button
                type="button"
                disabled={disabled || printer.isPrinting}
                onClick={() => handleDocumentThermalPrint(false)}
                className="inline-flex min-h-10 items-center gap-1.5 border border-slate-900 bg-slate-900 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50 sm:text-sm"
              >
                <Printer className="size-4" />
                {printer.isPrinting
                  ? "Printing…"
                  : `Print Thermal (${effectiveThermalWidth}mm)`}
              </button>
            )}

            {printer.capabilities.supportsWebSerial && printer.state !== "connected" && (
              <button
                type="button"
                onClick={() => void printer.connectSerialBluetooth()}
                className="inline-flex min-h-10 items-center gap-1.5 border border-blue-700 bg-white px-3 py-2 text-xs font-semibold text-blue-700"
              >
                <Bluetooth className="size-3.5" />
                Connect Bluetooth
              </button>
            )}

            {printer.state === "disconnected" && printer.config.transportUsed && (
              <button
                type="button"
                onClick={() => void printer.reconnect()}
                className="inline-flex min-h-10 items-center gap-1.5 border border-slate-400 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <RefreshCw className="size-3.5" />
                Reconnect
              </button>
            )}

            {printer.state === "connected" && (
              <button
                type="button"
                onClick={() => void printer.disconnect()}
                className="inline-flex min-h-10 items-center gap-1.5 border border-slate-400 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <Unplug className="size-3.5" />
                Disconnect
              </button>
            )}
          </div>
        </div>

        {duplicatePrompt && (
          <div role="alert" className="mt-2 flex flex-wrap items-center justify-between gap-2 border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900">
            <span>{duplicatePrompt.message}</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void runPrintBytes(documentKey, duplicatePrompt.bytes, true)}
                className="border border-amber-700 bg-amber-700 px-3 py-1 font-semibold text-white"
              >
                Print Copy Anyway
              </button>
              <button
                type="button"
                onClick={() => setDuplicatePrompt(null)}
                className="border border-slate-300 bg-white px-3 py-1 font-semibold text-slate-700"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {feedback && (
          <p
            role={feedback.type === "error" ? "alert" : "status"}
            className={`mt-2 text-xs ${feedback.type === "error" ? "text-red-700" : "text-emerald-800"}`}
          >
            {feedback.text}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-semibold ${badge.className}`}>
          {printer.state === "connected" ? <BluetoothConnected className="size-3.5" /> : <Bluetooth className="size-3.5" />}
          {badge.label}
        </span>
        <span className="text-xs text-slate-500">
          {printer.config.paperWidth}mm ESC/POS
        </span>
      </div>

      <p className="text-sm text-slate-700">{printer.statusMessage}</p>

      {printer.errorMessage && (
        <p role="alert" className="border border-red-200 bg-red-50 p-2.5 text-xs text-red-800">
          {printer.errorMessage}
        </p>
      )}

      {printer.capabilities.isAndroid && !printer.capabilities.supportsWebSerial && (
        <div className="border border-blue-200 bg-blue-50 p-3 text-xs text-blue-950">
          <strong>Android Chrome POSPRO MP-300 Setup:</strong> Android Chrome does not expose Classic Bluetooth SPP directly to web pages. Pair <strong>MP-300</strong> in Android Bluetooth Settings, install <strong>RawBT</strong> (or an Android ESC/POS Print Service), and keep <em>Android Print Bridge (RawBT)</em> selected for direct 80mm thermal + logo printing.
        </div>
      )}

      <div className="grid gap-3">
        <label className="grid gap-1 text-xs font-medium text-slate-700">
          Printer Connection Mode
          <select
            value={printer.config.preferredMode}
            onChange={(e) => printer.updatePreferences({ preferredMode: e.target.value as PrinterTransportMode })}
            className="h-10 w-full border border-slate-300 bg-white px-2.5 text-sm"
          >
            <option value="auto">Auto (Direct Serial if supported, else Android RawBT Bridge)</option>
            <option value="android-rawbt">Android Print Bridge (RawBT / Bluetooth SPP &amp; USB)</option>
            <option value="serial-spp">Direct Bluetooth SPP (Web Serial, Desktop Chrome)</option>
            <option value="serial-usb">Direct USB Serial (Web Serial)</option>
            <option value="ble-gatt">Bluetooth Low Energy (BLE GATT with Service UUID)</option>
            <option value="browser-print">Browser System Print (A4 / 58mm / 80mm)</option>
          </select>
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-xs font-medium text-slate-700">
            Saved Printer Label
            <input
              type="text"
              value={printer.config.deviceName}
              onChange={(e) => printer.updatePreferences({ deviceName: e.target.value })}
              placeholder="POSPRO MP-300"
              className="h-10 w-full border border-slate-300 bg-white px-2.5 text-sm"
            />
          </label>
          <label className="grid gap-1 text-xs font-medium text-slate-700">
            Thermal Paper Width
            <select
              value={printer.config.paperWidth}
              onChange={(e) => printer.updatePreferences({ paperWidth: Number(e.target.value) === 58 ? 58 : 80 })}
              className="h-10 w-full border border-slate-300 bg-white px-2.5 text-sm"
            >
              <option value={80}>80 mm (POSPRO MP-300, 48 cols)</option>
              <option value={58}>58 mm (32 cols)</option>
            </select>
          </label>
        </div>

        {(printer.config.preferredMode === "ble-gatt" || printer.capabilities.supportsWebBluetooth) && (
          <label className="grid gap-1 text-xs font-medium text-slate-700">
            BLE GATT Service UUID (only if your printer uses custom BLE GATT)
            <input
              type="text"
              value={bleUuidInput}
              onChange={(e) => {
                setBleUuidInput(e.target.value);
                printer.updatePreferences({ bleServiceUuid: e.target.value.trim() });
              }}
              placeholder="Enter documented vendor BLE service UUID"
              className="h-10 w-full border border-slate-300 bg-white px-2.5 text-xs font-mono"
            />
          </label>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {printer.capabilities.supportsWebSerial && (
          <>
            <button
              type="button"
              onClick={() => void printer.connectSerialBluetooth()}
              className="inline-flex min-h-10 items-center gap-1.5 bg-blue-700 px-3 py-2 text-xs font-semibold text-white"
            >
              <Bluetooth className="size-4" />
              Connect Bluetooth Printer
            </button>
            <button
              type="button"
              onClick={() => void printer.connectUsbSerial()}
              className="inline-flex min-h-10 items-center gap-1.5 border border-slate-400 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
            >
              <Usb className="size-4" />
              Connect USB Printer
            </button>
          </>
        )}

        {printer.capabilities.supportsWebBluetooth && printer.config.preferredMode === "ble-gatt" && (
          <button
            type="button"
            onClick={() => void printer.connectBle(bleUuidInput)}
            className="inline-flex min-h-10 items-center gap-1.5 bg-blue-700 px-3 py-2 text-xs font-semibold text-white"
          >
            <Bluetooth className="size-4" />
            Connect BLE Printer
          </button>
        )}

        <button
          type="button"
          onClick={() => void printer.reconnect()}
          className="inline-flex min-h-10 items-center gap-1.5 border border-blue-700 bg-white px-3 py-2 text-xs font-semibold text-blue-700"
        >
          <RefreshCw className="size-3.5" />
          Reconnect Printer
        </button>

        {printer.state === "connected" && (
          <button
            type="button"
            onClick={() => void printer.disconnect()}
            className="inline-flex min-h-10 items-center gap-1.5 border border-slate-400 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <Unplug className="size-3.5" />
            Disconnect Printer
          </button>
        )}

        <button
          type="button"
          disabled={printer.isPrinting}
          onClick={() => handleTestPrint(false)}
          className="inline-flex min-h-10 items-center gap-1.5 border border-slate-900 bg-slate-900 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
        >
          <Printer className="size-4" />
          {printer.isPrinting ? "Printing…" : "Test Print"}
        </button>
      </div>

      {duplicatePrompt && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-900">
          <span>{duplicatePrompt.message}</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => handleTestPrint(true)}
              className="border border-amber-700 bg-amber-700 px-3 py-1 font-semibold text-white"
            >
              Print Test Again
            </button>
            <button
              type="button"
              onClick={() => setDuplicatePrompt(null)}
              className="border border-slate-300 bg-white px-3 py-1 font-semibold text-slate-700"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <p
          role={feedback.type === "error" ? "alert" : "status"}
          className={`text-xs ${feedback.type === "error" ? "text-red-700" : "text-emerald-800"}`}
        >
          {feedback.text}
        </p>
      )}

      {printer.config.lastConnectedAt && (
        <p className="text-xs text-slate-500">
          Last connected: {printer.config.deviceName} ({printer.config.transportUsed || "saved"}) on{" "}
          {new Date(printer.config.lastConnectedAt).toLocaleString()}
          {" · "}
          <button type="button" onClick={printer.forgetPrinter} className="text-red-700 underline">
            Forget saved printer
          </button>
        </p>
      )}
    </div>
  );
}
