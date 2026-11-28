import { useQuery } from '@tanstack/react-query';
import { Activity, Database, Server, CheckCircle, XCircle, AlertTriangle, Clock, TrendingUp } from 'lucide-react';
import api from '../lib/api';
import { formatDistanceToNow } from 'date-fns';
import clsx from 'clsx';

export default function DashboardPage() {
  const { data: summary, isLoading: summaryLoading } = useQuery({
    queryKey: ['health-summary'],
    queryFn: () => api.get('/health/summary').then(r => r.data.summary),
    refetchInterval: 60000,
  });

  const { data: projectsData, isLoading: projectsLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: () => api.get('/projects').then(r => r.data.projects),
  });

  const projects = projectsData || [];

  const stats = [
    {
      label: 'Total Projects',
      value: summary?.total || 0,
      icon: Server,
      color: 'text-blue-400',
      bg: 'bg-blue-400/10',
    },
    {
      label: 'Healthy',
      value: summary?.healthy || 0,
      icon: CheckCircle,
      color: 'text-green-400',
      bg: 'bg-green-400/10',
    },
    {
      label: 'Degraded',
      value: summary?.degraded || 0,
      icon: AlertTriangle,
      color: 'text-yellow-400',
      bg: 'bg-yellow-400/10',
    },
    {
      label: 'Unhealthy',
      value: summary?.unhealthy || 0,
      icon: XCircle,
      color: 'text-red-400',
      bg: 'bg-red-400/10',
    },
  ];

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'healthy':
        return <span className="badge status-healthy"><span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />Healthy</span>;
      case 'degraded':
        return <span className="badge status-degraded"><span className="w-1.5 h-1.5 rounded-full bg-yellow-400" />Degraded</span>;
      case 'unhealthy':
        return <span className="badge status-unhealthy"><span className="w-1.5 h-1.5 rounded-full bg-red-400" />Unhealthy</span>;
      default:
        return <span className="badge status-unknown"><span className="w-1.5 h-1.5 rounded-full bg-dark-400" />Unknown</span>;
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-dark-50">Dashboard</h1>
        <p className="text-dark-400 text-sm mt-1">Monitor all your Supabase projects</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <div key={stat.label} className="card p-4">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs text-dark-400 font-medium">{stat.label}</p>
                <p className="text-3xl font-bold text-dark-50 mt-1">
                  {summaryLoading ? (
                    <span className="skeleton inline-block w-8 h-8 rounded" />
                  ) : stat.value}
                </p>
              </div>
              <div className={clsx('p-2 rounded-lg', stat.bg)}>
                <stat.icon className={clsx('w-5 h-5', stat.color)} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Health Overview Bar */}
      {summary && summary.total > 0 && (
        <div className="card p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-dark-100 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-brand-400" />
              Overall Health
            </h2>
            <span className="text-sm text-dark-400">
              {Math.round((summary.healthy / summary.total) * 100)}% healthy
            </span>
          </div>
          <div className="flex h-3 rounded-full overflow-hidden gap-0.5">
            {summary.healthy > 0 && (
              <div
                className="bg-green-500 transition-all duration-500"
                style={{ width: `${(summary.healthy / summary.total) * 100}%` }}
              />
            )}
            {summary.degraded > 0 && (
              <div
                className="bg-yellow-500 transition-all duration-500"
                style={{ width: `${(summary.degraded / summary.total) * 100}%` }}
              />
            )}
            {summary.unhealthy > 0 && (
              <div
                className="bg-red-500 transition-all duration-500"
                style={{ width: `${(summary.unhealthy / summary.total) * 100}%` }}
              />
            )}
            {summary.unknown > 0 && (
              <div
                className="bg-dark-600 transition-all duration-500"
                style={{ width: `${(summary.unknown / summary.total) * 100}%` }}
              />
            )}
          </div>
        </div>
      )}

      {/* Projects List */}
      <div className="card">
        <div className="flex items-center justify-between p-4 border-b border-dark-700">
          <h2 className="font-semibold text-dark-100 flex items-center gap-2">
            <Database className="w-4 h-4 text-brand-400" />
            Projects Overview
          </h2>
          <span className="text-xs text-dark-500">{projects.length} projects</span>
        </div>

        {projectsLoading ? (
          <div className="p-4 space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="skeleton h-16 rounded-lg" />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="p-12 text-center">
            <Database className="w-10 h-10 text-dark-600 mx-auto mb-3" />
            <p className="text-dark-400">No projects yet</p>
            <p className="text-xs text-dark-500 mt-1">Add your first Supabase project in the Projects section</p>
          </div>
        ) : (
          <div className="divide-y divide-dark-700/50">
            {projects.map((project: any) => (
              <div key={project.id} className="flex items-center gap-4 p-4 hover:bg-dark-800/50 transition-colors">
                <div className="w-9 h-9 bg-brand-500/10 rounded-lg flex items-center justify-center shrink-0">
                  <Database className="w-4 h-4 text-brand-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-medium text-dark-100 text-sm">{project.project_name}</p>
                    <span className="text-dark-500 text-xs">·</span>
                    <p className="text-xs text-dark-400">{project.account_name}</p>
                  </div>
                  <div className="flex items-center gap-3 mt-0.5">
                    <span className="mono text-xs text-dark-500 truncate">{project.api_url}</span>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  {project.last_checked && (
                    <span className="hidden sm:flex items-center gap-1 text-xs text-dark-500">
                      <Clock className="w-3 h-3" />
                      {formatDistanceToNow(new Date(project.last_checked), { addSuffix: true })}
                    </span>
                  )}
                  {getStatusBadge(project.status)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
