import { useState } from 'react';
import { ArrowRight, Cpu, Lock, Sparkles, UserCheck, UserPlus } from 'lucide-react';
import { getWallpaperStyle } from '../../config/wallpapers.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useSystemStore } from '../../store/useSystemStore.js';

export function LockScreen() {
  const {
    user,
    isAuthenticated,
    isLocked,
    authLoading,
    authError,
    login,
    register,
    loginAsGuest,
    unlockScreen,
    unlockWithPassword,
    logout,
    clearError,
  } = useAuthStore();
  const wallpaper = useSystemStore((s) => s.wallpaper);

  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [unlockPassword, setUnlockPassword] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isAuthenticated && isLocked) {
      if (user?.role === 'guest') {
        unlockScreen();
        return;
      }
      const ok = await unlockWithPassword(unlockPassword);
      if (ok) setUnlockPassword('');
      return;
    }
    if (mode === 'login') {
      await login({ identifier, password });
    } else {
      await register({ username, email, password });
    }
  };

  const switchMode = (nextMode) => {
    clearError();
    setMode(nextMode);
  };

  return (
    <div
      className="fixed inset-0 flex items-center justify-center p-4 transition-all duration-500"
      style={{ background: getWallpaperStyle(wallpaper) }}
    >
      <div className="absolute inset-0 bg-slate-950/45 backdrop-blur-2xl" />

      <div className="relative z-10 w-full max-w-md os-glass rounded-3xl p-7 shadow-2xl animate-os-in">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center bg-white/10 border border-white/15 mb-3 shadow-lg">
            {isAuthenticated && isLocked ? (
              <Lock className="w-7 h-7 text-[var(--accent)]" />
            ) : (
              <Cpu className="w-7 h-7 text-[var(--accent)]" />
            )}
          </div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
            {isAuthenticated && isLocked ? `Locked — ${user?.username}` : 'WebOS Desktop'}
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-1">
            {isAuthenticated && isLocked
              ? 'Session paused. Resume workspace or switch account.'
              : 'MERN Cloud Operating System with MongoDB & GridFS'}
          </p>
        </div>

        {authError && (
          <div className="mb-4 rounded-xl bg-rose-500/15 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-200">
            {authError}
          </div>
        )}

        {isAuthenticated && isLocked ? (
          <form onSubmit={handleSubmit} className="space-y-3">
            {user?.role !== 'guest' && (
              <div>
                <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                  Enter Password to Unlock
                </label>
                <input
                  type="password"
                  required
                  autoFocus
                  value={unlockPassword}
                  onChange={(e) => setUnlockPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl bg-black/25 border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-slate-500 focus:outline-none focus:border-[var(--accent)]"
                />
              </div>
            )}
            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-2.5 px-4 rounded-xl font-medium text-sm text-slate-950 flex items-center justify-center gap-2 transition hover:brightness-110 disabled:opacity-50"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <UserCheck className="w-4 h-4" />
              {authLoading ? 'Verifying...' : 'Resume Workspace'}
            </button>
            <button
              type="button"
              onClick={() => {
                setUnlockPassword('');
                logout();
              }}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)] transition"
            >
              Sign Out &amp; Switch User
            </button>
          </form>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-black/25 border border-[var(--border-subtle)] mb-5">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`py-1.5 rounded-lg text-xs font-medium transition ${
                  mode === 'login'
                    ? 'bg-white/15 text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`py-1.5 rounded-lg text-xs font-medium transition ${
                  mode === 'register'
                    ? 'bg-white/15 text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === 'register' ? (
                <>
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                      Username
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="e.g. bilal_dev"
                      className="w-full rounded-xl bg-black/25 border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-slate-500 focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-xl bg-black/25 border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-slate-500 focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                    Username or Email
                  </label>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Enter username or email"
                    className="w-full rounded-xl bg-black/25 border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-slate-500 focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl bg-black/25 border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-slate-500 focus:outline-none focus:border-[var(--accent)]"
                />
              </div>

              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-2.5 px-4 rounded-xl font-semibold text-sm text-slate-950 flex items-center justify-center gap-2 transition hover:brightness-110 disabled:opacity-50"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                {mode === 'login' ? (
                  <>
                    <span>{authLoading ? 'Signing In...' : 'Boot Desktop'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>{authLoading ? 'Creating Workspace...' : 'Create & Boot'}</span>
                  </>
                )}
              </button>
            </form>

            <div className="relative my-5">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-[var(--border-subtle)]" />
              </div>
              <div className="relative flex justify-center text-[11px]">
                <span className="px-2.5 rounded-full bg-slate-900/80 text-[var(--text-secondary)]">
                  Portfolio Quick Access
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={authLoading}
              onClick={loginAsGuest}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-[var(--text-primary)] bg-white/10 hover:bg-white/15 border border-white/15 flex items-center justify-center gap-2 transition disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4 text-[var(--accent)]" />
              Continue as Guest (1-Click Demo)
            </button>
          </>
        )}
      </div>
    </div>
  );
}
