import { INestApplication, Logger, ValidationPipe } from '@nestjs/common';
import helmet from 'helmet';

export function configureApp(app: INestApplication) {
  const isProd = process.env.NODE_ENV === 'production';
  const log = new Logger(configureApp.name);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      ...(isProd
        ? {
            strictTransportSecurity: {
              maxAge: 31536000,
              includeSubDomains: true,
              preload: true,
            },
          }
        : {}),
    }),
  );

  const raw = (process.env.CORS_ORIGIN ?? '').trim();
  let origins: boolean | string[];
  if (!raw || raw === '*') {
    origins = isProd ? false : true;
    if (isProd) log.warn('CORS_ORIGIN tidak diatur di production — semua origin ditolak.');
  } else {
    origins = raw.split(',').map((s) => s.trim()).filter(Boolean);
  }
  app.enableCors({ origin: origins, credentials: true, methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS' });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
}
