"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { ThermalPaperWidth } from "@/lib/printer/escpos";

/** Official Bluetooth SIG Serial Port Profile (SPP) RFCOMM Service Class UUID. */
export const BLUETOOTH_SPP_UUID = "00001101-0000-1000-8000-00805f9b34fb";

export type PrinterTransportMode = "auto" | "serial-spp" | "serial-usb" | "ble-gatt" | "android-rawbt" | "browser-print";

export type PrinterConnectionState =
  | "disconnected"
  | "connecting"
  | "reconnecting"
  | "connected"
  | "bridge-ready"
  | "error";

export type SavedPrinterConfig = {
  preferredMode: PrinterTransportMode;
  paperWidth: ThermalPaperWidth;
  deviceName: string;
  transportUsed: "serial-spp" | "serial-usb" | "ble-gatt" | "android-rawbt" | "browser-print" | null;
  usbVendorId?: number;
  usbProductId?: number;
  bluetoothServiceClassId?: string;
  bleDeviceId?: string;
  bleServiceUuid?: string;
  lastConnectedAt?: string;
};

export type PrinterCapabilities = {
  isAndroid: boolean;
  isChrome: boolean;
  supportsWebSerial: boolean;
  supportsWebBluetooth: boolean;
  supportsRawBtBridge: boolean;
  recommendedMode: PrinterTransportMode;
};

export type PrinterStoreSnapshot = {
  state: PrinterConnectionState;
  statusMessage: string;
  errorMessage: string | null;
  connectedLabel: string | null;
  activeTransport: "serial-spp" | "serial-usb" | "ble-gatt" | "android-rawbt" | null;
  isPrinting: boolean;
  config: SavedPrinterConfig;
  capabilities: PrinterCapabilities;
  lastPrintedKey: string | null;
  lastPrintedAt: number | null;
};

const STORAGE_KEY = "rashid-press:printer-config:v1";
const DEDUPE_STORAGE_KEY = "rashid-press:recent-prints:v1";
const DEFAULT_DUPLICATE_WINDOW_MS = 8000;

const DEFAULT_CONFIG: SavedPrinterConfig = {
  preferredMode: "auto",
  paperWidth: 80,
  deviceName: "POSPRO MP-300",
  transportUsed: null,
};

type SerialPortInfo = {
  usbVendorId?: number;
  usbProductId?: number;
  bluetoothServiceClassId?: string;
};

type SerialPortLike = {
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  getInfo(): SerialPortInfo;
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
};

type SerialNavigatorLike = {
  requestPort(options?: {
    filters?: Array<{ bluetoothServiceClassId?: string; usbVendorId?: number; usbProductId?: number }>;
    allowedBluetoothServiceClassIds?: string[];
  }): Promise<SerialPortLike>;
  getPorts(): Promise<SerialPortLike[]>;
};

type BluetoothCharacteristicLike = {
  uuid: string;
  properties: {
    write: boolean;
    writeWithoutResponse: boolean;
  };
  writeValue(value: BufferSource): Promise<void>;
  writeValueWithoutResponse?: (value: BufferSource) => Promise<void>;
};

type BluetoothGattServiceLike = {
  uuid: string;
  getCharacteristics(): Promise<BluetoothCharacteristicLike[]>;
};

type BluetoothGattServerLike = {
  connected: boolean;
  connect(): Promise<BluetoothGattServerLike>;
  disconnect(): void;
  getPrimaryServices(): Promise<BluetoothGattServiceLike[]>;
};

type BluetoothDeviceLike = {
  id: string;
  name?: string;
  gatt?: BluetoothGattServerLike;
  addEventListener?(type: string, listener: () => void): void;
};

type BluetoothNavigatorLike = {
  requestDevice(options: {
    acceptAllDevices?: boolean;
    filters?: Array<{ services?: string[]; namePrefix?: string }>;
    optionalServices?: string[];
  }): Promise<BluetoothDeviceLike>;
  getDevices?: () => Promise<BluetoothDeviceLike[]>;
};

function getSerialApi(): SerialNavigatorLike | null {
  if (typeof navigator === "undefined") return null;
  const nav = navigator as unknown as { serial?: SerialNavigatorLike };
  return nav.serial ?? null;
}

function getBluetoothApi(): BluetoothNavigatorLike | null {
  if (typeof navigator === "undefined") return null;
  const nav = navigator as unknown as { bluetooth?: BluetoothNavigatorLike };
  return nav.bluetooth ?? null;
}

export function detectPrinterCapabilities(userAgent?: string): PrinterCapabilities {
  const ua = userAgent ?? (typeof navigator !== "undefined" ? navigator.userAgent : "");
  const isAndroid = /Android/i.test(ua);
  const isChrome = /Chrome\//.test(ua) && !/Edg\//.test(ua);
  const supportsWebSerial = Boolean(getSerialApi());
  const supportsWebBluetooth = Boolean(getBluetoothApi());
  const supportsRawBtBridge = isAndroid;

  let recommendedMode: PrinterTransportMode = "browser-print";
  if (supportsWebSerial) {
    recommendedMode = "serial-spp";
  } else if (isAndroid) {
    recommendedMode = "android-rawbt";
  } else if (supportsWebBluetooth) {
    recommendedMode = "ble-gatt";
  }

  return {
    isAndroid,
    isChrome,
    supportsWebSerial,
    supportsWebBluetooth,
    supportsRawBtBridge,
    recommendedMode,
  };
}

export function loadSavedPrinterConfig(): SavedPrinterConfig {
  if (typeof window === "undefined") return DEFAULT_CONFIG;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<SavedPrinterConfig>;
    return {
      ...DEFAULT_CONFIG,
      ...parsed,
      paperWidth: parsed.paperWidth === 58 ? 58 : 80,
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function savePrinterConfig(config: SavedPrinterConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors in restricted browsing modes.
  }
}

export function clearSavedPrinterConfig(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function buildRawBtIntentUrl(bytes: Uint8Array): string {
  const b64 = bytesToBase64(bytes);
  return `intent:base64,${b64}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`;
}

export function buildRawBtDirectUrl(bytes: Uint8Array): string {
  return `rawbt:base64,${bytesToBase64(bytes)}`;
}

export function computePayloadFingerprint(bytes: Uint8Array): string {
  let hash = 2166136261;
  for (let i = 0; i < bytes.length; i += 1) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 16777619);
  }
  return `${bytes.length}:${(hash >>> 0).toString(16)}`;
}

const recentPrintTimestamps = new Map<string, number>();

export function checkDuplicatePrint(
  documentKey: string,
  fingerprint: string,
  windowMs = DEFAULT_DUPLICATE_WINDOW_MS,
  now = Date.now(),
): { isDuplicate: boolean; secondsAgo: number } {
  const compositeKey = `${documentKey}:${fingerprint}`;
  let lastTime = recentPrintTimestamps.get(compositeKey) ?? null;

  if (lastTime === null && typeof window !== "undefined") {
    try {
      const raw = window.sessionStorage.getItem(DEDUPE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, number>;
        if (typeof parsed[compositeKey] === "number") {
          lastTime = parsed[compositeKey];
        }
      }
    } catch {
      // Ignore sessionStorage errors.
    }
  }

  if (lastTime !== null && now - lastTime < windowMs) {
    return {
      isDuplicate: true,
      secondsAgo: Math.max(1, Math.round((now - lastTime) / 1000)),
    };
  }
  return { isDuplicate: false, secondsAgo: 0 };
}

export function recordCompletedPrint(
  documentKey: string,
  fingerprint: string,
  now = Date.now(),
): void {
  const compositeKey = `${documentKey}:${fingerprint}`;
  recentPrintTimestamps.set(compositeKey, now);

  if (typeof window !== "undefined") {
    try {
      const raw = window.sessionStorage.getItem(DEDUPE_STORAGE_KEY);
      const parsed: Record<string, number> = raw ? (JSON.parse(raw) as Record<string, number>) : {};
      parsed[compositeKey] = now;
      // Prune entries older than 5 minutes
      for (const [key, ts] of Object.entries(parsed)) {
        if (now - ts > 300_000) delete parsed[key];
      }
      window.sessionStorage.setItem(DEDUPE_STORAGE_KEY, JSON.stringify(parsed));
    } catch {
      // Ignore sessionStorage errors.
    }
  }
}

export function resetPrintDeduplicatorForTests(): void {
  recentPrintTimestamps.clear();
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.removeItem(DEDUPE_STORAGE_KEY);
    } catch {
      // Ignore.
    }
  }
}

let activeSerialPort: SerialPortLike | null = null;
let activeBleDevice: BluetoothDeviceLike | null = null;
let activeBleCharacteristic: BluetoothCharacteristicLike | null = null;

const listeners = new Set<() => void>();

let snapshot: PrinterStoreSnapshot = {
  state: "disconnected",
  statusMessage: "Not connected",
  errorMessage: null,
  connectedLabel: null,
  activeTransport: null,
  isPrinting: false,
  config: DEFAULT_CONFIG,
  capabilities: {
    isAndroid: false,
    isChrome: false,
    supportsWebSerial: false,
    supportsWebBluetooth: false,
    supportsRawBtBridge: false,
    recommendedMode: "browser-print",
  },
  lastPrintedKey: null,
  lastPrintedAt: null,
};

let initialized = false;

function emit(patch: Partial<PrinterStoreSnapshot>) {
  snapshot = { ...snapshot, ...patch };
  for (const listener of listeners) listener();
}

function ensureInitialized() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  const capabilities = detectPrinterCapabilities();
  const config = loadSavedPrinterConfig();
  const isBridgeMode =
    config.preferredMode === "android-rawbt" ||
    (config.preferredMode === "auto" && capabilities.isAndroid && !capabilities.supportsWebSerial);

  snapshot = {
    ...snapshot,
    capabilities,
    config,
    state: isBridgeMode ? "bridge-ready" : "disconnected",
    activeTransport: isBridgeMode ? "android-rawbt" : null,
    statusMessage: isBridgeMode
      ? "Android Print Bridge (RawBT) ready for Bluetooth SPP / USB printing"
      : "No direct printer connected",
  };
}

function subscribe(listener: () => void) {
  ensureInitialized();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): PrinterStoreSnapshot {
  ensureInitialized();
  return snapshot;
}

const SERVER_SNAPSHOT: PrinterStoreSnapshot = snapshot;

function getServerSnapshot(): PrinterStoreSnapshot {
  return SERVER_SNAPSHOT;
}

export function updatePrinterPreferences(partial: Partial<SavedPrinterConfig>): void {
  ensureInitialized();
  const nextConfig: SavedPrinterConfig = { ...snapshot.config, ...partial };
  savePrinterConfig(nextConfig);

  const isBridgeMode =
    nextConfig.preferredMode === "android-rawbt" ||
    (nextConfig.preferredMode === "auto" && snapshot.capabilities.isAndroid && !snapshot.capabilities.supportsWebSerial);

  if (!activeSerialPort && !activeBleCharacteristic) {
    emit({
      config: nextConfig,
      state: isBridgeMode ? "bridge-ready" : "disconnected",
      activeTransport: isBridgeMode ? "android-rawbt" : null,
      statusMessage: isBridgeMode
        ? "Android Print Bridge (RawBT) ready for Bluetooth SPP / USB printing"
        : "No direct printer connected",
      errorMessage: null,
    });
  } else {
    emit({ config: nextConfig });
  }
}

async function openSerialPort(port: SerialPortLike, transport: "serial-spp" | "serial-usb", label: string) {
  if (!port.writable) {
    await port.open({ baudRate: 9600 });
  }
  activeSerialPort = port;
  activeBleDevice = null;
  activeBleCharacteristic = null;

  const info = port.getInfo();
  const nextConfig: SavedPrinterConfig = {
    ...snapshot.config,
    preferredMode: transport,
    transportUsed: transport,
    deviceName: label,
    usbVendorId: info.usbVendorId,
    usbProductId: info.usbProductId,
    bluetoothServiceClassId: info.bluetoothServiceClassId,
    lastConnectedAt: new Date().toISOString(),
  };
  savePrinterConfig(nextConfig);
  emit({
    state: "connected",
    activeTransport: transport,
    connectedLabel: label,
    statusMessage: `Connected (${transport === "serial-spp" ? "Bluetooth SPP" : "USB Serial"})`,
    errorMessage: null,
    config: nextConfig,
  });
}

export async function connectSerialBluetoothPrinter(): Promise<void> {
  ensureInitialized();
  const serial = getSerialApi();
  if (!serial) {
    emit({
      state: snapshot.capabilities.isAndroid ? "bridge-ready" : "error",
      errorMessage: snapshot.capabilities.isAndroid
        ? "Android Chrome does not support direct Web Serial Bluetooth SPP. Use the Android Print Bridge (RawBT) mode below."
        : "Web Serial API is not available in this browser.",
    });
    return;
  }

  emit({ state: "connecting", statusMessage: "Waiting for Bluetooth SPP printer selection...", errorMessage: null });
  try {
    const port = await serial.requestPort({
      filters: [{ bluetoothServiceClassId: BLUETOOTH_SPP_UUID }],
      allowedBluetoothServiceClassIds: [BLUETOOTH_SPP_UUID],
    });
    await openSerialPort(port, "serial-spp", snapshot.config.deviceName || "POSPRO MP-300 (Bluetooth SPP)");
  } catch (error) {
    const message = error instanceof Error ? error.message : "Bluetooth serial connection cancelled or failed.";
    emit({
      state: "error",
      statusMessage: "Connection failed",
      errorMessage: message,
    });
  }
}

export async function connectUsbSerialPrinter(): Promise<void> {
  ensureInitialized();
  const serial = getSerialApi();
  if (!serial) {
    emit({
      state: snapshot.capabilities.isAndroid ? "bridge-ready" : "error",
      errorMessage: snapshot.capabilities.isAndroid
        ? "Android Chrome does not support Web Serial USB ports directly. Use Android Print Bridge (RawBT) or System Print."
        : "Web Serial API is not available in this browser.",
    });
    return;
  }

  emit({ state: "connecting", statusMessage: "Waiting for USB thermal printer selection...", errorMessage: null });
  try {
    const port = await serial.requestPort();
    await openSerialPort(port, "serial-usb", snapshot.config.deviceName || "POSPRO MP-300 (USB)");
  } catch (error) {
    const message = error instanceof Error ? error.message : "USB serial connection cancelled or failed.";
    emit({
      state: "error",
      statusMessage: "Connection failed",
      errorMessage: message,
    });
  }
}

async function connectBleDeviceGatt(device: BluetoothDeviceLike, serviceUuid?: string) {
  if (!device.gatt) {
    throw new Error("Selected Bluetooth device does not expose a BLE GATT server.");
  }
  const server = await device.gatt.connect();
  const services = await server.getPrimaryServices();
  let writableChar: BluetoothCharacteristicLike | null = null;
  let matchedServiceUuid = serviceUuid || "";

  for (const service of services) {
    if (serviceUuid && service.uuid.toLowerCase() !== serviceUuid.toLowerCase()) continue;
    const chars = await service.getCharacteristics();
    const candidate = chars.find((c) => c.properties.writeWithoutResponse || c.properties.write);
    if (candidate) {
      writableChar = candidate;
      matchedServiceUuid = service.uuid;
      break;
    }
  }

  if (!writableChar) {
    server.disconnect();
    throw new Error(
      "No writable BLE GATT characteristic found. If your POSPRO MP-300 uses Classic Bluetooth SPP, select Android Print Bridge (RawBT) on Android Chrome or Bluetooth SPP on Desktop Chrome.",
    );
  }

  activeBleDevice = device;
  activeBleCharacteristic = writableChar;
  activeSerialPort = null;

  device.addEventListener?.("gattserverdisconnected", () => {
    activeBleCharacteristic = null;
    emit({
      state: "disconnected",
      activeTransport: null,
      connectedLabel: null,
      statusMessage: "Bluetooth BLE printer disconnected",
    });
  });

  const label = device.name || snapshot.config.deviceName || "BLE Thermal Printer";
  const nextConfig: SavedPrinterConfig = {
    ...snapshot.config,
    preferredMode: "ble-gatt",
    transportUsed: "ble-gatt",
    deviceName: label,
    bleDeviceId: device.id,
    bleServiceUuid: matchedServiceUuid,
    lastConnectedAt: new Date().toISOString(),
  };
  savePrinterConfig(nextConfig);
  emit({
    state: "connected",
    activeTransport: "ble-gatt",
    connectedLabel: label,
    statusMessage: `Connected via BLE GATT (${label})`,
    errorMessage: null,
    config: nextConfig,
  });
}

export async function connectBlePrinter(customServiceUuid?: string): Promise<void> {
  ensureInitialized();
  const bluetooth = getBluetoothApi();
  if (!bluetooth) {
    emit({
      state: "error",
      statusMessage: "Web Bluetooth unavailable",
      errorMessage: "Web Bluetooth API is not supported in this browser.",
    });
    return;
  }

  const trimmedUuid = customServiceUuid?.trim() || snapshot.config.bleServiceUuid?.trim() || "";
  if (!trimmedUuid) {
    emit({
      state: "error",
      statusMessage: "BLE Service UUID required",
      errorMessage:
        "Enter your printer's documented BLE GATT Service UUID (from the vendor BLE manual) to pair over Web Bluetooth BLE, or use Bluetooth SPP / Android Print Bridge (RawBT) for standard Classic Bluetooth.",
    });
    return;
  }

  emit({ state: "connecting", statusMessage: "Scanning for BLE thermal printer...", errorMessage: null });
  try {
    const device = await bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: [trimmedUuid],
    });
    await connectBleDeviceGatt(device, trimmedUuid);
  } catch (error) {
    const message = error instanceof Error ? error.message : "BLE Bluetooth connection cancelled or failed.";
    emit({
      state: "error",
      statusMessage: "BLE connection failed",
      errorMessage: message,
    });
  }
}

export async function disconnectPrinter(): Promise<void> {
  ensureInitialized();
  try {
    if (activeSerialPort) {
      await activeSerialPort.close();
    }
  } catch {
    // Port may already be closed.
  }
  try {
    if (activeBleDevice?.gatt?.connected) {
      activeBleDevice.gatt.disconnect();
    }
  } catch {
    // Ignore GATT disconnect errors.
  }
  activeSerialPort = null;
  activeBleDevice = null;
  activeBleCharacteristic = null;

  const isBridgeMode =
    snapshot.config.preferredMode === "android-rawbt" ||
    (snapshot.config.preferredMode === "auto" &&
      snapshot.capabilities.isAndroid &&
      !snapshot.capabilities.supportsWebSerial);

  emit({
    state: isBridgeMode ? "bridge-ready" : "disconnected",
    activeTransport: isBridgeMode ? "android-rawbt" : null,
    connectedLabel: null,
    statusMessage: isBridgeMode
      ? "Direct port closed — Android Print Bridge (RawBT) ready"
      : "Printer disconnected",
    errorMessage: null,
  });
}

export async function reconnectSavedPrinter(): Promise<boolean> {
  ensureInitialized();
  const cfg = snapshot.config;

  if (cfg.preferredMode === "android-rawbt" || (cfg.preferredMode === "auto" && snapshot.capabilities.isAndroid && !snapshot.capabilities.supportsWebSerial)) {
    emit({
      state: "bridge-ready",
      activeTransport: "android-rawbt",
      statusMessage: "Android Print Bridge (RawBT) ready",
      errorMessage: null,
    });
    return true;
  }

  emit({ state: "reconnecting", statusMessage: "Checking permitted printers...", errorMessage: null });

  const serial = getSerialApi();
  if (serial && (cfg.transportUsed === "serial-spp" || cfg.transportUsed === "serial-usb" || cfg.preferredMode === "serial-spp" || cfg.preferredMode === "serial-usb")) {
    try {
      const ports = await serial.getPorts();
      const matched = ports.find((p) => {
        const info = p.getInfo();
        if (cfg.bluetoothServiceClassId && info.bluetoothServiceClassId === cfg.bluetoothServiceClassId) return true;
        if (cfg.usbVendorId && info.usbVendorId === cfg.usbVendorId && info.usbProductId === cfg.usbProductId) return true;
        return false;
      }) ?? ports[0];

      if (matched) {
        const transport = matched.getInfo().bluetoothServiceClassId ? "serial-spp" : "serial-usb";
        await openSerialPort(matched, transport, cfg.deviceName || "POSPRO MP-300");
        return true;
      }
    } catch (error) {
      emit({
        state: "error",
        statusMessage: "Reconnect failed",
        errorMessage: error instanceof Error ? error.message : "Unable to reopen saved serial printer.",
      });
      return false;
    }
  }

  const bluetooth = getBluetoothApi();
  if (bluetooth?.getDevices && cfg.bleDeviceId && cfg.bleServiceUuid) {
    try {
      const devices = await bluetooth.getDevices();
      const matched = devices.find((d) => d.id === cfg.bleDeviceId);
      if (matched) {
        await connectBleDeviceGatt(matched, cfg.bleServiceUuid);
        return true;
      }
    } catch (error) {
      emit({
        state: "error",
        statusMessage: "BLE reconnect failed",
        errorMessage: error instanceof Error ? error.message : "Unable to reconnect BLE printer.",
      });
      return false;
    }
  }

  emit({
    state: "disconnected",
    statusMessage: "No previously permitted printer available. Tap Connect Printer.",
    errorMessage: null,
  });
  return false;
}

async function writeSerialBytes(port: SerialPortLike, bytes: Uint8Array): Promise<void> {
  if (!port.writable) {
    await port.open({ baudRate: 9600 });
  }
  if (!port.writable) {
    throw new Error("Serial printer port is not writable.");
  }
  const writer = port.writable.getWriter();
  try {
    const chunkSize = 512;
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      await writer.write(bytes.subarray(offset, offset + chunkSize));
    }
  } finally {
    writer.releaseLock();
  }
}

async function writeBleBytes(char: BluetoothCharacteristicLike, bytes: Uint8Array): Promise<void> {
  const chunkSize = 100;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const slice = bytes.slice(offset, offset + chunkSize);
    if (char.properties.writeWithoutResponse && char.writeValueWithoutResponse) {
      await char.writeValueWithoutResponse(slice);
    } else {
      await char.writeValue(slice);
    }
    if (offset + chunkSize < bytes.length) {
      await new Promise((resolve) => window.setTimeout(resolve, 15));
    }
  }
}

export type PrintDispatchResult =
  | { ok: true; method: "serial-spp" | "serial-usb" | "ble-gatt" | "android-rawbt" }
  | { ok: false; reason: "duplicate" | "busy" | "unsupported" | "error"; message: string; secondsAgo?: number };

/**
 * Dispatches ESC/POS bytes to an active Bluetooth/USB printer or synchronously via the
 * Android RawBT printer bridge intent. Enforces in-flight lock and duplicate print prevention.
 */
export async function dispatchEscPosPrint(options: {
  documentKey: string;
  bytes: Uint8Array;
  allowDuplicate?: boolean;
  useRawBtDirectScheme?: boolean;
}): Promise<PrintDispatchResult> {
  ensureInitialized();
  if (snapshot.isPrinting) {
    return { ok: false, reason: "busy", message: "A print job is already in progress." };
  }

  const fingerprint = computePayloadFingerprint(options.bytes);
  if (!options.allowDuplicate) {
    const dup = checkDuplicatePrint(options.documentKey, fingerprint);
    if (dup.isDuplicate) {
      return {
        ok: false,
        reason: "duplicate",
        secondsAgo: dup.secondsAgo,
        message: `This receipt was already sent to the printer ${dup.secondsAgo}s ago. Confirm to print another copy.`,
      };
    }
  }

  // Direct active connection (Web Serial SPP / USB or BLE GATT)
  if (activeSerialPort) {
    emit({ isPrinting: true, errorMessage: null });
    try {
      await writeSerialBytes(activeSerialPort, options.bytes);
      recordCompletedPrint(options.documentKey, fingerprint);
      const method = snapshot.activeTransport === "serial-usb" ? "serial-usb" : "serial-spp";
      emit({
        isPrinting: false,
        state: "connected",
        statusMessage: "Receipt sent to thermal printer",
        lastPrintedKey: options.documentKey,
        lastPrintedAt: Date.now(),
      });
      return { ok: true, method };
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Failed writing to serial printer.";
      emit({ isPrinting: false, state: "error", errorMessage: msg, statusMessage: "Print failed" });
      return { ok: false, reason: "error", message: msg };
    }
  }

  if (activeBleCharacteristic) {
    emit({ isPrinting: true, errorMessage: null });
    try {
      await writeBleBytes(activeBleCharacteristic, options.bytes);
      recordCompletedPrint(options.documentKey, fingerprint);
      emit({
        isPrinting: false,
        state: "connected",
        statusMessage: "Receipt sent to BLE printer",
        lastPrintedKey: options.documentKey,
        lastPrintedAt: Date.now(),
      });
      return { ok: true, method: "ble-gatt" };
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Failed writing to BLE printer.";
      emit({ isPrinting: false, state: "error", errorMessage: msg, statusMessage: "Print failed" });
      return { ok: false, reason: "error", message: msg };
    }
  }

  // Android RawBT Bridge fallback (must execute synchronously inside user click gesture)
  const shouldUseRawBt =
    snapshot.config.preferredMode === "android-rawbt" ||
    (snapshot.config.preferredMode === "auto" && snapshot.capabilities.isAndroid);

  if (shouldUseRawBt) {
    const url = options.useRawBtDirectScheme
      ? buildRawBtDirectUrl(options.bytes)
      : buildRawBtIntentUrl(options.bytes);
    recordCompletedPrint(options.documentKey, fingerprint);
    emit({
      state: "bridge-ready",
      activeTransport: "android-rawbt",
      statusMessage: "Sent to Android RawBT Print Bridge",
      errorMessage: null,
      lastPrintedKey: options.documentKey,
      lastPrintedAt: Date.now(),
    });
    window.location.href = url;
    return { ok: true, method: "android-rawbt" };
  }

  return {
    ok: false,
    reason: "unsupported",
    message:
      "No thermal printer is connected. Connect a Bluetooth/USB printer in Settings, or use Browser Print (80mm / 58mm / A4).",
  };
}

export function useThermalPrinter() {
  const store = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    ensureInitialized();
  }, []);

  return {
    ...store,
    connectSerialBluetooth: connectSerialBluetoothPrinter,
    connectUsbSerial: connectUsbSerialPrinter,
    connectBle: connectBlePrinter,
    disconnect: disconnectPrinter,
    reconnect: reconnectSavedPrinter,
    updatePreferences: updatePrinterPreferences,
    dispatchPrint: dispatchEscPosPrint,
    forgetPrinter: () => {
      clearSavedPrinterConfig();
      void disconnectPrinter();
      emit({ config: DEFAULT_CONFIG, statusMessage: "Saved printer cleared" });
    },
  };
}
