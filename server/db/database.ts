// @ts-ignore - built-in node:sqlite in Node 22+
import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';

const DATA_DIR = process.env.VERCEL
  ? path.join('/tmp', 'data')
  : path.join(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = path.join(DATA_DIR, 'supabase-hub.db');

export interface DBWrapper {
  exec: (sql: string) => void;
  prepare: (sql: string) => {
    get: (...params: any[]) => any;
    all: (...params: any[]) => any[];
    run: (...params: any[]) => { changes: number | bigint; lastInsertRowid: number | bigint };
  };
  transaction: <T extends any[]>(fn: (...args: T) => void) => (...args: T) => void;
}

let db: DBWrapper;

export function getDB(): DBWrapper {
  if (!db) {
    const raw = new DatabaseSync(DB_PATH);
    raw.exec('PRAGMA journal_mode = WAL;');
    raw.exec('PRAGMA foreign_keys = ON;');

    db = {
      exec: (sql: string) => raw.exec(sql),
      prepare: (sql: string) => {
        const stmt = raw.prepare(sql);
        return {
          get: (...params: any[]) => stmt.get(...params),
          all: (...params: any[]) => stmt.all(...params),
          run: (...params: any[]) => stmt.run(...params),
        };
      },
      transaction: <T extends any[]>(fn: (...args: T) => void) => {
        return (...args: T) => {
          raw.exec('BEGIN');
          try {
            fn(...args);
            raw.exec('COMMIT');
          } catch (err) {
            raw.exec('ROLLBACK');
            throw err;
          }
        };
      },
    };
  }
  return db;
}

export function initDB(): void {
  const database = getDB();

  // Admins table
  database.exec(`
    CREATE TABLE IF NOT EXISTS admins (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_login TEXT
    )
  `);

  // Projects table
  database.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      account_name TEXT NOT NULL,
      project_name TEXT NOT NULL,
      project_id TEXT NOT NULL,
      api_url TEXT NOT NULL,
      secret_key_encrypted TEXT NOT NULL,
      db_connection_encrypted TEXT NOT NULL,
      live_url TEXT,
      status TEXT DEFAULT 'unknown',
      last_checked TEXT,
      notes TEXT,
      sort_order INTEGER DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);

  // SQL history table
  database.exec(`
    CREATE TABLE IF NOT EXISTS sql_history (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      query TEXT NOT NULL,
      status TEXT NOT NULL,
      result TEXT,
      error TEXT,
      rows_affected INTEGER,
      execution_time_ms INTEGER,
      executed_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    )
  `);

  // Health check log table
  database.exec(`
    CREATE TABLE IF NOT EXISTS health_logs (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      status TEXT NOT NULL,
      response_time_ms INTEGER,
      error TEXT,
      details TEXT,
      checked_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    )
  `);

  // Schedule config table
  database.exec(`
    CREATE TABLE IF NOT EXISTS schedule_config (
      id TEXT PRIMARY KEY DEFAULT 'singleton',
      enabled INTEGER DEFAULT 1,
      cron_expression TEXT DEFAULT '0 2 * * *',
      last_run TEXT,
      next_run TEXT,
      retry_count INTEGER DEFAULT 3,
      retry_delay_ms INTEGER DEFAULT 5000
    )
  `);

  // Insert default schedule config
  database.exec(`
    INSERT OR IGNORE INTO schedule_config (id, enabled, cron_expression, retry_count, retry_delay_ms)
    VALUES ('singleton', 1, '0 2 * * *', 3, 5000)
  `);

  // Create default admin if none exists
  const adminCount = database.prepare('SELECT COUNT(*) as count FROM admins').get() as { count: number };
  if (adminCount.count === 0) {
    const hash = bcrypt.hashSync('Admin@123456', 12);
    database.prepare(`
      INSERT INTO admins (id, email, password_hash, name, created_at)
      VALUES (?, ?, ?, ?, datetime('now'))
    `).run(uuidv4(), 'admin@supabase-hub.local', hash, 'Super Admin');
    console.log('✅ Default admin created: admin@supabase-hub.local / Admin@123456');
    console.log('⚠️  PLEASE CHANGE THE DEFAULT PASSWORD IMMEDIATELY!');
  }

  console.log('✅ Database initialized');
}
