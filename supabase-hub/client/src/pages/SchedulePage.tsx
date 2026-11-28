import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  Calendar, Clock, Play, Power, PowerOff, RefreshCw,
  CheckCircle, Settings2, Info, Zap
} from 'lucide-react';
import api from '../lib/api';
import { formatDistanceToNow, format } from 'date-fns';
import clsx from 'clsx';

const CRON_PRESETS = [
  { label: 'Every hour', value: '0 * * * *' },
  { label: 'Every 6 hours', value: '0 */6 * * *' },
  { label: 'Every 12 hours', value: '0 */12 * * *' },
  { label: 'Daily at 2am UTC', value: '0 2 * * *' },
  { label: 'Daily at midnight', value: '0 0 * * *' },
  { label: 'Every Monday 9am', value: '0 9 * * 1' },
];

export default function SchedulePage() {
  const qc = useQueryClient();
  const [runningNow, setRunningNow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [localConfig, setLocalConfig] = useState<any>(null);

  const { data: configData, isLoading } = useQuery({
    queryKey: ['schedule-config'],
    queryFn: () => api.get('/schedule/config').then(r => {
      const c = r.data.config;
      setLocalConfig({
        enabled: c.enabled === 1,
        cronExpression: c.cron_expression,
        retryCount: c.retry_count,
        retryDelayMs: c.retry_delay_ms,
      });
      return c;
    }),
  });

  const updateMutation = useMutation({
    mutationFn: (data: any) => api.put('/schedule/config', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['schedule-config'] });
      toast.success('Schedule configuration saved');
    },
    onError: (err: any) => toast.error(err.response?.data?.error || 'Failed to save'),
  });

  const handleSave = () => {
    if (!localConfig) return;
    updateMutation.mutate(localConfig);
  };

  const runNow = async () => {
    setRunningNow(true);
    try {
      const { data } = await api.post('/schedule/run-now');
      qc.invalidateQueries({ queryKey: ['projects'] });
      qc.invalidateQueries({ queryKey: ['health-summary'] });
      const healthy = data.results.filter((r: any) => r.status === 'healthy').length;
      toast.success(`Manual run complete: ${healthy}/${data.results.length} healthy`);
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Manual run failed');
    } finally {
      setRunningNow(false);
    }
  };

  if (isLoading || !localConfig) {
    return <div className="card skeleton h-96" />;
  }

  const config = configData;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-dark-50">Scheduler</h1>
          <p className="text-dark-400 text-sm mt-1">Configure automatic health check schedules</p>
        </div>
        <button
          onClick={runNow}
          disabled={runningNow}
          className="btn-primary shrink-0"
        >
          {runningNow ? (
            <><RefreshCw className="w-4 h-4 animate-spin" />Running...</>
          ) : (
            <><Zap className="w-4 h-4" />Run Now</>
          )}
        </button>
      </div>

      {/* Status Card */}
      <div className={clsx('card p-4 border', localConfig.enabled ? 'border-green-500/20 bg-green-500/5' : 'border-dark-700')}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {localConfig.enabled ? (
              <div className="w-10 h-10 bg-green-500/10 rounded-xl flex items-center justify-center">
                <Power className="w-5 h-5 text-green-400" />
              </div>
            ) : (
              <div className="w-10 h-10 bg-dark-700 rounded-xl flex items-center justify-center">
                <PowerOff className="w-5 h-5 text-dark-400" />
              </div>
            )}
            <div>
              <p className="font-medium text-dark-100">
                Scheduler is {localConfig.enabled ? 'Active' : 'Disabled'}
              </p>
              <p className="text-xs text-dark-400">
                {localConfig.enabled
                  ? `Running with cron: ${localConfig.cronExpression}`
                  : 'Enable to run health checks automatically'
                }
              </p>
            </div>
          </div>
          <button
            onClick={() => setLocalConfig((c: any) => ({ ...c, enabled: !c.enabled }))}
            className={clsx(
              'relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-300',
              localConfig.enabled ? 'bg-brand-600' : 'bg-dark-600'
            )}
          >
            <span className={clsx(
              'inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-300',
              localConfig.enabled ? 'translate-x-6' : 'translate-x-1'
            )} />
          </button>
        </div>
      </div>

      {/* Stats Row */}
      {config && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="card p-4">
            <div className="flex items-center gap-2 mb-2">
              <Clock className="w-4 h-4 text-brand-400" />
              <span className="text-sm font-medium text-dark-300">Last Run</span>
            </div>
            <p className="text-dark-100 font-medium">
              {config.last_run
                ? formatDistanceToNow(new Date(config.last_run), { addSuffix: true })
                : 'Never'}
            </p>
            {config.last_run && (
              <p className="text-xs text-dark-500 mt-1">{format(new Date(config.last_run), 'PPpp')}</p>
            )}
          </div>
          <div className="card p-4">
            <div className="flex items-center gap-2 mb-2">
              <Calendar className="w-4 h-4 text-brand-400" />
              <span className="text-sm font-medium text-dark-300">Schedule</span>
            </div>
            <p className="text-dark-100 font-mono text-sm">{config.cron_expression}</p>
            <p className="text-xs text-dark-500 mt-1">UTC timezone</p>
          </div>
        </div>
      )}

      {/* Configuration */}
      <div className="card p-5 space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-dark-700">
          <Settings2 className="w-4 h-4 text-brand-400" />
          <h2 className="font-semibold text-dark-100">Schedule Configuration</h2>
        </div>

        {/* Cron Expression */}
        <div>
          <label className="label">Cron Expression</label>
          <input
            type="text"
            value={localConfig.cronExpression}
            onChange={e => setLocalConfig((c: any) => ({ ...c, cronExpression: e.target.value }))}
            className="input-field mono"
            placeholder="0 2 * * *"
          />
          <p className="text-xs text-dark-500 mt-1.5">Format: minute hour day month weekday (UTC)</p>
        </div>

        {/* Presets */}
        <div>
          <p className="text-xs text-dark-500 font-medium mb-2">Quick Presets</p>
          <div className="flex flex-wrap gap-2">
            {CRON_PRESETS.map(preset => (
              <button
                key={preset.value}
                onClick={() => setLocalConfig((c: any) => ({ ...c, cronExpression: preset.value }))}
                className={clsx(
                  'text-xs px-3 py-1.5 rounded-full border transition-all',
                  localConfig.cronExpression === preset.value
                    ? 'bg-brand-600/20 border-brand-500/50 text-brand-400'
                    : 'bg-dark-800 border-dark-700 text-dark-400 hover:border-dark-600 hover:text-dark-200'
                )}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Retry Settings */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label">Retry Attempts</label>
            <input
              type="number"
              min="0"
              max="10"
              value={localConfig.retryCount}
              onChange={e => setLocalConfig((c: any) => ({ ...c, retryCount: parseInt(e.target.value) }))}
              className="input-field"
            />
            <p className="text-xs text-dark-500 mt-1">0–10 retries on failure</p>
          </div>
          <div>
            <label className="label">Retry Delay (ms)</label>
            <input
              type="number"
              min="1000"
              max="60000"
              step="1000"
              value={localConfig.retryDelayMs}
              onChange={e => setLocalConfig((c: any) => ({ ...c, retryDelayMs: parseInt(e.target.value) }))}
              className="input-field"
            />
            <p className="text-xs text-dark-500 mt-1">1000–60000ms between retries</p>
          </div>
        </div>

        {/* Info box */}
        <div className="flex items-start gap-3 p-3 bg-dark-900/50 border border-dark-700 rounded-lg">
          <Info className="w-4 h-4 text-dark-400 shrink-0 mt-0.5" />
          <p className="text-xs text-dark-500">
            Health checks run on the server and do not require the browser to be open.
            All results are logged and available in the Health Monitor section.
          </p>
        </div>

        <button
          onClick={handleSave}
          disabled={updateMutation.isPending}
          className="btn-primary"
        >
          {updateMutation.isPending ? (
            <><RefreshCw className="w-4 h-4 animate-spin" />Saving...</>
          ) : (
            <><CheckCircle className="w-4 h-4" />Save Configuration</>
          )}
        </button>
      </div>
    </div>
  );
}
