import { IsBooleanString, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class ScanDocumentQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(20)
  lang?: string;

  @IsOptional()
  @IsBooleanString()
  preprocess?: string;

  @IsOptional()
  @IsString()
  @IsIn(['ktp', 'bukti-transfer', 'surat', 'screenshot', 'lainnya'])
  category?: string;
}

export const SCAN_RESULT_LIMITS = {
  maxFileBytes: 10 * 1024 * 1024,
  maxTextLength: 20000,
  maxSide: 1400,
} as const;

export const SCAN_STEPS = [
  'Resize & normalisasi ukuran',
  'Grayscale',
  'Gaussian blur (reduksi noise)',
  'Penyesuaian kontras/brightness',
  'Threshold Otsu',
  'Binarisasi dokumen',
  'Sharpening/penajaman',
  'OCR (Tesseract)',
] as const;
