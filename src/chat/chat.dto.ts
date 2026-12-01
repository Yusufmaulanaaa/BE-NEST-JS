import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

/** Metadata dokumen hasil PCD/OCR yang dikirim dari klien (opsional). */
export class ChatDocumentDto {
  @IsOptional() @IsString() @MaxLength(255) fileName?: string;
  @IsOptional() @IsString() @MaxLength(20000) text?: string;
  @IsOptional() @IsString() @MaxLength(80) category?: string;
  @IsOptional() @IsString() @MaxLength(80) qualityLabel?: string;
}

export class SendMessageDto {
  @IsOptional() @IsUUID() conversationId?: string;
  @IsString() @MinLength(1) @MaxLength(2000) message: string;
  /** Dokumen (hasil scan PCD) yang menyertai pesan — opsional. */
  @IsOptional() document?: ChatDocumentDto;
}