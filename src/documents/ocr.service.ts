import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createWorker, Worker } from 'tesseract.js';

export interface OcrResult {
  ok: boolean;
  text: string;
  confidence: number;
  status: 'ok' | 'disabled' | 'error';
  message?: string;
  language: string;
  durationMs: number;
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
    const language = (lang || 'ind').trim().slice(0, 20) || 'ind';
    if (!this.enabled) {
      return { ok: false, text: '', confidence: 0, status: 'disabled', message: 'OCR dinonaktifkan (OCR_ENABLED=false).', language, durationMs: 0 };
    }
    let worker: Worker | null = null;
    try {
      worker = await createWorker(language, 1, {
        workerPath: this.config.get<string>('TESSERACT_WORKER_PATH'),
        corePath: this.config.get<string>('TESSERACT_CORE_PATH'),
        langPath: this.config.get<string>('TESSERACT_LANG_PATH') ?? 'https://tessdata.projectnaptha.com/4.0.0',
        logger: () => undefined,
      });
      const { data } = await worker.recognize(image);
      const text = (data.text ?? '').trim();
      return { ok: text.length > 0, text, confidence: Math.round((data.confidence ?? 0) * 100) / 100, status: 'ok', message: text.length > 0 ? undefined : 'Tidak ada teks yang terbaca.', language, durationMs: Date.now() - started };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.warn(`OCR gagal: ${msg}`);
      return { ok: false, text: '', confidence: 0, status: 'error', message: `OCR tidak tersedia: ${msg}`, language, durationMs: Date.now() - started };
    } finally {
      try { await worker?.terminate(); } catch { /* ignore */ }
    }
  }
}
