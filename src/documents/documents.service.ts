import { BadRequestException, Injectable } from '@nestjs/common';
import { runPcdPipeline } from './pcd.pipeline';
import { OcrService, OcrResult } from './ocr.service';
import { SCAN_RESULT_LIMITS, SCAN_STEPS } from './scan-document.dto';

export interface DocumentScanResult {
  fileName: string;
  mimeType: string;
  bytes: number;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  brightness: number;
  contrast: number;
  sharpness: number;
  textCoverage: number;
  otsuThreshold: number;
  qualityLabel: string;
  detectedCategory: string;
  pcdSteps: string[];
  summary: string;
  text: string;
  ocr: {
    ok: boolean;
    status: OcrResult['status'];
    confidence: number;
    language: string;
    durationMs: number;
    message?: string;
  };
  previewBase64: string;
  binaryBase64: string;
  processedAt: string;
}

@Injectable()
export class DocumentsService {
  constructor(private readonly ocr: OcrService) {}

  async scan(
    file: { buffer: Buffer; originalname: string; mimetype: string },
    opts: { lang?: string; preprocess?: string; category?: string },
  ): Promise<DocumentScanResult> {
    if (!file?.buffer?.length) {
      throw new BadRequestException('Berkas kosong atau tidak terkirim.');
    }
    if (file.buffer.length > SCAN_RESULT_LIMITS.maxFileBytes) {
      throw new BadRequestException(`Ukuran berkas melebihi ${Math.round(SCAN_RESULT_LIMITS.maxFileBytes / (1024 * 1024))} MB.`);
    }

    const preprocess = (opts.preprocess ?? 'true').toLowerCase() !== 'false';
    const pcd = await runPcdPipeline(file.buffer);

    const ocrImage = preprocess ? pcd.binaryPng : file.buffer;
    const ocr = await this.ocr.recognize(ocrImage, opts.lang ?? 'ind');

    const text = ocr.text.slice(0, SCAN_RESULT_LIMITS.maxTextLength);
    const detectedCategory = detectCategory(file.originalname, text, pcd.textCoverage, pcd.metrics.contrast);

    return {
      fileName: file.originalname,
      mimeType: file.mimetype,
      bytes: file.buffer.length,
      width: pcd.width,
      height: pcd.height,
      originalWidth: pcd.originalWidth,
      originalHeight: pcd.originalHeight,
      brightness: round(pcd.metrics.brightness),
      contrast: round(pcd.metrics.contrast),
      sharpness: round(pcd.metrics.sharpness),
      textCoverage: round(pcd.textCoverage),
      otsuThreshold: pcd.otsuThreshold,
      qualityLabel: pcd.qualityLabel,
      detectedCategory,
      pcdSteps: [...SCAN_STEPS],
      summary: pcd.summary,
      text,
      ocr: {
        ok: ocr.ok,
        status: ocr.status,
        confidence: ocr.confidence,
        language: ocr.language,
        durationMs: ocr.durationMs,
        message: ocr.message,
      },
      previewBase64: pcd.previewJpeg.toString('base64'),
      binaryBase64: pcd.binaryPng.toString('base64'),
      processedAt: new Date().toISOString(),
    };
  }
}

function round(v: number): number {
  return Math.round(v * 1000) / 1000;
}

export function detectCategory(
  fileName: string,
  text: string,
  textCoverage: number,
  contrast: number,
): string {
  const name = (fileName || '').toLowerCase();
  const body = (text || '').toLowerCase();
  if (/ktp|identitas|\bnik\b/.test(name) || /kartu tanda penduduk|nik\s/.test(body)) {
    return 'Identitas/KTP';
  }
  if (/transfer|bukti bayar|struk|invoice/.test(name) || /transfer|total pembayaran|rp\s?\d/.test(body)) {
    return 'Bukti transaksi/pembayaran';
  }
  if (/somasi|surat|pemberitahuan/.test(name) || /somasi|surat peringatan/.test(body)) {
    return 'Surat/somasi';
  }
  if (/chat|screenshot|whatsapp/.test(name) || /whatsapp|terkirim|dibaca/.test(body)) {
    return 'Screenshot percakapan';
  }
  if (textCoverage > 0.55 && contrast > 0.18) return 'Dokumen teks/cetakan';
  return 'Dokumen pendukung kasus';
}
