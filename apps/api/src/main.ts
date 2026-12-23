import 'reflect-metadata';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const origin = new URL(process.env.WEB_ORIGIN || 'http://localhost:3000').origin;
  app.setGlobalPrefix('api');
  app.use(cookieParser());
  app.use((request: Request, response: Response, next: NextFunction) => {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    if (!['GET', 'HEAD'].includes(request.method) && request.headers.origin && request.headers.origin !== origin) {
      return response.status(403).json({ message: '当前访问地址与站点配置不一致' });
    }
    next();
  });
  app.useGlobalPipes(new ValidationPipe({
    transform: true, whitelist: true, forbidNonWhitelisted: true,
    exceptionFactory: errors => new BadRequestException('请检查输入内容：' + errors.map(error => error.property).join('、')),
  }));
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT || 3001), process.env.API_HOST || '127.0.0.1');
}

void bootstrap();
