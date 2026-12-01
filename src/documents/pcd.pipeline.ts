import sharp from 'sharp';

export interface ImageMetrics {
  brightness: number;
  contrast: number;
  sharpness: number;
}

export interface PcdResult {
  binaryPng: Buffer;
  previewJpeg: Buffer;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  metrics: ImageMetrics;
  textCoverage: number;
  otsuThreshold: number;
  qualityLabel: string;
  summary: string;
}

export const PCD_STEPS = [
  'Resize & normalisasi ukuran',
  'Grayscale',
  'Gaussian blur (reduksi noise)',
  'Penyesuaian kontras/brightness',
  'Threshold Otsu',
  'Binarisasi dokumen',
  'Sharpening/penajaman',
] as const;

const MAX_SIDE = 1400;

export async function runPcdPipeline(input: Buffer): Promise<PcdResult> {
  const meta = await sharp(input).metadata();
  const originalWidth = meta.width ?? 0;
  const originalHeight = meta.height ?? 0;

  const pre = await sharp(input)
    .rotate()
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true })
    .grayscale()
    .blur(1)
    .normalise()
    .linear(1.25, -18)
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { data, info } = pre;
  const gray = new Uint8Array(info.width * info.height);
  for (let i = 0; i < gray.length; i++) gray[i] = data[i * info.channels];

  const threshold = otsuThreshold(gray);

  const binary = new Uint8Array(gray.length);
  for (let i = 0; i < gray.length; i++) binary[i] = gray[i] > threshold ? 255 : 0;

  const sharpened = sharpen3x3(binary, info.width, info.height);

  const binaryPng = await sharp(Buffer.from(sharpened), {
    raw: { width: info.width, height: info.height, channels: 1 },
  }).png().toBuffer();

  const previewJpeg = await sharp(input)
    .rotate()
    .resize({ width: 900, height: 900, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 88 })
    .toBuffer();

  const metrics = imageMetrics(gray);
  const textCoverage = textCoverageRatio(binary);
  const quality = qualityLabel(metrics, textCoverage);
  const summary = buildSummary(metrics, textCoverage, quality);

  return {
    binaryPng,
    previewJpeg,
    width: info.width,
    height: info.height,
    originalWidth,
    originalHeight,
    metrics,
    textCoverage,
    otsuThreshold: threshold,
    qualityLabel: quality,
    summary,
  };
}

export function otsuThreshold(gray: Uint8Array): number {
  const hist = new Array<number>(256).fill(0);
  for (let i = 0; i < gray.length; i++) hist[gray[i]]++;
  const total = gray.length;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sumB = 0;
  let wB = 0;
  let maxVar = -1;
  let threshold = 128;
  for (let i = 0; i < 256; i++) {
    wB += hist[i];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;
    sumB += i * hist[i];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > maxVar) {
      maxVar = between;
      threshold = i;
    }
  }
  return threshold;
}

export function sharpen3x3(src: Uint8Array, w: number, h: number): Uint8Array {
  const out = new Uint8Array(src.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
        out[i] = src[i];
        continue;
      }
      const v = 5 * src[i] - src[i - 1] - src[i + 1] - src[i - w] - src[i + w];
      out[i] = v < 0 ? 0 : v > 255 ? 255 : v;
    }
  }
  return out;
}

export function imageMetrics(gray: Uint8Array): ImageMetrics {
  let sum = 0;
  let sumSq = 0;
  const n = gray.length;
  for (let i = 0; i < n; i++) {
    sum += gray[i];
    sumSq += gray[i] * gray[i];
  }
  const mean = n === 0 ? 0 : sum / n;
  const variance = n === 0 ? 0 : sumSq / n - mean * mean;
  const contrast = Math.sqrt(Math.max(0, variance)) / 255;
  return {
    brightness: clamp01(mean / 255),
    contrast: clamp01(contrast),
    sharpness: clamp01(laplacianMean(gray) / 255),
  };
}

function laplacianMean(gray: Uint8Array): number {
  const w = Math.round(Math.sqrt(gray.length));
  if (w * w !== gray.length) return 0;
  let lap = 0;
  let c = 0;
  for (let y = 1; y < w - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const v = Math.abs(4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - w] - gray[i + w]);
      lap += v;
      c++;
    }
  }
  return c === 0 ? 0 : lap / c;
}

export function textCoverageRatio(binary: Uint8Array): number {
  let dark = 0;
  for (let i = 0; i < binary.length; i++) if (binary[i] < 128) dark++;
  const ratio = binary.length === 0 ? 0 : dark / binary.length;
  const centered = 1 - Math.abs(ratio - 0.12) / 0.25;
  return clamp01(centered);
}

export function qualityLabel(m: ImageMetrics, textCoverage: number): string {
  const score = m.contrast * 0.35 + m.sharpness * 0.35 + clamp01(1 - Math.abs(m.brightness - 0.62)) * 0.15 + textCoverage * 0.15;
  if (score >= 0.62) return 'Baik untuk analisis';
  if (score >= 0.42) return 'Cukup, bisa ditingkatkan';
  return 'Perlu foto ulang lebih jelas';
}

function buildSummary(m: ImageMetrics, textCoverage: number, quality: string): string {
  const tips: string[] = [];
  if (m.brightness < 0.35) tips.push('pencahayaan kurang');
  if (m.brightness > 0.82) tips.push('terlalu terang/overexposed');
  if (m.contrast < 0.16) tips.push('kontras rendah');
  if (m.sharpness < 0.06) tips.push('gambar agak blur');
  const tipText = tips.length === 0 ? 'Kualitas visual cukup stabil untuk pratinjau.' : `Saran: ${tips.join(', ')}.`;
  return `Hasil PCD: ${quality}. Cakupan area gelap/teks terestimasi ${(textCoverage * 100).toFixed(0)}%. ${tipText}`;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
