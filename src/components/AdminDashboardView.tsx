import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import {
  isValidEmail,
  isValidPassword,
  isValidUsername,
  type AdminOverviewStats,
  type AdminSettingsView,
  type PublicUser,
  type SavedLayoutSummary,
  type ScanLogEntry,
} from '../lib/authTypes';

interface AdminDashboardViewProps {
  authToken: string;
}

interface AdminOverviewPayload {
  stats: AdminOverviewStats;
  users: PublicUser[];
  settings: AdminSettingsView;
  scanLogs: ScanLogEntry[];
  layouts: SavedLayoutSummary[];
}

function formatDate(iso: string | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatDateTime(iso: string | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AdminDashboardView({ authToken }: AdminDashboardViewProps) {
  const [data, setData] = useState<AdminOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [showAddUser, setShowAddUser] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingUser, setSavingUser] = useState(false);

  const [savingSettings, setSavingSettings] = useState(false);

  const authHeaders = useCallback(
    () => ({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authToken}`,
    }),
    [authToken]
  );

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const payload = (await res.json().catch(() => ({}))) as AdminOverviewPayload & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(payload.error || 'Could not load admin dashboard.');
      }
      setData(payload);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load admin data.');
    } finally {
      setLoading(false);
    }
  }, [authToken]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => {
      setNotice((curr) => (curr === msg ? null : curr));
    }, 3000);
  };

  const handleToggleUserStatus = async (user: PublicUser) => {
    setError(null);
    const nextStatus = user.status === 'active' ? 'suspended' : 'active';
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(user.id)}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ status: nextStatus }),
      });
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(payload.error || 'Failed to update user.');
      flashNotice(`${user.username} marked ${nextStatus}.`);
      await loadOverview();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not update user.');
    }
  };

  const handleDeleteUser = async (user: PublicUser) => {
    setError(null);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(user.id)}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(payload.error || 'Failed to delete user.');
      flashNotice(`Deleted account ${user.username}.`);
      await loadOverview();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not delete user.');
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isValidUsername(newUsername)) {
      setError('Username must be 3–32 characters (letters, numbers, dots, underscores, or hyphens).');
      return;
    }
    if (!isValidEmail(newEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!isValidPassword(newPassword)) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    setSavingUser(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          username: newUsername.trim(),
          email: newEmail.trim(),
          password: newPassword,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(payload.error || 'Could not create user.');
      setNewUsername('');
      setNewEmail('');
      setNewPassword('');
      setShowAddUser(false);
      flashNotice('User account created.');
      await loadOverview();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create user.');
    } finally {
      setSavingUser(false);
    }
  };

  const handleSaveSettings = async (overrideSignups?: boolean) => {
    if (!data) return;
    setError(null);
    setSavingSettings(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({
          allowSignups:
            typeof overrideSignups === 'boolean' ? overrideSignups : data.settings.allowSignups,
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(payload.error || 'Could not save settings.');
      flashNotice('Admin settings saved.');
      await loadOverview();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleDeleteLayout = async (layout: SavedLayoutSummary) => {
    setError(null);
    try {
      const res = await fetch(`/api/admin/layouts/${encodeURIComponent(layout.id)}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(payload.error || 'Could not delete layout.');
      flashNotice(`Removed "${layout.name}".`);
      await loadOverview();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete layout.');
    }
  };

  if (loading && !data) {
    return (
      <div className="h-full w-full flex items-center justify-center bg-[#F4F5F7]">
        <div className="flex items-center gap-2 text-sm text-[#5A6475]">
          <Loader2 className="w-4 h-4 animate-spin text-[#1D4ED8]" aria-hidden="true" />
          Loading admin dashboard…
        </div>
      </div>
    );
  }

  return (
    <div className="h-full w-full overflow-y-auto bg-[#F4F5F7] p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#1D4ED8]" aria-hidden="true" />
              <h1 className="font-display text-xl font-semibold text-[#14181F]">
                Admin Dashboard
              </h1>
            </div>
            <p className="text-xs text-[#5A6475] mt-1">
              Owner-only controls for user access, saved layouts, and recent drawing scans.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadOverview()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium text-[#14181F] bg-white hover:bg-[#EBEEF2] border border-[#DCE1E8] rounded-lg transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-center gap-2 px-4 py-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="flex items-center gap-2 px-4 py-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800"
          >
            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}

        {data && (
          <>
            {/* KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-[#DCE1E8] rounded-xl p-4">
                <div className="text-xs text-[#5A6475]">Total Users</div>
                <div className="font-mono text-2xl font-semibold text-[#14181F] mt-1 tabular-nums">
                  {data.stats.totalUsers}
                </div>
                <div className="text-[11px] text-[#5A6475] mt-1">
                  {data.stats.activeUsers} active · {data.stats.suspendedUsers} suspended
                </div>
              </div>
              <div className="bg-white border border-[#DCE1E8] rounded-xl p-4">
                <div className="text-xs text-[#5A6475]">Drawing Scans</div>
                <div className="font-mono text-2xl font-semibold text-[#14181F] mt-1 tabular-nums">
                  {data.stats.totalScans}
                </div>
                <div className="text-[11px] text-[#5A6475] mt-1">Recent logged runs</div>
              </div>
              <div className="bg-white border border-[#DCE1E8] rounded-xl p-4">
                <div className="text-xs text-[#5A6475]">Saved Layouts</div>
                <div className="font-mono text-2xl font-semibold text-[#14181F] mt-1 tabular-nums">
                  {data.stats.totalSavedLayouts}
                </div>
                <div className="text-[11px] text-[#5A6475] mt-1">Across user accounts</div>
              </div>
              <div className="bg-white border border-[#DCE1E8] rounded-xl p-4">
                <div className="text-xs text-[#5A6475]">Drawing Analysis</div>
                <div className="text-lg font-semibold text-[#14181F] mt-1.5">
                  {data.stats.serviceReady ? 'Ready' : 'Unavailable'}
                </div>
                <div className="text-[11px] text-[#5A6475] mt-1">
                  Automated service status
                </div>
              </div>
            </div>

            {/* Service & Access Settings */}
            <section className="bg-white border border-[#DCE1E8] rounded-xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-sm font-semibold text-[#14181F]">
                    Service &amp; Access Settings
                  </h2>
                  <p className="text-xs text-[#5A6475] mt-0.5">
                    Control whether new users can create accounts. Analysis runs automatically on the server.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className={`px-2.5 py-1 rounded-md border text-[11px] font-medium ${
                      data.settings.serviceReady
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-amber-50 border-amber-200 text-amber-800'
                    }`}
                  >
                    Analysis: {data.settings.serviceReady ? 'Ready' : 'Unavailable'}
                  </span>
                  <label className="inline-flex items-center gap-2 text-xs text-[#14181F] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={data.settings.allowSignups}
                      disabled={savingSettings}
                      onChange={(e) => void handleSaveSettings(e.target.checked)}
                      className="accent-[#1D4ED8]"
                    />
                    Allow public sign-ups
                  </label>
                  <button
                    type="button"
                    onClick={() => void handleSaveSettings()}
                    disabled={savingSettings}
                    className="h-9 px-4 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {savingSettings ? 'Saving…' : 'Save Settings'}
                  </button>
                </div>
              </div>
            </section>

            {/* User Management */}
            <section className="bg-white border border-[#DCE1E8] rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#EBEEF2] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-[#14181F]">User Accounts</h2>
                  <p className="text-xs text-[#5A6475] mt-0.5">
                    Manage saved logins. Suspending a user immediately revokes their active session.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddUser((v) => !v)}
                  className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Add User
                </button>
              </div>

              {showAddUser && (
                <form
                  onSubmit={handleCreateUser}
                  className="px-5 py-4 bg-[#FAFBFD] border-b border-[#EBEEF2] grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
                >
                  <div>
                    <label className="block text-[11px] font-medium text-[#5A6475] mb-1">
                      Username
                    </label>
                    <input
                      type="text"
                      value={newUsername}
                      onChange={(e) => setNewUsername(e.target.value)}
                      placeholder="username"
                      className="w-full h-9 px-3 text-xs bg-white border border-[#DCE1E8] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#5A6475] mb-1">
                      Email
                    </label>
                    <input
                      type="email"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder="user@example.com"
                      className="w-full h-9 px-3 text-xs bg-white border border-[#DCE1E8] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#5A6475] mb-1">
                      Password
                    </label>
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Min 8 characters"
                      className="w-full h-9 px-3 text-xs bg-white border border-[#DCE1E8] rounded-lg"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={savingUser}
                      className="flex-1 h-9 px-3 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg cursor-pointer"
                    >
                      {savingUser ? 'Creating…' : 'Create'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddUser(false)}
                      className="h-9 px-3 text-xs text-[#5A6475] hover:bg-[#EBEEF2] rounded-lg cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#EBEEF2] text-[#5A6475] bg-[#FAFBFD]">
                      <th className="py-2.5 px-5 font-medium">Username</th>
                      <th className="py-2.5 px-4 font-medium">Email</th>
                      <th className="py-2.5 px-4 font-medium">Role</th>
                      <th className="py-2.5 px-4 font-medium">Status</th>
                      <th className="py-2.5 px-4 font-medium text-right">Scans</th>
                      <th className="py-2.5 px-4 font-medium">Joined</th>
                      <th className="py-2.5 px-5 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.users.map((u) => (
                      <tr key={u.id} className="border-b border-[#F1F3F6] last:border-b-0">
                        <td className="py-3 px-5 font-medium text-[#14181F]">{u.username}</td>
                        <td className="py-3 px-4 text-[#5A6475]">{u.email}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium ${
                              u.role === 'admin'
                                ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                                : 'bg-[#F4F5F7] text-[#5A6475]'
                            }`}
                          >
                            {u.role}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium ${
                              u.status === 'active'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-red-50 text-red-700'
                            }`}
                          >
                            {u.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#14181F]">
                          {u.scanCount}
                        </td>
                        <td className="py-3 px-4 text-[#5A6475]">{formatDate(u.createdAt)}</td>
                        <td className="py-3 px-5 text-right">
                          {u.role === 'admin' ? (
                            <span className="text-[11px] text-[#94A3B8]">Owner</span>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => void handleToggleUserStatus(u)}
                                title={u.status === 'active' ? 'Suspend user' : 'Activate user'}
                                className="p-1.5 rounded-md text-[#5A6475] hover:text-[#14181F] hover:bg-[#F4F5F7] cursor-pointer"
                              >
                                {u.status === 'active' ? (
                                  <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                                ) : (
                                  <UserCheck className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleDeleteUser(u)}
                                title="Delete user"
                                className="p-1.5 rounded-md text-[#5A6475] hover:text-red-600 hover:bg-red-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                    {data.users.length === 0 && (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-[#5A6475]">
                          No users registered yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Saved Layouts & Recent Scans */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="bg-white border border-[#DCE1E8] rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#EBEEF2]">
                  <h2 className="text-sm font-semibold text-[#14181F]">Saved User Layouts</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#EBEEF2] text-[#5A6475] bg-[#FAFBFD]">
                        <th className="py-2 px-4 font-medium">Layout</th>
                        <th className="py-2 px-3 font-medium">Owner</th>
                        <th className="py-2 px-3 font-medium text-right">Objects</th>
                        <th className="py-2 px-4 font-medium text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.layouts.map((l) => (
                        <tr key={l.id} className="border-b border-[#F1F3F6] last:border-b-0">
                          <td className="py-2.5 px-4 font-medium text-[#14181F]">{l.name}</td>
                          <td className="py-2.5 px-3 text-[#5A6475]">{l.ownerUsername}</td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#5A6475]">
                            {l.objectCount}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => void handleDeleteLayout(l)}
                              title="Delete layout"
                              className="p-1 rounded text-[#5A6475] hover:text-red-600 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      ))}
                      {data.layouts.length === 0 && (
                        <tr>
                          <td colSpan={4} className="py-6 text-center text-[#5A6475]">
                            No saved layouts yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="bg-white border border-[#DCE1E8] rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#EBEEF2]">
                  <h2 className="text-sm font-semibold text-[#14181F]">Recent Drawing Scans</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#EBEEF2] text-[#5A6475] bg-[#FAFBFD]">
                        <th className="py-2 px-4 font-medium">File</th>
                        <th className="py-2 px-3 font-medium">User</th>
                        <th className="py-2 px-3 font-medium">Status</th>
                        <th className="py-2 px-4 font-medium text-right">Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.scanLogs.map((log) => (
                        <tr key={log.id} className="border-b border-[#F1F3F6] last:border-b-0">
                          <td className="py-2.5 px-4 font-medium text-[#14181F] max-w-[140px] truncate">
                            {log.fileName}
                          </td>
                          <td className="py-2.5 px-3 text-[#5A6475]">{log.username}</td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-medium ${
                                log.status === 'success'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-red-50 text-red-700'
                              }`}
                            >
                              {log.status}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-right text-[#5A6475] whitespace-nowrap">
                            {formatDateTime(log.createdAt)}
                          </td>
                        </tr>
                      ))}
                      {data.scanLogs.length === 0 && (
                        <tr>
                          <td colSpan={4} className="py-6 text-center text-[#5A6475]">
                            No drawing scans recorded yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
