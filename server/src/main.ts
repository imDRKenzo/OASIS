import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Logger } from 'nestjs-pino';
import { AllExceptionsFilter } from './common/http-exception.filter';
import cookieParser from 'cookie-parser';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import * as express from 'express';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.use(cookieParser());

  const uploadsRoot = join(process.cwd(), 'uploads');
  const photosRoot = join(uploadsRoot, 'photos');
  const avatarsRoot = join(uploadsRoot, 'avatars');
  if (!existsSync(photosRoot)) {
    mkdirSync(photosRoot, { recursive: true });
  }
  if (!existsSync(avatarsRoot)) {
    mkdirSync(avatarsRoot, { recursive: true });
  }
  app.use('/uploads', express.static(uploadsRoot));

  app.useGlobalFilters(new AllExceptionsFilter());

  app.enableCors({
    origin: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'user-id',
      'session-id',
      'X-Requested-With',
      'Accept',
    ],
    exposedHeaders: ['user-id'],
    credentials: true,
    preflightContinue: false,
    optionsSuccessStatus: 204,
  });

  app.useLogger(app.get(Logger));

  const port = process.env.PORT || 3001;
  await app.listen(port, '0.0.0.0');
  console.log(`Application is running on: http://localhost:${port}`);
}

bootstrap();
