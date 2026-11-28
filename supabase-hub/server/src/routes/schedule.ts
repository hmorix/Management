import { Router, Request, Response } from 'express';
import { getDB } from '../db/database';
import { requireAuth } from '../middleware/auth';
import { z } from 'zod';
import { restartScheduler } from '../scheduler';

export const scheduleRouter = Router();
scheduleRouter.use(requireAuth);

const configSchema = z.object({
  enabled: z.boolean().optional(),
  cronExpression: z.string().optional(),
  retryCount: z.number().int().min(0).max(10).optional(),
  retryDelayMs: z.number().int().min(1000).max(60000).optional(),
});

// Get schedule config
scheduleRouter.get('/config', (req: Request, res: Response) => {
  const db = getDB();
  const config = db.prepare('SELECT * FROM schedule_config WHERE id = ?').get('singleton');
  res.json({ config });
});

// Update schedule config
scheduleRouter.put('/config', (req: Request, res: Response) => {
  try {
    const data = configSchema.parse(req.body);
    const db = getDB();
    
    const updates: string[] = [];
    const values: any[] = [];
    
    if (data.enabled !== undefined) {
      updates.push('enabled = ?');
      values.push(data.enabled ? 1 : 0);
    }
    if (data.cronExpression !== undefined) {
      updates.push('cron_expression = ?');
      values.push(data.cronExpression);
    }
    if (data.retryCount !== undefined) {
      updates.push('retry_count = ?');
      values.push(data.retryCount);
    }
    if (data.retryDelayMs !== undefined) {
      updates.push('retry_delay_ms = ?');
      values.push(data.retryDelayMs);
    }
    
    if (updates.length > 0) {
      values.push('singleton');
      db.prepare(`UPDATE schedule_config SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    }
    
    restartScheduler();
    
    const config = db.prepare('SELECT * FROM schedule_config WHERE id = ?').get('singleton');
    res.json({ config, message: 'Schedule updated and restarted' });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Trigger manual run
scheduleRouter.post('/run-now', async (req: Request, res: Response) => {
  try {
    const { runHealthChecks } = await import('./health');
    const results = await runHealthChecks();
    
    const db = getDB();
    db.prepare("UPDATE schedule_config SET last_run = datetime('now') WHERE id = ?").run('singleton');
    
    res.json({ message: 'Health checks completed', results });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});
