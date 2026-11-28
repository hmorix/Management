import { useState, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  Play, ChevronDown, Clock, CheckCircle, XCircle,
  Trash2, History, AlertTriangle, Database, Copy, ChevronRight
} from 'lucide-react';
import api from '../lib/api';
import { formatDistanceToNow, format } from 'date-fns';
import clsx from 'clsx';

const DEFAULT_QUERIES = [
  { label: 'Health Check', sql: `SELECT 1 as alive, NOW() as server_time, current_database() as database, version() as pg_version` },
  { label: 'DB Size', sql: `SELECT pg_size_pretty(pg_database_size(current_database())) as db_size` },
  { label: 'Active Connections', sql: `SELECT count(*) as active_connections FROM pg_stat_activity WHERE state = 'active'` },
  { label: 'Table List', sql: `SELECT table_name, table_type FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name` },
  { label: 'Row Counts', sql: `SELECT relname as table_name, n_tup_ins - n_tup_del as row_count FROM pg_stat_user_tables ORDER BY row_count DESC LIMIT 20` },
];

export default function SqlEditorPage() {
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [sql, setSql] = useState('SELECT 1 as alive, NOW() as server_time, current_database() as database');
  const [result, setResult] = useState<any>(null);
  const [executing, setExecuting] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [historyOffset, setHistoryOffset] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { data: projectsData } = useQuery({
    queryKey: ['projects'],
    queryFn: () => api.get('/projects').then(r => r.data.projects),
  });

  const projects = projectsData || [];

  const { data: historyData, refetch: refetchHistory } = useQuery({
    queryKey: ['sql-history', selectedProjectId, historyOffset],
    queryFn: () => api.get(`/sql/history/${selectedProjectId}?limit=20&offset=${historyOffset}`).then(r => r.data),
    enabled: !!selectedProjectId && showHistory,
  });

  const deleteHistoryMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/sql/history/${id}`),
    onSuccess: () => {
      refetchHistory();
      toast.success('History entry deleted');
    },
  });

  const clearHistoryMutation = useMutation({
    mutationFn: () => api.delete(`/sql/history/project/${selectedProjectId}`),
    onSuccess: () => {
      refetchHistory();
      toast.success('History cleared');
    },
  });

  const executeQuery = async () => {
    if (!selectedProjectId) {
      toast.error('Please select a project first');
      return;
    }
    if (!sql.trim()) {
      toast.error('Please enter a SQL query');
      return;
    }

    setExecuting(true);
    setResult(null);
    try {
      const { data } = await api.post('/sql/execute', {
        projectId: selectedProjectId,
        sql: sql.trim(),
        saveToHistory: true,
      });
      setResult(data);
      if (data.success) {
        toast.success(`Query executed in ${data.executionTime}ms`);
      } else {
        toast.error('Query returned an error');
      }
      if (showHistory) refetchHistory();
    } catch (err: any) {
      const msg = err.response?.data?.error || 'Execution failed';
      setResult({ success: false, error: msg, executionTime: 0 });
      toast.error(msg);
    } finally {
      setExecuting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      executeQuery();
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const start = textareaRef.current!.selectionStart;
      const end = textareaRef.current!.selectionEnd;
      const newSql = sql.substring(0, start) + '  ' + sql.substring(end);
      setSql(newSql);
      setTimeout(() => {
        textareaRef.current!.selectionStart = start + 2;
        textareaRef.current!.selectionEnd = start + 2;
      }, 0);
    }
  };

  const renderResult = () => {
    if (!result) return null;

    if (!result.success) {
      return (
        <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-lg">
          <div className="flex items-center gap-2 text-red-400 mb-2">
            <XCircle className="w-4 h-4" />
            <span className="font-medium text-sm">Query Error</span>
          </div>
          <pre className="text-red-300 text-xs mono whitespace-pre-wrap">{result.error}</pre>
          <p className="text-xs text-red-400/60 mt-2">Execution time: {result.executionTime}ms</p>
        </div>
      );
    }

    const data = result.data;
    if (Array.isArray(data) && data.length > 0) {
      const headers = Object.keys(data[0]);
      return (
        <div>
          <div className="flex items-center gap-4 mb-3">
            <span className="flex items-center gap-1.5 text-green-400 text-sm">
              <CheckCircle className="w-4 h-4" />
              {data.length} row{data.length !== 1 ? 's' : ''} returned
            </span>
            <span className="text-xs text-dark-500">in {result.executionTime}ms</span>
          </div>
          <div className="overflow-x-auto rounded-lg border border-dark-700">
            <table className="w-full text-sm">
              <thead className="bg-dark-800 border-b border-dark-700">
                <tr>
                  {headers.map(h => (
                    <th key={h} className="table-header text-left px-3 py-2 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-dark-700/50">
                {data.map((row: any, i: number) => (
                  <tr key={i} className="hover:bg-dark-800/40">
                    {headers.map(h => (
                      <td key={h} className="px-3 py-2 mono text-xs text-dark-300 whitespace-nowrap">
                        {row[h] === null ? <span className="text-dark-600">NULL</span> : String(row[h])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    return (
      <div className="flex items-center gap-2 text-green-400">
        <CheckCircle className="w-4 h-4" />
        <span className="text-sm">Query executed successfully in {result.executionTime}ms</span>
      </div>
    );
  };

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-dark-50">SQL Editor</h1>
          <p className="text-dark-400 text-sm mt-1">Execute queries against your Supabase projects</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowHistory(!showHistory)}
            className={clsx('btn-secondary', showHistory && 'bg-dark-600')}
          >
            <History className="w-4 h-4" />
            History
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Editor Panel */}
        <div className="lg:col-span-2 space-y-4">
          {/* Project Selector */}
          <div className="card p-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1">
                <label className="label">Select Project</label>
                <select
                  value={selectedProjectId}
                  onChange={e => setSelectedProjectId(e.target.value)}
                  className="input-field"
                >
                  <option value="">— Choose a project —</option>
                  {projects.map((p: any) => (
                    <option key={p.id} value={p.id}>
                      {p.account_name} / {p.project_name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:mt-6">
                <button
                  onClick={executeQuery}
                  disabled={executing || !selectedProjectId}
                  className="btn-primary w-full sm:w-auto px-6"
                >
                  {executing ? (
                    <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Running...</>
                  ) : (
                    <><Play className="w-4 h-4" />Run (Ctrl+Enter)</>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Quick Queries */}
          <div className="flex flex-wrap gap-2">
            {DEFAULT_QUERIES.map(q => (
              <button
                key={q.label}
                onClick={() => setSql(q.sql)}
                className="text-xs px-3 py-1.5 bg-dark-800 hover:bg-dark-700 border border-dark-700 hover:border-dark-600 rounded-full text-dark-400 hover:text-dark-200 transition-all"
              >
                {q.label}
              </button>
            ))}
          </div>

          {/* SQL Input */}
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2 border-b border-dark-700 bg-dark-800/50">
              <span className="text-xs text-dark-500 font-medium">SQL Query</span>
              <button
                onClick={() => navigator.clipboard.writeText(sql).then(() => toast.success('Copied!'))}
                className="btn-ghost p-1"
              >
                <Copy className="w-3 h-3" />
              </button>
            </div>
            <textarea
              ref={textareaRef}
              value={sql}
              onChange={e => setSql(e.target.value)}
              onKeyDown={handleKeyDown}
              className="sql-editor w-full bg-dark-900 text-dark-100 p-4 min-h-[200px] resize-y focus:outline-none border-0"
              placeholder="SELECT * FROM your_table LIMIT 10;"
              spellCheck={false}
            />
          </div>

          {/* Results */}
          {result !== null && (
            <div className="card p-4 animate-slide-up">
              <h3 className="text-sm font-medium text-dark-300 mb-3">Query Results</h3>
              {renderResult()}
            </div>
          )}
        </div>

        {/* History Panel */}
        {showHistory && (
          <div className="card flex flex-col h-fit max-h-[600px] animate-slide-up">
            <div className="flex items-center justify-between p-3 border-b border-dark-700">
              <h3 className="text-sm font-medium text-dark-200">Execution History</h3>
              {historyData?.history?.length > 0 && (
                <button
                  onClick={() => clearHistoryMutation.mutate()}
                  className="btn-ghost p-1 text-red-400 hover:text-red-300 text-xs"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>
            <div className="overflow-y-auto flex-1">
              {!selectedProjectId ? (
                <p className="text-xs text-dark-500 p-4 text-center">Select a project to see history</p>
              ) : !historyData?.history?.length ? (
                <p className="text-xs text-dark-500 p-4 text-center">No history yet</p>
              ) : (
                <div className="divide-y divide-dark-700/50">
                  {historyData.history.map((entry: any) => (
                    <div
                      key={entry.id}
                      className="p-3 hover:bg-dark-800/50 cursor-pointer group"
                      onClick={() => setSql(entry.query)}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 mb-1">
                            {entry.status === 'success' ? (
                              <CheckCircle className="w-3 h-3 text-green-400 shrink-0" />
                            ) : (
                              <XCircle className="w-3 h-3 text-red-400 shrink-0" />
                            )}
                            <span className="text-xs text-dark-500">
                              {entry.execution_time_ms}ms · {entry.rows_affected} rows
                            </span>
                          </div>
                          <p className="mono text-xs text-dark-300 truncate">{entry.query}</p>
                          <p className="text-xs text-dark-600 mt-1">
                            {formatDistanceToNow(new Date(entry.executed_at), { addSuffix: true })}
                          </p>
                          {entry.error && (
                            <p className="text-xs text-red-400 mt-1 truncate">{entry.error}</p>
                          )}
                        </div>
                        <button
                          onClick={(e) => { e.stopPropagation(); deleteHistoryMutation.mutate(entry.id); }}
                          className="opacity-0 group-hover:opacity-100 text-dark-500 hover:text-red-400 shrink-0 p-1"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {historyData?.total > 20 && (
              <div className="p-3 border-t border-dark-700 flex justify-between">
                <button
                  disabled={historyOffset === 0}
                  onClick={() => setHistoryOffset(o => Math.max(0, o - 20))}
                  className="btn-ghost text-xs px-2 py-1"
                >Prev</button>
                <span className="text-xs text-dark-500">
                  {historyOffset + 1}–{Math.min(historyOffset + 20, historyData.total)} of {historyData.total}
                </span>
                <button
                  disabled={historyOffset + 20 >= historyData.total}
                  onClick={() => setHistoryOffset(o => o + 20)}
                  className="btn-ghost text-xs px-2 py-1"
                >Next</button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
