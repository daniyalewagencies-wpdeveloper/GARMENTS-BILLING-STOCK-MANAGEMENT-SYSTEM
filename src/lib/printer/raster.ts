export type EscPosRasterResult = {
  bytes: Uint8Array;
  widthDots: number;
  heightDots: number;
  widthBytes: number;
};

/**
 * Converts RGBA pixel data into a standard ESC/POS `GS v 0` (1D 76 30) monochrome raster command.
 * Transparent pixels are composited onto white so alpha PNG artwork never prints solid black.
 */
export function rgbaToEscPosRaster(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
  threshold = 175,
): EscPosRasterResult {
  if (width <= 0 || height <= 0) {
    throw new Error("Raster image dimensions must be positive.");
  }
  if (rgba.length < width * height * 4) {
    throw new Error("RGBA buffer is smaller than width * height * 4.");
  }

  const widthBytes = Math.ceil(width / 8);
  const dataLength = widthBytes * height;
  const output = new Uint8Array(8 + dataLength);

  // GS v 0 m xL xH yL yH
  output[0] = 0x1d;
  output[1] = 0x76;
  output[2] = 0x30;
  output[3] = 0x00; // Normal mode
  output[4] = widthBytes & 0xff;
  output[5] = (widthBytes >> 8) & 0xff;
  output[6] = height & 0xff;
  output[7] = (height >> 8) & 0xff;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = (y * width + x) * 4;
      const alpha = rgba[idx + 3] / 255;
      // Alpha-composite onto white background (#FFFFFF)
      const r = Math.round(rgba[idx] * alpha + 255 * (1 - alpha));
      const g = Math.round(rgba[idx + 1] * alpha + 255 * (1 - alpha));
      const b = Math.round(rgba[idx + 2] * alpha + 255 * (1 - alpha));
      const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
      if (luminance < threshold) {
        const byteIndex = 8 + y * widthBytes + Math.floor(x / 8);
        const bit = 7 - (x % 8);
        output[byteIndex] |= 1 << bit;
      }
    }
  }

  return {
    bytes: output,
    widthDots: width,
    heightDots: height,
    widthBytes,
  };
}

const rasterCache = new Map<string, Uint8Array>();

export function getCachedMonochromeLogoRaster(
  src = "/branding/rashid-press-logo.png",
  maxWidthDots = 280,
): Uint8Array | null {
  return rasterCache.get(`${src}:${maxWidthDots}`) ?? null;
}

/**
 * Loads the Rashid Press PNG artwork in the browser, renders it onto an offscreen canvas
 * sized cleanly for 80mm (576 dots) or 58mm (384 dots) thermal paper, and returns ESC/POS GS v 0 bytes.
 */
export async function loadMonochromeLogoRaster(
  src = "/branding/rashid-press-logo.png",
  maxWidthDots = 280,
): Promise<Uint8Array | null> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return null;
  }
  const cacheKey = `${src}:${maxWidthDots}`;
  const cached = rasterCache.get(cacheKey);
  if (cached) return cached;

  const img = new Image();
  img.crossOrigin = "anonymous";

  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Unable to load Rashid Press logo for thermal printing."));
    img.src = src;
  });

  const naturalWidth = img.naturalWidth || 300;
  const naturalHeight = img.naturalHeight || 200;
  const rawTargetWidth = Math.min(maxWidthDots, naturalWidth);
  const targetWidth = Math.max(8, Math.floor(rawTargetWidth / 8) * 8);
  const targetHeight = Math.max(8, Math.round((naturalHeight / naturalWidth) * targetWidth));

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const imageData = ctx.getImageData(0, 0, targetWidth, targetHeight);
  const raster = rgbaToEscPosRaster(imageData.data, targetWidth, targetHeight, 175).bytes;
  rasterCache.set(cacheKey, raster);
  return raster;
}
