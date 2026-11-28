import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  Activity, Play, RefreshCw, CheckCircle, XCircle, AlertTriangle,
  Clock, Database, ChevronDown, ChevronUp, Zap, BarChart3
} from 'lucide-react';
import api from '../lib/api';
import { formatDistanceToNow, format } from 'date-fns';
import clsx from 'clsx';

export default function HealthPage() {
  const qc = useQueryClient();
  const [runningAll, setRunningAll] = useState(false);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [expandedLogs, setExpandedLogs] = useState<string | null>(null);

  const { data: projectsData, isLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: () => api.get('/projects').then(r => r.data.projects),
    refetchInterval: 30000,
  });

  const { data: summary } = useQuery({
    queryKey: ['health-summary'],
    queryFn: () => api.get('/health/summary').then(r => r.data.summary),
    refetchInterval: 30000,
  });

  const { data: logsData, refetch: refetchLogs } = useQuery({
    queryKey: ['health-logs', expandedLogs],
    queryFn: () => api.get(`/health/logs/${expandedLogs}?limit=10`).then(r => r.data.logs),
    enabled: !!expandedLogs,
  });

  const projects = projectsData || [];

  const runAll = async () => {
    setRunningAll(true);
    try {
      const { data } = await api.post('/health/run-all');
      qc.invalidateQueries({ queryKey: ['projects'] });
      qc.invalidateQueries({ queryKey: ['health-summary'] });
      const healthy = data.results.filter((r: any) => r.status === 'healthy').length;
      toast.success(`Health check complete: ${healthy}/${data.results.length} healthy`);
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Health check failed');
    } finally {
      setRunningAll(false);
    }
  };

  const runSingle = async (projectId: string) => {
    setRunningId(projectId);
    try {
      const { data } = await api.post(`/health/run/${projectId}`);
      qc.invalidateQueries({ queryKey: ['projects'] });
      qc.invalidateQueries({ queryKey: ['health-summary'] });
      if (expandedLogs === projectId) refetchLogs();
      const r = data.result;
      if (r.status === 'healthy') {
        toast.success(`${r.projectName}: Healthy (${r.responseTime}ms)`);
      } else {
        toast.error(`${r.projectName}: ${r.status} - ${r.error || ''}`);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Health check failed');
    } finally {
      setRunningId(null);
    }
  };

  const getStatusIcon = (status: string, size = 'w-5 h-5') => {
    switch (status) {
      case 'healthy':
        return <CheckCircle className={clsx(size, 'text-green-400')} />;
      case 'degraded':
        return <AlertTriangle className={clsx(size, 'text-yellow-400')} />;
      case 'unhealthy':
        return <XCircle className={clsx(size, 'text-red-400')} />;
      default:
        return <Clock className={clsx(size, 'text-dark-500')} />;
    }
  };

  const getStatusClass = (status: string) =>
    clsx('badge', {
      'status-healthy': status === 'healthy',
      'status-degraded': status === 'degraded',
      'status-unhealthy': status === 'unhealthy',
      'status-unknown': status === 'unknown',
    });

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-dark-50">Health Monitor</h1>
          <p className="text-dark-400 text-sm mt-1">Check the status of all your Supabase projects</p>
        </div>
        <button
          onClick={runAll}
          disabled={runningAll || projects.length === 0}
          className="btn-primary shrink-0"
        >
          {runningAll ? (
            <><RefreshCw className="w-4 h-4 animate-spin" />Running All...</>
          ) : (
            <><Zap className="w-4 h-4" />Run All Checks</>
          )}
        </button>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Total', value: summary.total, color: 'text-dark-300', icon: Database },
            { label: 'Healthy', value: summary.healthy, color: 'text-green-400', icon: CheckCircle },
            { label: 'Degraded', value: summary.degraded, color: 'text-yellow-400', icon: AlertTriangle },
            { label: 'Unhealthy', value: summary.unhealthy, color: 'text-red-400', icon: XCircle },
          ].map(stat => (
            <div key={stat.label} className="card p-3 text-center">
              <stat.icon className={clsx('w-5 h-5 mx-auto mb-1.5', stat.color)} />
              <p className={clsx('text-2xl font-bold', stat.color)}>{stat.value}</p>
              <p className="text-xs text-dark-500">{stat.label}</p>
            </div>
          ))}
        </div>
      )}

      {/* Project Health List */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => <div key={i} className="card skeleton h-20" />)}
        </div>
      ) : projects.length === 0 ? (
        <div className="card p-12 text-center">
          <Activity className="w-10 h-10 text-dark-600 mx-auto mb-3" />
          <p className="text-dark-400">No projects to monitor</p>
        </div>
      ) : (
        <div className="space-y-3">
          {projects.map((project: any) => (
            <div key={project.id} className="card overflow-hidden">
              <div className="flex items-center gap-4 p-4">
                <div className="shrink-0">
                  {runningId === project.id ? (
                    <RefreshCw className="w-5 h-5 text-brand-400 animate-spin" />
                  ) : (
                    getStatusIcon(project.status)
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-dark-100">{project.project_name}</span>
                    <span className="text-xs text-dark-500">{project.account_name}</span>
                  </div>
                  <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                    <span className="mono text-xs text-dark-500 truncate">{project.api_url}</span>
                    {project.last_checked && (
                      <span className="flex items-center gap-1 text-xs text-dark-600 shrink-0">
                        <Clock className="w-3 h-3" />
                        {formatDistanceToNow(new Date(project.last_checked), { addSuffix: true })}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className={getStatusClass(project.status)}>
                    {project.status}
                  </span>
                  <button
                    onClick={() => runSingle(project.id)}
                    disabled={!!runningId || runningAll}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    {runningId === project.id ? (
                      <RefreshCw className="w-3 h-3 animate-spin" />
                    ) : (
                      <><Play className="w-3 h-3" />Check</>
                    )}
                  </button>
                  <button
                    onClick={() => setExpandedLogs(expandedLogs === project.id ? null : project.id)}
                    className="btn-ghost p-2"
                  >
                    {expandedLogs === project.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Expanded logs */}
              {expandedLogs === project.id && (
                <div className="border-t border-dark-700 p-4 bg-dark-900/30 animate-slide-up">
                  <div className="flex items-center gap-2 mb-3">
                    <BarChart3 className="w-4 h-4 text-dark-400" />
                    <span className="text-sm font-medium text-dark-300">Recent Health Logs</span>
                  </div>
                  {!logsData || logsData.length === 0 ? (
                    <p className="text-xs text-dark-500">No logs yet. Run a health check to start.</p>
                  ) : (
                    <div className="space-y-2">
                      {logsData.map((log: any) => (
                        <div key={log.id} className="flex items-center gap-3 text-xs py-2 border-b border-dark-700/50 last:border-0">
                          {getStatusIcon(log.status, 'w-3.5 h-3.5')}
                          <span className={clsx('font-medium capitalize', {
                            'text-green-400': log.status === 'healthy',
                            'text-yellow-400': log.status === 'degraded',
                            'text-red-400': log.status === 'unhealthy',
                          })}>{log.status}</span>
                          <span className="text-dark-500">{log.response_time_ms}ms</span>
                          <span className="text-dark-600 flex-1">
                            {format(new Date(log.checked_at), 'MMM dd, HH:mm:ss')}
                          </span>
                          {log.error && <span className="text-red-400/70 truncate max-w-[200px]">{log.error}</span>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
