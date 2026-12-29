import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createWorker, Worker } from 'tesseract.js';

export interface OcrResult {
  ok: boolean;
  text: string;
  confidence: number;
  status: 'ok' | 'disabled' | 'error' | 'no_text';
  message?: string;
  language: string;
  durationMs: number;
  attempts?: string[];
}

@Injectable()
export class OcrService {
  private readonly logger = new Logger(OcrService.name);

  constructor(private readonly config: ConfigService) {}

  get enabled(): boolean {
    return (this.config.get<string>('OCR_ENABLED') ?? 'true').toLowerCase() !== 'false';
  }

  async recognize(image: Buffer, lang = 'ind'): Promise<OcrResult> {
    const started = Date.now();
    const attempts: string[] = [];
    const requested = (lang || 'ind').trim().slice(0, 30) || 'ind';

    const tessdataPath = this.config.get<string>('TESSERACT_TESSDATA_PATH') ?? this.config.get<string>('TESSERACT_LANG_PATH');
    const workerPath = this.config.get<string>('TESSERACT_WORKER_PATH');
    const corePath = this.config.get<string>('TESSERACT_CORE_PATH');

    if (!this.enabled) {
      return { ok: false, text: '', confidence: 0, status: 'disabled', message: 'OCR dinonaktifkan (OCR_ENABLED=false).', language: requested, durationMs: 0 };
    }

    // tesseract.js v7 hanya menerima langPath sebagai URL, bukan path filesystem lokal.
    // Jika user memberikan path lokal, gunakan default URL (unduh dari jaringan).
    const isUrl = tessdataPath && (tessdataPath.startsWith('http://') || tessdataPath.startsWith('https://'));
    const workerOpts: any = {
      logger: () => undefined,
    };
    if (workerPath) workerOpts.workerPath = workerPath;
    if (corePath) workerOpts.corePath = corePath;
    if (isUrl) {
      workerOpts.langPath = tessdataPath;
    }

    const tryLang = async (l: string): Promise<OcrResult | null> => {
      attempts.push(l);
      let worker: Worker | null = null;
      try {
        worker = await createWorker(l, 1, workerOpts);
        const { data } = await worker.recognize(image);
        const text = (data.text ?? '').trim();
        const confidence = Math.round((data.confidence ?? 0) * 100) / 100;
        if (text.length > 0) {
          return { ok: true, text, confidence, status: 'ok', language: l, durationMs: Date.now() - started, attempts };
        }
        return { ok: false, text: '', confidence, status: 'no_text', message: `Tidak ada teks yang terbaca (bahasa ${l}).`, language: l, durationMs: Date.now() - started, attempts };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        this.logger.warn(`OCR gagal (${l}): ${msg}`);
        return null;
      } finally {
        try { await worker?.terminate(); } catch { /* ignore */ }
      }
    };

    // Ulangi bahasa yang diminta terlebih dahulu, lalu fallback ke bahasa lain.
    const fallbackOrder: string[] = [];
    if (requested !== 'ind') fallbackOrder.push('ind');
    if (requested !== 'eng') fallbackOrder.push('eng');
    if (requested !== 'ind+eng') fallbackOrder.push('ind+eng');

    const candidates: string[] = [requested, ...fallbackOrder];

    let lastNoText: OcrResult | null = null;
    for (const l of candidates) {
      const res = await tryLang(l);
      if (!res) continue;
      if (res.status === 'ok') return res;
      if (res.status === 'no_text') lastNoText = res;
    }

    return lastNoText ?? {
      ok: false,
      text: '',
      confidence: 0,
      status: 'error',
      message: 'OCR tidak tersedia: gagal memuat model bahasa Tesseract. Pastikan jaringan tersedia untuk unduhan tessdata, atau atur TESSERACT_TESSDATA_PATH ke folder berisi file .traineddata secara lokal.',
      language: requested,
      durationMs: Date.now() - started,
      attempts,
    };
  }
}
