import express, { Request, Response } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import { PrismaClient } from '@prisma/client';
import pino from 'pino';
import dotenv from 'dotenv';
import { createServer } from 'http';
import promClient from 'prom-client';

dotenv.config();
const app = express();
const httpServer = createServer(app);
const prisma = new PrismaClient();
const logger = pino();

// Security
app.use(helmet());
app.use(cors({ 
  origin: process.env.CORS_ORIGIN?.split(',') || ['http://localhost:5173'], 
  credentials: true 
}));
app.use(rateLimit({ windowMs: 60_000, max: 100 }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Prometheus metrics
const collectDefaultMetrics = promClient.collectDefaultMetrics;
collectDefaultMetrics();
app.get('/api/admin/metrics', async (req: Request, res: Response) => {
  res.set('Content-Type', promClient.register.contentType);
  res.end(await promClient.register.metrics());
});

// Swagger UI
const swaggerDocument = {
  openapi: '3.1.0',
  info: {
    title: 'Admin API',
    version: '1.0.0',
    description: 'API for admin dashboard and server management'
  },
  servers: [{ url: '/api/admin' }],
  paths: {}
};
app.use('/admin/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

// Health endpoint
app.get('/api/admin/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    version: process.env.npm_package_version || '1.0.0',
    gitSha: process.env.GIT_SHA || 'dev',
    timestamp: new Date().toISOString(),
  });
});

// System metrics endpoint
app.get('/api/admin/system', async (req: Request, res: Response) => {
  const memUsage = process.memoryUsage();
  res.json({
    cpu: process.cpuUsage(),
    memory: {
      rss: memUsage.rss,
      heapTotal: memUsage.heapTotal,
      heapUsed: memUsage.heapUsed,
      external: memUsage.external,
    },
    uptime: process.uptime(),
    nodeVersion: process.version,
  });
});

// Error handler
app.use((err: Error, req: Request, res: Response, next: Function) => {
  logger.error({ err, req: { method: req.method, url: req.url } }, 'Unhandled error');
  res.status(500).json({ error: 'Internal server error' });
});

const PORT = process.env.PORT || 4000;
httpServer.listen(PORT, () => {
  logger.info(`Admin backend running on port ${PORT}`);
});
