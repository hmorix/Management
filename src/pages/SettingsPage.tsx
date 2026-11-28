import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { useAuthStore } from '../store/authStore';
import {
  Settings, Shield, Key, Eye, EyeOff, Lock, LogOut,
  User, Info, CheckCircle, AlertTriangle
} from 'lucide-react';
import api from '../lib/api';
import { useNavigate } from 'react-router-dom';

export default function SettingsPage() {
  const { admin, logout } = useAuthStore();
  const navigate = useNavigate();
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwStrength, setPwStrength] = useState(0);

  const changePasswordMutation = useMutation({
    mutationFn: (data: { currentPassword: string; newPassword: string }) =>
      api.post('/auth/change-password', data),
    onSuccess: () => {
      toast.success('Password changed successfully');
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error || 'Failed to change password');
    },
  });

  const checkPasswordStrength = (pw: string) => {
    let score = 0;
    if (pw.length >= 8) score++;
    if (pw.length >= 12) score++;
    if (/[A-Z]/.test(pw)) score++;
    if (/[0-9]/.test(pw)) score++;
    if (/[!@#$%^&*]/.test(pw)) score++;
    setPwStrength(score);
    return score;
  };

  const handlePasswordChange = (e: React.FormEvent) => {
    e.preventDefault();
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      toast.error('New passwords do not match');
      return;
    }
    if (pwStrength < 3) {
      toast.error('Password is too weak');
      return;
    }
    changePasswordMutation.mutate({
      currentPassword: pwForm.currentPassword,
      newPassword: pwForm.newPassword,
    });
  };

  const strengthLabels = ['', 'Very Weak', 'Weak', 'Fair', 'Good', 'Strong'];
  const strengthColors = ['', 'bg-red-500', 'bg-orange-500', 'bg-yellow-500', 'bg-blue-500', 'bg-green-500'];

  return (
    <div className="space-y-6 animate-fade-in max-w-2xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-dark-50">Settings</h1>
        <p className="text-dark-400 text-sm mt-1">Manage your account and security settings</p>
      </div>

      {/* Account Info */}
      <div className="card p-5">
        <div className="flex items-center gap-2 mb-4 pb-3 border-b border-dark-700">
          <User className="w-4 h-4 text-brand-400" />
          <h2 className="font-semibold text-dark-100">Account Information</h2>
        </div>
        <div className="space-y-3">
          <div>
            <p className="text-xs text-dark-500 font-medium mb-1">Name</p>
            <p className="text-dark-200 font-medium">{admin?.name}</p>
          </div>
          <div>
            <p className="text-xs text-dark-500 font-medium mb-1">Email</p>
            <p className="text-dark-200 font-mono">{admin?.email}</p>
          </div>
          {admin?.lastLogin && (
            <div>
              <p className="text-xs text-dark-500 font-medium mb-1">Last Login</p>
              <p className="text-dark-400 text-sm">{new Date(admin.lastLogin).toLocaleString()}</p>
            </div>
          )}
        </div>
      </div>

      {/* Change Password */}
      <div className="card p-5">
        <div className="flex items-center gap-2 mb-4 pb-3 border-b border-dark-700">
          <Key className="w-4 h-4 text-brand-400" />
          <h2 className="font-semibold text-dark-100">Change Password</h2>
        </div>

        <form onSubmit={handlePasswordChange} className="space-y-4">
          <div>
            <label className="label">Current Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-dark-500" />
              <input
                type={showCurrentPw ? 'text' : 'password'}
                value={pwForm.currentPassword}
                onChange={e => setPwForm(f => ({ ...f, currentPassword: e.target.value }))}
                className="input-field pl-10 pr-10"
                placeholder="Enter current password"
                required
              />
              <button type="button" onClick={() => setShowCurrentPw(!showCurrentPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-dark-500">
                {showCurrentPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="label">New Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-dark-500" />
              <input
                type={showNewPw ? 'text' : 'password'}
                value={pwForm.newPassword}
                onChange={e => { setPwForm(f => ({ ...f, newPassword: e.target.value })); checkPasswordStrength(e.target.value); }}
                className="input-field pl-10 pr-10"
                placeholder="Min 8 chars, uppercase, number, symbol"
                required
              />
              <button type="button" onClick={() => setShowNewPw(!showNewPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-dark-500">
                {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {pwForm.newPassword && (
              <div className="mt-2">
                <div className="flex gap-1 mb-1">
                  {[1, 2, 3, 4, 5].map(i => (
                    <div key={i} className={`h-1 flex-1 rounded-full transition-colors ${i <= pwStrength ? strengthColors[pwStrength] : 'bg-dark-700'}`} />
                  ))}
                </div>
                <p className={`text-xs ${pwStrength >= 4 ? 'text-green-400' : pwStrength >= 3 ? 'text-blue-400' : 'text-orange-400'}`}>
                  {strengthLabels[pwStrength] || 'Enter a password'}
                </p>
              </div>
            )}
          </div>

          <div>
            <label className="label">Confirm New Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-dark-500" />
              <input
                type="password"
                value={pwForm.confirmPassword}
                onChange={e => setPwForm(f => ({ ...f, confirmPassword: e.target.value }))}
                className="input-field pl-10"
                placeholder="Re-enter new password"
                required
              />
              {pwForm.confirmPassword && pwForm.newPassword === pwForm.confirmPassword && (
                <CheckCircle className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-green-400" />
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={changePasswordMutation.isPending}
            className="btn-primary"
          >
            {changePasswordMutation.isPending ? 'Changing...' : 'Change Password'}
          </button>
        </form>
      </div>

      {/* Security Info */}
      <div className="card p-5">
        <div className="flex items-center gap-2 mb-4 pb-3 border-b border-dark-700">
          <Shield className="w-4 h-4 text-brand-400" />
          <h2 className="font-semibold text-dark-100">Security Information</h2>
        </div>
        <div className="space-y-3">
          {[
            { icon: CheckCircle, text: 'Passwords hashed with bcrypt (cost factor 12)', color: 'text-green-400' },
            { icon: CheckCircle, text: 'Secrets encrypted with AES-256-GCM', color: 'text-green-400' },
            { icon: CheckCircle, text: 'JWT tokens expire after 24 hours', color: 'text-green-400' },
            { icon: CheckCircle, text: 'Rate limiting on all API endpoints', color: 'text-green-400' },
            { icon: CheckCircle, text: 'No secrets exposed in frontend or logs', color: 'text-green-400' },
            { icon: AlertTriangle, text: 'Change default admin password if not done', color: 'text-yellow-400' },
          ].map((item, i) => (
            <div key={i} className="flex items-center gap-2">
              <item.icon className={`w-4 h-4 ${item.color} shrink-0`} />
              <span className="text-sm text-dark-300">{item.text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Danger Zone */}
      <div className="card p-5 border-red-500/20">
        <div className="flex items-center gap-2 mb-4 pb-3 border-b border-dark-700">
          <AlertTriangle className="w-4 h-4 text-red-400" />
          <h2 className="font-semibold text-dark-100">Session</h2>
        </div>
        <button
          onClick={() => { logout(); navigate('/login'); }}
          className="btn-danger"
        >
          <LogOut className="w-4 h-4" />
          Sign Out of All Sessions
        </button>
        <p className="text-xs text-dark-500 mt-2">This will log you out immediately.</p>
      </div>
    </div>
  );
}
