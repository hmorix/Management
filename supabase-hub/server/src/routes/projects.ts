import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { getDB } from '../db/database';
import { encrypt, decrypt } from '../crypto/encryption';
import { requireAuth } from '../middleware/auth';
import { z } from 'zod';

export const projectsRouter = Router();
projectsRouter.use(requireAuth);

const projectSchema = z.object({
  accountName: z.string().min(1).max(100),
  projectName: z.string().min(1).max(100),
  projectId: z.string().min(1).max(100),
  apiUrl: z.string().url(),
  secretKey: z.string().min(1),
  dbConnection: z.string().min(1),
  liveUrl: z.string().url().optional().or(z.literal('')),
  notes: z.string().max(1000).optional(),
  sortOrder: z.number().int().optional(),
});

// Get all projects (without secrets)
projectsRouter.get('/', (req: Request, res: Response) => {
  const db = getDB();
  const projects = db.prepare(`
    SELECT id, account_name, project_name, project_id, api_url, live_url, 
           status, last_checked, notes, sort_order, created_at, updated_at
    FROM projects ORDER BY sort_order ASC, created_at ASC
  `).all();
  res.json({ projects });
});

// Get single project (without decrypted secrets)
projectsRouter.get('/:id', (req: Request, res: Response) => {
  const db = getDB();
  const project = db.prepare(`
    SELECT id, account_name, project_name, project_id, api_url, live_url,
           status, last_checked, notes, sort_order, created_at, updated_at
    FROM projects WHERE id = ?
  `).get(req.params.id) as any;
  
  if (!project) {
    res.status(404).json({ error: 'Project not found' });
    return;
  }
  res.json({ project });
});

// Create project
projectsRouter.post('/', (req: Request, res: Response) => {
  try {
    const data = projectSchema.parse(req.body);
    const db = getDB();
    const id = uuidv4();
    
    const encryptedSecret = encrypt(data.secretKey);
    const encryptedDb = encrypt(data.dbConnection);
    
    db.prepare(`
      INSERT INTO projects (id, account_name, project_name, project_id, api_url, 
        secret_key_encrypted, db_connection_encrypted, live_url, notes, sort_order, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    `).run(
      id, data.accountName, data.projectName, data.projectId, data.apiUrl,
      encryptedSecret, encryptedDb, data.liveUrl || null, data.notes || null, data.sortOrder || 0
    );
    
    const project = db.prepare('SELECT id, account_name, project_name, project_id, api_url, live_url, status, last_checked, notes, sort_order, created_at, updated_at FROM projects WHERE id = ?').get(id);
    res.status(201).json({ project });
  } catch (err: any) {
    if (err.name === 'ZodError') {
      res.status(400).json({ error: 'Invalid data', details: err.errors });
    } else {
      res.status(500).json({ error: 'Failed to create project', details: err.message });
    }
  }
});

// Update project
projectsRouter.put('/:id', (req: Request, res: Response) => {
  try {
    const db = getDB();
    const existing = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id) as any;
    if (!existing) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    
    const data = projectSchema.partial().parse(req.body);
    
    const encryptedSecret = data.secretKey ? encrypt(data.secretKey) : existing.secret_key_encrypted;
    const encryptedDb = data.dbConnection ? encrypt(data.dbConnection) : existing.db_connection_encrypted;
    
    db.prepare(`
      UPDATE projects SET
        account_name = ?, project_name = ?, project_id = ?, api_url = ?,
        secret_key_encrypted = ?, db_connection_encrypted = ?, live_url = ?,
        notes = ?, sort_order = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      data.accountName ?? existing.account_name,
      data.projectName ?? existing.project_name,
      data.projectId ?? existing.project_id,
      data.apiUrl ?? existing.api_url,
      encryptedSecret,
      encryptedDb,
      data.liveUrl ?? existing.live_url,
      data.notes ?? existing.notes,
      data.sortOrder ?? existing.sort_order,
      req.params.id
    );
    
    const project = db.prepare('SELECT id, account_name, project_name, project_id, api_url, live_url, status, last_checked, notes, sort_order, created_at, updated_at FROM projects WHERE id = ?').get(req.params.id);
    res.json({ project });
  } catch (err: any) {
    if (err.name === 'ZodError') {
      res.status(400).json({ error: 'Invalid data', details: err.errors });
    } else {
      res.status(500).json({ error: 'Failed to update project', details: err.message });
    }
  }
});

// Delete project
projectsRouter.delete('/:id', (req: Request, res: Response) => {
  const db = getDB();
  const result = db.prepare('DELETE FROM projects WHERE id = ?').run(req.params.id);
  if (result.changes === 0) {
    res.status(404).json({ error: 'Project not found' });
    return;
  }
  res.json({ message: 'Project deleted successfully' });
});

// Reorder projects
projectsRouter.post('/reorder', (req: Request, res: Response) => {
  try {
    const { order } = z.object({ order: z.array(z.string()) }).parse(req.body);
    const db = getDB();
    const update = db.prepare('UPDATE projects SET sort_order = ? WHERE id = ?');
    const updateMany = db.transaction((items: string[]) => {
      items.forEach((id, idx) => update.run(idx, id));
    });
    updateMany(order);
    res.json({ message: 'Order updated' });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});
