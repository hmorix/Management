import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { authRouter } from './routes/auth';
import { projectsRouter } from './routes/projects';
import { sqlRouter } from './routes/sql';
import { healthRouter } from './routes/health';
import { scheduleRouter } from './routes/schedule';
import { initDB } from './db/database';
import { startScheduler } from './scheduler';
import path from 'path';

const app = express();
const PORT = process.env.PORT || 3001;

// Security middleware
app.use(helmet({
  contentSecurityPolicy: false, // Handled by frontend
}));

app.use(cors({
  origin: process.env.CLIENT_URL || true,
  credentials: true,
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api/auth', authLimiter);
app.use('/api', limiter);
app.use(express.json({ limit: '1mb' }));

// Initialize database
initDB();

// Routes
app.use('/api/auth', authRouter);
app.use('/api/projects', projectsRouter);
app.use('/api/sql', sqlRouter);
app.use('/api/health', healthRouter);
app.use('/api/schedule', scheduleRouter);

// Start scheduler (skip in serverless environment)
if (!process.env.VERCEL) {
  startScheduler();
}

// Health check
app.get('/ping', (_, res) => res.json({ ok: true, time: new Date().toISOString() }));

// Serve built client in production (non-serverless)
import fs from 'fs';
const clientDist = path.join(__dirname, '../dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (_, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`🚀 Supabase Hub Server running on port ${PORT}`);
  });
}

export default app;
