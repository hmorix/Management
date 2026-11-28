import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  Plus, Edit2, Trash2, ExternalLink, Server, Eye, EyeOff,
  Copy, ChevronDown, ChevronUp, Database, GripVertical, Search, X, Save
} from 'lucide-react';
import api from '../lib/api';
import clsx from 'clsx';

interface Project {
  id: string;
  account_name: string;
  project_name: string;
  project_id: string;
  api_url: string;
  live_url?: string;
  status: string;
  last_checked?: string;
  notes?: string;
  sort_order: number;
}

const emptyForm = {
  accountName: '',
  projectName: '',
  projectId: '',
  apiUrl: '',
  secretKey: '',
  dbConnection: '',
  liveUrl: '',
  notes: '',
};

export default function ProjectsPage() {
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editProject, setEditProject] = useState<Project | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const { data: projectsData, isLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: () => api.get('/projects').then(r => r.data.projects),
  });

  const projects: Project[] = projectsData || [];

  const filteredProjects = projects.filter(p =>
    p.project_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.account_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.api_url.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const createMutation = useMutation({
    mutationFn: (data: typeof emptyForm) => api.post('/projects', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['projects'] });
      toast.success('Project created successfully');
      closeModal();
    },
    onError: (err: any) => toast.error(err.response?.data?.error || 'Failed to create project'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<typeof emptyForm> }) =>
      api.put(`/projects/${id}`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['projects'] });
      toast.success('Project updated successfully');
      closeModal();
    },
    onError: (err: any) => toast.error(err.response?.data?.error || 'Failed to update project'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/projects/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['projects'] });
      toast.success('Project deleted');
      setDeleteConfirm(null);
    },
    onError: (err: any) => toast.error(err.response?.data?.error || 'Failed to delete project'),
  });

  const openCreate = () => {
    setEditProject(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (p: Project) => {
    setEditProject(p);
    setForm({
      accountName: p.account_name,
      projectName: p.project_name,
      projectId: p.project_id,
      apiUrl: p.api_url,
      secretKey: '',
      dbConnection: '',
      liveUrl: p.live_url || '',
      notes: p.notes || '',
    });
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditProject(null);
    setForm(emptyForm);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editProject) {
      const updateData: any = { ...form };
      if (!form.secretKey) delete updateData.secretKey;
      if (!form.dbConnection) delete updateData.dbConnection;
      updateMutation.mutate({ id: editProject.id, data: updateData });
    } else {
      createMutation.mutate(form);
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text).then(() => toast.success(`${label} copied`));
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'healthy': return 'bg-green-400';
      case 'degraded': return 'bg-yellow-400';
      case 'unhealthy': return 'bg-red-400';
      default: return 'bg-dark-500';
    }
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-dark-50">Projects</h1>
          <p className="text-dark-400 text-sm mt-1">Manage your Supabase accounts and projects</p>
        </div>
        <button onClick={openCreate} className="btn-primary shrink-0">
          <Plus className="w-4 h-4" />
          Add Project
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-dark-500" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search projects..."
          className="input-field pl-10 pr-10"
        />
        {searchQuery && (
          <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-dark-500 hover:text-dark-300">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Projects List */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => <div key={i} className="card skeleton h-20" />)}
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="card p-12 text-center">
          <Server className="w-12 h-12 text-dark-600 mx-auto mb-4" />
          <p className="text-dark-300 font-medium">No projects found</p>
          <p className="text-dark-500 text-sm mt-1">
            {searchQuery ? 'Try a different search term' : 'Click "Add Project" to get started'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredProjects.map((project) => (
            <div key={project.id} className="card-hover overflow-hidden">
              {/* Main row */}
              <div className="flex items-center gap-4 p-4">
                <div className="relative shrink-0">
                  <div className="w-10 h-10 bg-brand-500/10 rounded-xl flex items-center justify-center">
                    <Database className="w-5 h-5 text-brand-400" />
                  </div>
                  <span className={clsx('absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-dark-800', getStatusColor(project.status))} />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-dark-100">{project.project_name}</span>
                    <span className="text-xs bg-dark-700 text-dark-400 px-2 py-0.5 rounded-full">{project.account_name}</span>
                  </div>
                  <p className="text-xs text-dark-500 mono truncate mt-0.5">{project.api_url}</p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {project.live_url && (
                    <a
                      href={project.live_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-ghost p-2"
                      title="Open live site"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                  <button onClick={() => openEdit(project)} className="btn-ghost p-2" title="Edit">
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setDeleteConfirm(project.id)}
                    className="btn-ghost p-2 text-red-400 hover:text-red-300 hover:bg-red-500/10"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setExpandedId(expandedId === project.id ? null : project.id)}
                    className="btn-ghost p-2"
                  >
                    {expandedId === project.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Expanded details */}
              {expandedId === project.id && (
                <div className="border-t border-dark-700 p-4 bg-dark-900/30 space-y-3 animate-slide-up">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <InfoRow label="Project ID" value={project.project_id} onCopy={() => copyToClipboard(project.project_id, 'Project ID')} />
                    <InfoRow label="API URL" value={project.api_url} onCopy={() => copyToClipboard(project.api_url, 'API URL')} />
                    {project.live_url && (
                      <InfoRow label="Live URL" value={project.live_url} onCopy={() => copyToClipboard(project.live_url!, 'Live URL')} />
                    )}
                    <div>
                      <p className="text-xs text-dark-500 font-medium mb-1">Secret Key</p>
                      <div className="flex items-center gap-2">
                        <span className="mono text-sm text-dark-400 flex-1">
                          {showSecrets[project.id + '_secret'] ? '(stored encrypted)' : '••••••••••••••••'}
                        </span>
                        <button
                          onClick={() => setShowSecrets(s => ({ ...s, [project.id + '_secret']: !s[project.id + '_secret'] }))}
                          className="text-dark-500 hover:text-dark-300"
                        >
                          {showSecrets[project.id + '_secret'] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  </div>
                  {project.notes && (
                    <div className="p-3 bg-dark-800 rounded-lg">
                      <p className="text-xs text-dark-500 font-medium mb-1">Notes</p>
                      <p className="text-sm text-dark-300">{project.notes}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-dark-950/80 flex items-center justify-center z-50 p-4">
          <div className="card p-6 max-w-sm w-full animate-slide-up">
            <h3 className="font-semibold text-dark-100 mb-2">Delete Project?</h3>
            <p className="text-sm text-dark-400 mb-6">
              This will permanently delete the project and all its SQL history and health logs.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setDeleteConfirm(null)}
                className="btn-secondary flex-1 justify-center"
              >
                Cancel
              </button>
              <button
                onClick={() => deleteConfirm && deleteMutation.mutate(deleteConfirm)}
                disabled={deleteMutation.isPending}
                className="btn-danger flex-1 justify-center"
              >
                {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-dark-950/80 flex items-start justify-center z-50 p-4 overflow-y-auto">
          <div className="card w-full max-w-lg my-4 animate-slide-up">
            <div className="flex items-center justify-between p-4 border-b border-dark-700">
              <h2 className="font-semibold text-dark-100">
                {editProject ? 'Edit Project' : 'Add New Project'}
              </h2>
              <button onClick={closeModal} className="btn-ghost p-1">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Account Name *</label>
                  <input
                    type="text"
                    value={form.accountName}
                    onChange={e => setForm(f => ({ ...f, accountName: e.target.value }))}
                    className="input-field"
                    placeholder="My Company"
                    required
                  />
                </div>
                <div>
                  <label className="label">Project Name *</label>
                  <input
                    type="text"
                    value={form.projectName}
                    onChange={e => setForm(f => ({ ...f, projectName: e.target.value }))}
                    className="input-field"
                    placeholder="Production DB"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="label">Project ID *</label>
                <input
                  type="text"
                  value={form.projectId}
                  onChange={e => setForm(f => ({ ...f, projectId: e.target.value }))}
                  className="input-field mono"
                  placeholder="abcdefghijklmnop"
                  required
                />
              </div>

              <div>
                <label className="label">API URL *</label>
                <input
                  type="url"
                  value={form.apiUrl}
                  onChange={e => setForm(f => ({ ...f, apiUrl: e.target.value }))}
                  className="input-field mono"
                  placeholder="https://xxxx.supabase.co"
                  required
                />
              </div>

              <div>
                <label className="label">
                  Service Role Key {editProject ? '(leave blank to keep existing)' : '*'}
                </label>
                <input
                  type="password"
                  value={form.secretKey}
                  onChange={e => setForm(f => ({ ...f, secretKey: e.target.value }))}
                  className="input-field mono"
                  placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                  required={!editProject}
                />
                <p className="text-xs text-dark-500 mt-1">🔒 Encrypted with AES-256-GCM before storage</p>
              </div>

              <div>
                <label className="label">
                  Database Connection String {editProject ? '(leave blank to keep existing)' : '*'}
                </label>
                <input
                  type="password"
                  value={form.dbConnection}
                  onChange={e => setForm(f => ({ ...f, dbConnection: e.target.value }))}
                  className="input-field mono"
                  placeholder="postgresql://postgres:password@db.xxxx.supabase.co:5432/postgres"
                  required={!editProject}
                />
              </div>

              <div>
                <label className="label">Live Website URL</label>
                <input
                  type="url"
                  value={form.liveUrl}
                  onChange={e => setForm(f => ({ ...f, liveUrl: e.target.value }))}
                  className="input-field"
                  placeholder="https://myapp.com"
                />
              </div>

              <div>
                <label className="label">Notes</label>
                <textarea
                  value={form.notes}
                  onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                  className="input-field resize-none"
                  rows={3}
                  placeholder="Optional notes about this project..."
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={closeModal} className="btn-secondary flex-1 justify-center">
                  Cancel
                </button>
                <button type="submit" disabled={isSaving} className="btn-primary flex-1 justify-center">
                  {isSaving ? (
                    <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Saving...</>
                  ) : (
                    <><Save className="w-4 h-4" />{editProject ? 'Update' : 'Create'}</>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function InfoRow({ label, value, onCopy }: { label: string; value: string; onCopy: () => void }) {
  return (
    <div>
      <p className="text-xs text-dark-500 font-medium mb-1">{label}</p>
      <div className="flex items-center gap-2">
        <span className="mono text-sm text-dark-300 truncate flex-1">{value}</span>
        <button onClick={onCopy} className="text-dark-500 hover:text-dark-300 shrink-0">
          <Copy className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
