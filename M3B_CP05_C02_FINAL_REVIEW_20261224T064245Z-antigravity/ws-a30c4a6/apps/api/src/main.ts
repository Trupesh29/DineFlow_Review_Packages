import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { GlobalHttpExceptionFilter } from './common/filters/http-exception.filter.js';
import { requestIdMiddleware } from './common/middleware/request-id.middleware.js';
import { installVerificationLifecycle } from './common/middleware/verification-lifecycle.js';
import { parseTrustProxySetting, validateEnv } from './config/env.js';

async function bootstrap() {
  const env = validateEnv();
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  const expressApp = app.getHttpAdapter().getInstance() as { set: (key: string, val: unknown) => void };
  expressApp.set('trust proxy', parseTrustProxySetting(env.TRUST_PROXY));

  app.enableShutdownHooks();
  app.setGlobalPrefix('api/v1');
  app.use(requestIdMiddleware);
  app.useGlobalFilters(new GlobalHttpExceptionFilter());

  app.enableCors({
    origin: env.CORS_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean),
    credentials: true,
  });

  if (env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('DineFlow API')
      .setDescription('DineFlow M1B Foundation API')
      .setVersion('0.1.0')
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('docs', app, document);
  }

  const httpServer = await app.listen(env.PORT, env.HOST);
  if (process.env.DINEFLOW_VERIFY_LIFECYCLE === '1') {
    installVerificationLifecycle(httpServer, process.env.DINEFLOW_VERIFY_RUN_ID ?? 'unknown');
  }
  // Align Node HTTP keep-alive timeouts above reverse-proxy keepalive idle windows so upstream connection reuse avoids 502/504 resets.
  httpServer.keepAliveTimeout = 65_000;
  httpServer.headersTimeout = 66_000;
  console.log(JSON.stringify({ level: 'info', event: 'api.started', host: env.HOST, port: env.PORT, env: env.NODE_ENV }));
}

bootstrap();
