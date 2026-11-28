import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { getDB } from '../db/database';
import { decrypt } from '../crypto/encryption';
import { requireAuth } from '../middleware/auth';
import { z } from 'zod';

export const healthRouter = Router();
healthRouter.use(requireAuth);

const HEALTH_QUERIES = [
  {
    name: 'Connection Test',
    sql: `SELECT 1 as alive, NOW() as server_time`,
    critical: true,
  },
  {
    name: 'Database Size',
    sql: `SELECT pg_size_pretty(pg_database_size(current_database())) as db_size, current_database() as db_name`,
    critical: false,
  },
  {
    name: 'Active Connections',
    sql: `SELECT count(*) as active_connections FROM pg_stat_activity WHERE state = 'active'`,
    critical: false,
  },
  {
    name: 'Table Count',
    sql: `SELECT count(*) as table_count FROM information_schema.tables WHERE table_schema = 'public'`,
    critical: false,
  },
];

async function checkProjectHealth(project: any, retries = 3, retryDelay = 2000): Promise<{
  projectId: string;
  status: 'healthy' | 'degraded' | 'unhealthy';
  responseTime: number;
  details: any;
  error?: string;
}> {
  const secretKey = decrypt(project.secret_key_encrypted);
  
  for (let attempt = 1; attempt <= retries; attempt++) {
    const startTime = Date.now();
    
    try {
      const response = await fetch(`${project.api_url}/rest/v1/`, {
        method: 'GET',
        headers: {
          'apikey': secretKey,
          'Authorization': `Bearer ${secretKey}`,
        },
        signal: AbortSignal.timeout(10000),
      });
      
      const responseTime = Date.now() - startTime;
      
      if (response.ok || response.status === 200) {
        return {
          projectId: project.id,
          status: 'healthy',
          responseTime,
          details: { httpStatus: response.status, attempt },
        };
      } else if (response.status < 500) {
        // 4xx errors - reachable but auth/config issues
        return {
          projectId: project.id,
          status: 'degraded',
          responseTime,
          details: { httpStatus: response.status, attempt },
          error: `HTTP ${response.status}`,
        };
      } else {
        if (attempt < retries) {
          await new Promise(r => setTimeout(r, retryDelay));
          continue;
        }
        return {
          projectId: project.id,
          status: 'unhealthy',
          responseTime,
          details: { httpStatus: response.status, attempt },
          error: `Server error: HTTP ${response.status}`,
        };
      }
    } catch (err: any) {
      if (attempt < retries) {
        await new Promise(r => setTimeout(r, retryDelay));
        continue;
      }
      return {
        projectId: project.id,
        status: 'unhealthy',
        responseTime: Date.now() - startTime,
        details: { attempt },
        error: err.message,
      };
    }
  }
  
  return {
    projectId: project.id,
    status: 'unhealthy',
    responseTime: 0,
    details: {},
    error: 'All retry attempts failed',
  };
}

export async function runHealthChecks(projectIds?: string[]): Promise<any[]> {
  const db = getDB();
  
  let projects: any[];
  if (projectIds?.length) {
    projects = projectIds.map(id => db.prepare('SELECT * FROM projects WHERE id = ?').get(id)).filter(Boolean);
  } else {
    projects = db.prepare('SELECT * FROM projects').all() as any[];
  }
  
  const config = db.prepare('SELECT * FROM schedule_config WHERE id = ?').get('singleton') as any;
  const retryCount = config?.retry_count || 3;
  const retryDelay = config?.retry_delay_ms || 2000;
  
  const results = await Promise.allSettled(
    projects.map(p => checkProjectHealth(p, retryCount, retryDelay))
  );
  
  const healthResults: any[] = [];
  
  for (let i = 0; i < results.length; i++) {
    const result = results[i];
    const project = projects[i];
    
    if (result.status === 'fulfilled') {
      const r = result.value;
      const logId = uuidv4();
      
      db.prepare(`
        INSERT INTO health_logs (id, project_id, status, response_time_ms, error, details)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(logId, project.id, r.status, r.responseTime, r.error || null, JSON.stringify(r.details));
      
      db.prepare(`
        UPDATE projects SET status = ?, last_checked = datetime('now') WHERE id = ?
      `).run(r.status, project.id);
      
      healthResults.push({ ...r, projectName: project.project_name });
    } else {
      const logId = uuidv4();
      db.prepare(`
        INSERT INTO health_logs (id, project_id, status, response_time_ms, error, details)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(logId, project.id, 'unhealthy', 0, result.reason?.message || 'Unknown error', '{}');
      
      db.prepare(`
        UPDATE projects SET status = 'unhealthy', last_checked = datetime('now') WHERE id = ?
      `).run(project.id);
      
      healthResults.push({ projectId: project.id, status: 'unhealthy', error: result.reason?.message, projectName: project.project_name });
    }
  }
  
  return healthResults;
}

// Run health check for all projects
healthRouter.post('/run-all', async (req: Request, res: Response) => {
  try {
    const results = await runHealthChecks();
    res.json({ results, ranAt: new Date().toISOString() });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Run health check for single project
healthRouter.post('/run/:projectId', async (req: Request, res: Response) => {
  try {
    const results = await runHealthChecks([req.params.projectId]);
    res.json({ result: results[0], ranAt: new Date().toISOString() });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Get health logs for a project
healthRouter.get('/logs/:projectId', (req: Request, res: Response) => {
  const db = getDB();
  const { limit = '50' } = req.query;
  
  const logs = db.prepare(`
    SELECT id, project_id, status, response_time_ms, error, details, checked_at
    FROM health_logs WHERE project_id = ?
    ORDER BY checked_at DESC
    LIMIT ?
  `).all(req.params.projectId, parseInt(limit as string));
  
  res.json({ logs });
});

// Get overall health summary
healthRouter.get('/summary', (req: Request, res: Response) => {
  const db = getDB();
  
  const summary = db.prepare(`
    SELECT 
      COUNT(*) as total,
      SUM(CASE WHEN status = 'healthy' THEN 1 ELSE 0 END) as healthy,
      SUM(CASE WHEN status = 'degraded' THEN 1 ELSE 0 END) as degraded,
      SUM(CASE WHEN status = 'unhealthy' THEN 1 ELSE 0 END) as unhealthy,
      SUM(CASE WHEN status = 'unknown' THEN 1 ELSE 0 END) as unknown
    FROM projects
  `).get();
  
  res.json({ summary });
});
