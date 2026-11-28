import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { getDB } from '../db/database';
import { verifyPassword, hashPassword } from '../crypto/encryption';
import { signToken } from '../middleware/auth';
import { z } from 'zod';

export const authRouter = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

const changePasswordSchema = z.object({
  currentPassword: z.string(),
  newPassword: z.string().min(8).regex(/^(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#$%^&*])/, 
    'Password must contain uppercase, number, and special character'),
});

authRouter.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const db = getDB();
    
    const admin = db.prepare('SELECT * FROM admins WHERE email = ?').get(email) as any;
    
    if (!admin || !verifyPassword(password, admin.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password' });
      return;
    }
    
    // Update last login
    db.prepare('UPDATE admins SET last_login = datetime(\'now\') WHERE id = ?').run(admin.id);
    
    const token = signToken({
      adminId: admin.id,
      email: admin.email,
      name: admin.name,
    });
    
    res.json({
      token,
      admin: {
        id: admin.id,
        email: admin.email,
        name: admin.name,
        lastLogin: admin.last_login,
      },
    });
  } catch (err: any) {
    if (err.name === 'ZodError') {
      res.status(400).json({ error: 'Invalid request data', details: err.errors });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

authRouter.post('/change-password', async (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  
  try {
    const { verifyToken } = await import('../middleware/auth');
    const token = authHeader.split(' ')[1];
    const payload = verifyToken(token);
    
    const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
    const db = getDB();
    
    const admin = db.prepare('SELECT * FROM admins WHERE id = ?').get(payload.adminId) as any;
    if (!admin || !verifyPassword(currentPassword, admin.password_hash)) {
      res.status(401).json({ error: 'Current password is incorrect' });
      return;
    }
    
    const newHash = hashPassword(newPassword);
    db.prepare('UPDATE admins SET password_hash = ? WHERE id = ?').run(newHash, admin.id);
    
    res.json({ message: 'Password changed successfully' });
  } catch (err: any) {
    if (err.name === 'ZodError') {
      res.status(400).json({ error: 'Invalid request data', details: err.errors });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});

authRouter.get('/me', async (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  
  try {
    const { verifyToken } = await import('../middleware/auth');
    const token = authHeader.split(' ')[1];
    const payload = verifyToken(token);
    
    const db = getDB();
    const admin = db.prepare('SELECT id, email, name, last_login, created_at FROM admins WHERE id = ?')
      .get(payload.adminId) as any;
    
    if (!admin) {
      res.status(404).json({ error: 'Admin not found' });
      return;
    }
    
    res.json({ admin });
  } catch (err) {
    res.status(401).json({ error: 'Invalid token' });
  }
});
