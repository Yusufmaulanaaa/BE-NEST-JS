import { Body, Controller, Post, UploadedFile, UseGuards, UseInterceptors, BadRequestException } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../common/auth';
import { DocumentsService } from './documents.service';
import { ScanDocumentQueryDto } from './scan-document.dto';
import { isAllowedMimeType, SCAN_RESULT_LIMITS } from './scan-document.dto';

@ApiTags('documents')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('documents')
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Throttle({ default: { ttl: 60_000, limit: 30 } })
  @Post('scan')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
      required: ['file'],
    },
  })
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: SCAN_RESULT_LIMITS.maxFileBytes } }))
  scan(
    @UploadedFile() file: { buffer: Buffer; originalname: string; mimetype: string },
    @Body() query: ScanDocumentQueryDto,
  ) {
    if (!file?.buffer?.length) {
      throw new BadRequestException('Berkas kosong atau tidak terkirim.');
    }
    if (!isAllowedMimeType(file.mimetype)) {
      throw new BadRequestException(`Tipe berkas tidak didukung: ${file.mimetype}. Gunakan JPG/PNG/WebP/PDF.`);
    }
    return this.documents.scan(file, query);
  }
}
