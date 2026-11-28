import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { getDB } from '../db/database';
import { decrypt } from '../crypto/encryption';
import { requireAuth } from '../middleware/auth';
import { z } from 'zod';

export const sqlRouter = Router();
sqlRouter.use(requireAuth);

const FORBIDDEN_PATTERNS = [
  /drop\s+table/i,
  /drop\s+database/i,
  /truncate\s+table/i,
  /delete\s+from\s+admins/i,
  /alter\s+table/i,
  /create\s+table/i,
  /drop\s+extension/i,
  /pg_terminate_backend/i,
  /pg_cancel_backend/i,
];

function isSafeQuery(sql: string): { safe: boolean; reason?: string } {
  for (const pattern of FORBIDDEN_PATTERNS) {
    if (pattern.test(sql)) {
      return { safe: false, reason: `Forbidden operation detected: ${pattern.toString()}` };
    }
  }
  return { safe: true };
}

const executeSchema = z.object({
  projectId: z.string().uuid(),
  sql: z.string().min(1).max(10000),
  saveToHistory: z.boolean().default(true),
});

const HEALTH_CHECK_SQL = `
SELECT 
  current_database() as database,
  current_user as db_user,
  version() as pg_version,
  NOW() as server_time,
  pg_size_pretty(pg_database_size(current_database())) as db_size,
  (SELECT count(*) FROM pg_stat_activity WHERE state = 'active') as active_connections
`;

// Execute SQL via Supabase REST API
async function executeSupabaseSQL(apiUrl: string, secretKey: string, sql: string): Promise<{
  data?: any;
  error?: string;
  rowsAffected?: number;
  executionTime: number;
}> {
  const startTime = Date.now();
  
  try {
    const response = await fetch(`${apiUrl}/rest/v1/rpc/exec_sql`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': secretKey,
        'Authorization': `Bearer ${secretKey}`,
        'Prefer': 'return=representation',
      },
      body: JSON.stringify({ query: sql }),
    });
    
    const executionTime = Date.now() - startTime;
    
    if (!response.ok) {
      // Try direct query endpoint
      const pgResponse = await fetch(`${apiUrl}/rest/v1/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': secretKey,
          'Authorization': `Bearer ${secretKey}`,
        },
        body: JSON.stringify({ query: sql }),
      });
      
      if (!pgResponse.ok) {
        const errorText = await pgResponse.text();
        return { error: `HTTP ${pgResponse.status}: ${errorText}`, executionTime };
      }
    }
    
    const data = await response.json();
    return { 
      data, 
      executionTime,
      rowsAffected: Array.isArray(data) ? data.length : 1,
    };
  } catch (err: any) {
    const executionTime = Date.now() - startTime;
    return { error: err.message, executionTime };
  }
}

// Execute SQL on a project
sqlRouter.post('/execute', async (req: Request, res: Response) => {
  try {
    const { projectId, sql, saveToHistory } = executeSchema.parse(req.body);
    
    const safetyCheck = isSafeQuery(sql);
    if (!safetyCheck.safe) {
      res.status(400).json({ error: `Query blocked: ${safetyCheck.reason}` });
      return;
    }
    
    const db = getDB();
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(projectId) as any;
    if (!project) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    
    const secretKey = decrypt(project.secret_key_encrypted);
    const result = await executeSupabaseSQL(project.api_url, secretKey, sql);
    
    if (saveToHistory) {
      const historyId = uuidv4();
      db.prepare(`
        INSERT INTO sql_history (id, project_id, query, status, result, error, rows_affected, execution_time_ms)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        historyId,
        projectId,
        sql,
        result.error ? 'error' : 'success',
        result.data ? JSON.stringify(result.data) : null,
        result.error || null,
        result.rowsAffected || 0,
        result.executionTime,
      );
    }
    
    if (result.error) {
      res.status(200).json({ success: false, error: result.error, executionTime: result.executionTime });
    } else {
      res.json({ success: true, data: result.data, rowsAffected: result.rowsAffected, executionTime: result.executionTime });
    }
  } catch (err: any) {
    if (err.name === 'ZodError') {
      res.status(400).json({ error: 'Invalid request', details: err.errors });
    } else {
      res.status(500).json({ error: err.message });
    }
  }
});

// Get SQL history for a project
sqlRouter.get('/history/:projectId', (req: Request, res: Response) => {
  const db = getDB();
  const { limit = '50', offset = '0' } = req.query;
  
  const history = db.prepare(`
    SELECT id, project_id, query, status, result, error, rows_affected, execution_time_ms, executed_at
    FROM sql_history WHERE project_id = ?
    ORDER BY executed_at DESC
    LIMIT ? OFFSET ?
  `).all(req.params.projectId, parseInt(limit as string), parseInt(offset as string));
  
  const total = (db.prepare('SELECT COUNT(*) as count FROM sql_history WHERE project_id = ?').get(req.params.projectId) as any).count;
  
  res.json({ history, total });
});

// Delete history entry
sqlRouter.delete('/history/:id', (req: Request, res: Response) => {
  const db = getDB();
  db.prepare('DELETE FROM sql_history WHERE id = ?').run(req.params.id);
  res.json({ message: 'History entry deleted' });
});

// Clear all history for a project
sqlRouter.delete('/history/project/:projectId', (req: Request, res: Response) => {
  const db = getDB();
  db.prepare('DELETE FROM sql_history WHERE project_id = ?').run(req.params.projectId);
  res.json({ message: 'History cleared' });
});
