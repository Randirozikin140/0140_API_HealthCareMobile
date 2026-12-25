import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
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
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN === '*' ? '*' : process.env.CORS_ORIGIN }));
app.use(express.json({ limit: '1mb' }));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 200, standardHeaders: true, legacyHeaders: false }));

app.get('/', (req, res) =>
  res.json({
    success: true,
    message: 'HealthCare Mobile REST API aktif.',
    data: { version: '1.0.0', health: '/api/health' },
  })
);

app.get('/api/health', (req, res) =>
  res.json({ success: true, message: 'HealthCare Mobile API aktif.', data: { status: 'ok' } })
);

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
  app.listen(port, () => console.log(`HealthCare Mobile API berjalan pada port ${port}`));
}

export default app;
