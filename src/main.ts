import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app);

  const doc = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('HukumIn API')
      .setDescription('Backend aplikasi konsultasi hukum HukumIn')
      .setVersion('1.0')
      .addBearerAuth()
      .build(),
  );
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    SwaggerModule.setup('docs', app, doc);
  } else {
    // Dokumentasi API dinonaktifkan di production agar tidak bocorkan struktur endpoint.
  }

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  console.log(`HukumIn API: http://localhost:${port}/api  |  Docs: http://localhost:${port}/docs`);
}
bootstrap();
