import * as ImageManipulator from 'expo-image-manipulator';
import UPNG from 'upng-js';

export type EnhancePreset = 'original' | 'magic' | 'bw';

const MAX_WIDTH = 1400;

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/** Rotates an image by 90° clockwise (or given degrees). Returns a new JPEG file URI. */
export async function rotateImage(uri: string, degrees = 90): Promise<string> {
  const result = await ImageManipulator.manipulateAsync(uri, [{ rotate: degrees }], {
    compress: 0.92,
    format: ImageManipulator.SaveFormat.JPEG,
  });
  return result.uri;
}

function percentile(hist: Uint32Array, total: number, p: number): number {
  const target = total * p;
  let acc = 0;
  for (let i = 0; i < 256; i += 1) {
    acc += hist[i];
    if (acc >= target) return i;
  }
  return 255;
}

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

function processPixels(rgba: Uint8Array, preset: Exclude<EnhancePreset, 'original'>): void {
  const pixelCount = rgba.length / 4;
  const hist = new Uint32Array(256);
  for (let i = 0; i < rgba.length; i += 4) {
    hist[(rgba[i] * 77 + rgba[i + 1] * 150 + rgba[i + 2] * 29) >> 8] += 1;
  }

  // Auto-levels: paper background -> white, ink -> dark.
  const lo = percentile(hist, pixelCount, preset === 'bw' ? 0.03 : 0.01);
  const hi = Math.max(lo + 1, percentile(hist, pixelCount, preset === 'bw' ? 0.6 : 0.92));
  const scale = 255 / (hi - lo);

  // Lookup table for per-channel tone curve.
  const lut = new Uint8Array(256);
  for (let v = 0; v < 256; v += 1) {
    const s = Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
    const contrast = preset === 'bw' ? 1.5 : 1.2;
    lut[v] = clamp255(((s - 0.5) * contrast + 0.5) * 255);
  }

  for (let i = 0; i < rgba.length; i += 4) {
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    if (preset === 'bw') {
      const gray = lut[(r * 77 + g * 150 + b * 29) >> 8];
      rgba[i] = gray;
      rgba[i + 1] = gray;
      rgba[i + 2] = gray;
    } else {
      const sr = clamp255((r - lo) * scale);
      const sg = clamp255((g - lo) * scale);
      const sb = clamp255((b - lo) * scale);
      const lum = (sr * 77 + sg * 150 + sb * 29) / 256;
      const sat = 1.18;
      rgba[i] = lut[clamp255(lum + (sr - lum) * sat) | 0];
      rgba[i + 1] = lut[clamp255(lum + (sg - lum) * sat) | 0];
      rgba[i + 2] = lut[clamp255(lum + (sb - lum) * sat) | 0];
    }
    rgba[i + 3] = 255;
  }
}

/**
 * Applies a document-enhance preset using pure-JS pixel processing (no extra native module
 * beyond expo-image-manipulator, so it works in Expo Go and release APKs).
 * Returns a JPEG file URI. `original` just normalizes size/format.
 */
export async function enhanceImage(uri: string, preset: EnhancePreset): Promise<string> {
  const probe = await ImageManipulator.manipulateAsync(uri, [], {});
  const resizeActions: ImageManipulator.Action[] =
    probe.width > MAX_WIDTH ? [{ resize: { width: MAX_WIDTH } }] : [];

  if (preset === 'original') {
    const out = await ImageManipulator.manipulateAsync(uri, resizeActions, {
      compress: 0.9,
      format: ImageManipulator.SaveFormat.JPEG,
    });
    return out.uri;
  }

  const png = await ImageManipulator.manipulateAsync(uri, resizeActions, {
    format: ImageManipulator.SaveFormat.PNG,
    base64: true,
  });
  if (!png.base64) {
    throw new Error('Could not read image pixels for enhancement.');
  }

  const bytes = base64ToBytes(png.base64);
  const decoded = UPNG.decode(bytes.buffer as ArrayBuffer);
  const rgba = new Uint8Array(UPNG.toRGBA8(decoded)[0]);
  processPixels(rgba, preset);
  const encoded = new Uint8Array(
    UPNG.encode([rgba.buffer as ArrayBuffer], decoded.width, decoded.height, 0)
  );

  const out = await ImageManipulator.manipulateAsync(
    `data:image/png;base64,${bytesToBase64(encoded)}`,
    [],
    { compress: 0.88, format: ImageManipulator.SaveFormat.JPEG }
  );
  return out.uri;
}
