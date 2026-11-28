import cron from 'node-cron';
import { getDB } from './db/database';
import { runHealthChecks } from './routes/health';

let scheduledTask: cron.ScheduledTask | null = null;

export function startScheduler(): void {
  const db = getDB();
  const config = db.prepare('SELECT * FROM schedule_config WHERE id = ?').get('singleton') as any;
  
  if (!config?.enabled) {
    console.log('⏸️  Scheduler is disabled');
    return;
  }
  
  const cronExp = config.cron_expression || '0 2 * * *';
  
  if (!cron.validate(cronExp)) {
    console.error(`❌ Invalid cron expression: ${cronExp}`);
    return;
  }
  
  scheduledTask = cron.schedule(cronExp, async () => {
    console.log('🔄 Running scheduled health checks...');
    try {
      const results = await runHealthChecks();
      const healthy = results.filter(r => r.status === 'healthy').length;
      const total = results.length;
      
      db.prepare("UPDATE schedule_config SET last_run = datetime('now') WHERE id = ?").run('singleton');
      console.log(`✅ Scheduled health check complete: ${healthy}/${total} healthy`);
    } catch (err) {
      console.error('❌ Scheduled health check failed:', err);
    }
  }, {
    timezone: 'UTC',
  });
  
  console.log(`✅ Scheduler started with cron: ${cronExp}`);
}

export function stopScheduler(): void {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
    console.log('⏹️  Scheduler stopped');
  }
}

export function restartScheduler(): void {
  stopScheduler();
  startScheduler();
}
