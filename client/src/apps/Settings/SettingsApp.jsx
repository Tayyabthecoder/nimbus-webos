import { useMemo, useRef, useState } from 'react';
import { Check, HardDrive, Image, KeyRound, Lock, LogOut, Moon, Palette, Sun, Upload, User } from 'lucide-react';
import { mediaApi } from '../../api/mediaApi.js';
import { ACCENT_COLORS, WALLPAPERS } from '../../config/wallpapers.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useSystemStore } from '../../store/useSystemStore.js';
import { useVfsStore } from '../../store/useVfsStore.js';

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function SettingsApp() {
  const { user, lockScreen, logout, changePassword } = useAuthStore();
  const { theme, accentColor, wallpaper, updateSettings, addToast } = useSystemStore();
  const nodes = useVfsStore((s) => s.nodes);
  const uploadFile = useVfsStore((s) => s.uploadFile);
  const getRootFolderByName = useVfsStore((s) => s.getRootFolderByName);

  const [tab, setTab] = useState('appearance');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwLoading, setPwLoading] = useState(false);
  const [uploadingWp, setUploadingWp] = useState(false);
  const wpInputRef = useRef(null);

  const imageNodes = useMemo(
    () =>
      nodes.filter(
        (n) =>
          n.type === 'file' &&
          !n.isTrashed &&
          n.gridFsId &&
          (n.mimeType?.startsWith('image/') ||
            ['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes((n.extension || '').toLowerCase()))
      ),
    [nodes]
  );

  const handleUploadWallpaper = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingWp(true);
    try {
      const mediaDir = getRootFolderByName('Media');
      const created = await uploadFile(file, mediaDir?._id || null);
      if (created?.gridFsId) {
        await updateSettings({ wallpaper: `gridfs:${created.gridFsId}` });
      }
    } catch {
      // toast handled in store
    } finally {
      setUploadingWp(false);
      e.target.value = '';
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwLoading(true);
    try {
      await changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      addToast({
        title: 'Password Updated',
        message: 'Your account password has been changed.',
        type: 'success',
      });
    } catch (err) {
      addToast({
        title: 'Password Update Failed',
        message: err.message,
        type: 'error',
      });
    } finally {
      setPwLoading(false);
    }
  };

  const storageStats = useMemo(() => {
    let totalBytes = 0;
    let folders = 0;
    let files = 0;
    let trashed = 0;
    let mediaFiles = 0;

    for (const n of nodes) {
      if (n.isTrashed) trashed += 1;
      else if (n.type === 'folder') folders += 1;
      else files += 1;
      if (n.type === 'file') {
        totalBytes += n.size || 0;
        if (n.gridFsId) mediaFiles += 1;
      }
    }
    const limitBytes =
      user?.storageLimitBytes ||
      (user?.role === 'guest' ? 25 * 1024 * 1024 : 100 * 1024 * 1024);
    const pct = Math.min(100, Math.round((totalBytes / limitBytes) * 100));
    return { totalBytes, folders, files, trashed, mediaFiles, limitBytes, pct };
  }, [nodes, user]);

  const navItems = [
    { id: 'appearance', label: 'Appearance', icon: Palette },
    { id: 'wallpaper', label: 'Wallpaper', icon: Image },
    { id: 'account', label: 'Account', icon: User },
    { id: 'storage', label: 'Storage', icon: HardDrive },
  ];

  return (
    <div className="h-full flex text-xs text-[var(--text-primary)]">
      {/* Sidebar */}
      <aside className="w-44 shrink-0 border-r border-[var(--border-subtle)] bg-black/15 p-2.5 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition ${
                active
                  ? 'bg-[var(--surface-hover)] text-[var(--accent)] font-semibold'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </aside>

      {/* Panel */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {tab === 'appearance' && (
          <>
            <div>
              <h2 className="text-sm font-semibold">Theme Mode</h2>
              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                Changes apply immediately and persist in MongoDB.
              </p>
              <div className="grid grid-cols-2 gap-3 mt-3 max-w-sm">
                <button
                  type="button"
                  onClick={() => updateSettings({ theme: 'dark' })}
                  className={`p-3.5 rounded-xl border text-left transition ${
                    theme === 'dark'
                      ? 'border-[var(--accent)] bg-[var(--accent)]/10'
                      : 'border-[var(--border-subtle)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <Moon className="w-5 h-5 text-sky-400 mb-2" />
                  <p className="font-semibold">Dark Spatial</p>
                  <p className="text-[10px] text-[var(--text-secondary)]">Low-glare glass</p>
                </button>
                <button
                  type="button"
                  onClick={() => updateSettings({ theme: 'light' })}
                  className={`p-3.5 rounded-xl border text-left transition ${
                    theme === 'light'
                      ? 'border-[var(--accent)] bg-[var(--accent)]/10'
                      : 'border-[var(--border-subtle)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <Sun className="w-5 h-5 text-amber-400 mb-2" />
                  <p className="font-semibold">Light Frost</p>
                  <p className="text-[10px] text-[var(--text-secondary)]">Crisp alabaster</p>
                </button>
              </div>
            </div>

            <div>
              <h2 className="text-sm font-semibold">Accent Color</h2>
              <div className="flex items-center gap-3 mt-3">
                {ACCENT_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => updateSettings({ accentColor: c.value })}
                    className="w-9 h-9 rounded-full flex items-center justify-center border border-white/20 transition hover:scale-110"
                    style={{ backgroundColor: c.value }}
                    title={c.name}
                  >
                    {accentColor === c.value && (
                      <Check className="w-4 h-4 text-slate-950 stroke-[3]" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === 'wallpaper' && (
          <div className="space-y-6">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold">Desktop Wallpaper</h2>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                    Choose a spatial backdrop or use an image from MongoDB GridFS.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={uploadingWp}
                  onClick={() => wpInputRef.current?.click()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--accent)]/15 text-[var(--accent)] hover:bg-[var(--accent)] hover:text-slate-950 font-medium transition disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingWp ? 'Uploading...' : 'Upload Image'}</span>
                </button>
                <input
                  ref={wpInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadWallpaper}
                  className="hidden"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4">
                {WALLPAPERS.map((wp) => (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => updateSettings({ wallpaper: wp.id })}
                    className={`rounded-xl overflow-hidden border text-left transition ${
                      wallpaper === wp.id
                        ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/40'
                        : 'border-[var(--border-subtle)] opacity-85 hover:opacity-100'
                    }`}
                  >
                    <div className="h-24 w-full" style={{ background: wp.style }} />
                    <div className="px-3 py-2 bg-black/20 flex items-center justify-between">
                      <span className="font-medium text-[11px]">{wp.name}</span>
                      {wallpaper === wp.id && (
                        <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {imageNodes.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold text-[var(--text-primary)] mb-2.5">
                  Your GridFS Media Images
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {imageNodes.map((img) => {
                    const wpKey = `gridfs:${img.gridFsId}`;
                    const active = wallpaper === wpKey;
                    return (
                      <button
                        key={img._id}
                        type="button"
                        onClick={() => updateSettings({ wallpaper: wpKey })}
                        className={`rounded-xl overflow-hidden border text-left transition ${
                          active
                            ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/40'
                            : 'border-[var(--border-subtle)] opacity-85 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={mediaApi.getStreamUrl(img.gridFsId)}
                          alt={img.name}
                          className="h-24 w-full object-cover"
                        />
                        <div className="px-3 py-2 bg-black/20 flex items-center justify-between gap-2">
                          <span className="font-medium text-[11px] truncate">{img.name}</span>
                          {active && <Check className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'account' && (
          <div className="space-y-5 max-w-md">
            <div className="rounded-2xl bg-black/20 border border-[var(--border-subtle)] p-4 flex items-center gap-3.5">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center text-slate-950 font-bold text-lg"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {user?.username?.slice(0, 2).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-semibold truncate">{user?.username}</h3>
                <p className="text-[11px] text-[var(--text-secondary)] truncate">
                  {user?.email}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[var(--surface-hover)] border border-[var(--border-subtle)] text-[10px] font-mono uppercase">
                {user?.plan || user?.role}
              </span>
            </div>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={lockScreen}
                className="flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--border-subtle)] hover:bg-[var(--surface-hover)] font-medium transition"
              >
                <Lock className="w-3.5 h-3.5" /> Lock Screen
              </button>
              <button
                type="button"
                onClick={logout}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-500/15 text-rose-400 hover:bg-rose-500 hover:text-white font-medium transition"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </button>
            </div>

            {user?.role !== 'guest' && (
              <form
                onSubmit={handleChangePassword}
                className="rounded-2xl bg-black/20 border border-[var(--border-subtle)] p-4 space-y-3"
              >
                <div className="flex items-center gap-2 font-semibold text-xs">
                  <KeyRound className="w-3.5 h-3.5 text-[var(--accent)]" />
                  <span>Change Account Password</span>
                </div>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  className="w-full rounded-xl bg-black/25 border border-[var(--border-subtle)] px-3 py-2 text-xs focus:outline-none focus:border-[var(--accent)]"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (min 6 chars)"
                  className="w-full rounded-xl bg-black/25 border border-[var(--border-subtle)] px-3 py-2 text-xs focus:outline-none focus:border-[var(--accent)]"
                />
                <button
                  type="submit"
                  disabled={pwLoading}
                  className="px-4 py-2 rounded-xl font-semibold text-slate-950 transition hover:brightness-110 disabled:opacity-50"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  {pwLoading ? 'Updating...' : 'Update Password'}
                </button>
              </form>
            )}
          </div>
        )}

        {tab === 'storage' && (
          <div className="space-y-4 max-w-md">
            <div>
              <h2 className="text-sm font-semibold">MongoDB &amp; GridFS Footprint</h2>
              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                Live Virtual File System quota for your{' '}
                <span className="uppercase font-mono">{user?.plan || user?.role}</span> plan.
              </p>
            </div>

            <div className="rounded-2xl bg-black/20 border border-[var(--border-subtle)] p-4 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium">Storage Quota Used</span>
                <span className="font-mono">
                  {formatBytes(storageStats.totalBytes)} / {formatBytes(storageStats.limitBytes)} ({storageStats.pct}%)
                </span>
              </div>
              <div className="h-2 rounded-full bg-black/35 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${storageStats.pct}%`,
                    backgroundColor: storageStats.pct >= 85 ? '#F43F5E' : 'var(--accent)',
                  }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-black/20 border border-[var(--border-subtle)] p-3">
                <p className="text-[10px] text-[var(--text-secondary)]">Total Used</p>
                <p className="text-base font-bold font-mono mt-0.5">
                  {formatBytes(storageStats.totalBytes)}
                </p>
              </div>
              <div className="rounded-xl bg-black/20 border border-[var(--border-subtle)] p-3">
                <p className="text-[10px] text-[var(--text-secondary)]">Active Files / Folders</p>
                <p className="text-base font-bold font-mono mt-0.5">
                  {storageStats.files} / {storageStats.folders}
                </p>
              </div>
              <div className="rounded-xl bg-black/20 border border-[var(--border-subtle)] p-3">
                <p className="text-[10px] text-[var(--text-secondary)]">GridFS Media Items</p>
                <p className="text-base font-bold font-mono mt-0.5">
                  {storageStats.mediaFiles}
                </p>
              </div>
              <div className="rounded-xl bg-black/20 border border-[var(--border-subtle)] p-3">
                <p className="text-[10px] text-[var(--text-secondary)]">Trash Items</p>
                <p className="text-base font-bold font-mono mt-0.5">
                  {storageStats.trashed}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
