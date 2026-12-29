import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { testDatabaseConnection } from './config/database.js';
import { openApiSpec } from './docs/openapi.js';
import authRoutes from './routes/auth.routes.js';
import userRoutes from './routes/user.routes.js';
import catalogRoutes from './routes/catalog.routes.js';
import appointmentRoutes from './routes/appointment.routes.js';
import medicalRoutes from './routes/medical.routes.js';
import adminRoutes from './routes/admin.routes.js';
import { notFound, errorHandler } from './middleware/error.js';

dotenv.config();
const app = express();

app.set('trust proxy', 1);
app.use(
  helmet({
    contentSecurityPolicy: false, // Memungkinkan aset Swagger UI CDN termuat di /api-docs
  })
);
app.use(cors({ origin: process.env.CORS_ORIGIN === '*' ? '*' : process.env.CORS_ORIGIN }));
app.use(express.json({ limit: '1mb' }));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 200, standardHeaders: true, legacyHeaders: false }));

app.get('/', (req, res) =>
  res.json({
    success: true,
    message: 'HealthCare Mobile REST API aktif (PostgreSQL + Sequelize).',
    data: {
      version: '2.0.0',
      database: 'PostgreSQL (Supabase) + Sequelize ORM',
      health: '/api/health',
      docs: '/api-docs',
      openapi: '/api-docs.json',
    },
  })
);

app.get('/api/health', async (req, res) => {
  try {
    await testDatabaseConnection();
    res.json({
      success: true,
      message: 'HealthCare Mobile API & PostgreSQL aktif.',
      data: { status: 'ok', database: 'connected', orm: 'sequelize' },
    });
  } catch (e) {
    console.error('Database healthcheck failed:', e.message);
    res.status(503).json({
      success: false,
      message: 'API aktif, namun koneksi PostgreSQL gagal.',
      data: { status: 'degraded', database: 'disconnected' },
    });
  }
});

// OpenAPI JSON & Swagger UI (CDN-backed agar 100% stabil di Vercel serverless)
app.get('/api-docs.json', (req, res) => res.json(openApiSpec));
app.get(['/api-docs', '/api-docs/'], (req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(`<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>HealthCare Mobile API — Swagger UI</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.18.2/swagger-ui.css" />
  <style>body { margin: 0; background: #f7fafa; }</style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.18.2/swagger-ui-bundle.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.18.2/swagger-ui-standalone-preset.js"></script>
  <script>
    window.onload = () => {
      SwaggerUIBundle({
        url: '/api-docs.json',
        dom_id: '#swagger-ui',
        presets: [SwaggerUIBundle.presets.apis, SwaggerUIStandalonePreset],
        layout: 'StandaloneLayout',
        persistAuthorization: true,
        deepLinking: true
      });
    };
  </script>
</body>
</html>`);
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/catalog', catalogRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/medical-records', medicalRoutes);
app.use('/api/admin', adminRoutes);

app.use(notFound);
app.use(errorHandler);

if (!process.env.VERCEL) {
  const port = Number(process.env.PORT || 3000);
  app.listen(port, () => {
    console.log(`HealthCare Mobile API berjalan pada http://localhost:${port}`);
    console.log(`Swagger UI tersedia pada http://localhost:${port}/api-docs`);
  });
}

export default app;
