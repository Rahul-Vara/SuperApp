import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module';

export interface RequestWithRawBody extends Request {
  rawBody?: Buffer;
}

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
  });

  app.disable('x-powered-by');
  const rawTrustProxy = (process.env.TRUST_PROXY ?? 'false').trim();
  if (rawTrustProxy === 'true') {
    app.set('trust proxy', true);
  } else if (rawTrustProxy === 'false') {
    app.set('trust proxy', false);
  } else if (/^\d+$/.test(rawTrustProxy)) {
    app.set('trust proxy', Number(rawTrustProxy));
  } else {
    app.set('trust proxy', rawTrustProxy);
  }

  app.useBodyParser('json', {
    limit: '1mb',
    verify: (req: RequestWithRawBody, _res: Response, buf: Buffer) => {
      req.rawBody = buf;
    },
  });
  app.useBodyParser('urlencoded', { extended: true, limit: '1mb' });
  app.use(cookieParser());

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
    if (process.env.NODE_ENV === 'production') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  const corsOrigins = (
    process.env.CORS_ORIGINS ??
    'http://localhost:5173,http://localhost:5174,http://localhost:5175,http://127.0.0.1:5173,http://127.0.0.1:5174,http://127.0.0.1:5175'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: corsOrigins,
    credentials: true,
  });

  // CSRF defense-in-depth for cookie-authenticated state-changing requests
  const allowedOriginSet = new Set(corsOrigins);
  app.use((req: Request, res: Response, next: NextFunction) => {
    const method = req.method.toUpperCase();
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
      return next();
    }
    if (req.path.startsWith('/api/v1/payments/webhook')) {
      return next();
    }

    const hasSessionCookie = Boolean(
      req.cookies?.superapp_access_token || req.cookies?.superapp_refresh_token,
    );
    const hasBearerAuth =
      typeof req.headers.authorization === 'string' &&
      req.headers.authorization.startsWith('Bearer ');
    if (!hasSessionCookie || hasBearerAuth) {
      return next();
    }

    const originHeader = req.headers.origin;
    if (typeof originHeader === 'string' && originHeader.length > 0) {
      if (!allowedOriginSet.has(originHeader)) {
        res.status(403).json({
          statusCode: 403,
          code: 'CSRF_ORIGIN_MISMATCH',
          message: 'Cross-origin request blocked by CSRF policy',
        });
        return;
      }
    }

    const csrfCookie = req.cookies?.superapp_csrf_token;
    const csrfHeader = req.headers['x-csrf-token'];
    if (
      typeof csrfCookie !== 'string' ||
      csrfCookie.length < 16 ||
      typeof csrfHeader !== 'string' ||
      csrfHeader !== csrfCookie
    ) {
      res.status(403).json({
        statusCode: 403,
        code: 'CSRF_TOKEN_INVALID',
        message: 'Missing or invalid X-CSRF-Token header for cookie-authenticated mutation',
      });
      return;
    }

    return next();
  });

  app.setGlobalPrefix('api/v1');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port);
  logger.log(`SuperApp Backend API running at http://localhost:${port}/api/v1`);
  logger.log(`Health endpoint: http://localhost:${port}/api/v1/health`);
  logger.log(`Swagger Docs: http://localhost:${port}/api/v1/docs`);
}

bootstrap();
