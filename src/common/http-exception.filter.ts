import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  constructor(private readonly httpAdapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const { httpAdapter } = this.httpAdapterHost;
    const ctx = host.switchToHttp();

    const isHttp = exception instanceof HttpException;
    const status = isHttp ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const message = isHttp
      ? (exception.getResponse() as any)?.message ?? exception.message
      : 'Terjadi kesalahan pada server.';

    const isProd = process.env.NODE_ENV === 'production';
    const responseBody: any = {
      statusCode: status,
      timestamp: new Date().toISOString(),
      path: ctx.getRequest().url,
      message: Array.isArray(message) ? message : [message],
    };

    if (!isProd && exception instanceof Error) {
      this.logger.error(exception.stack ?? exception.message);
      responseBody.stack = exception.stack;
    } else if (exception instanceof Error) {
      this.logger.error(exception.message);
    }

    httpAdapter.reply(ctx.getResponse(), responseBody, status);
  }
}
