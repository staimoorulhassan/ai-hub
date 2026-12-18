import React, { useEffect, useState } from 'react';
import { useHubStore } from './store';
import { DashboardPage } from './pages/Dashboard';
import { TasksPage } from './pages/Tasks';
import { ApiKeysPage } from './pages/ApiKeys';
import { ProvidersPage } from './pages/Providers';
import { RouterPage } from './pages/Router';
import { GatewayPage } from './pages/Gateway';
import { SocialPage } from './pages/Social';
import { AuditPage } from './pages/Audit';
import { SettingsPage } from './pages/Settings';
import { clsx } from 'clsx';

const navItems = [
  { id: 'dashboard', label: 'Dashboard', icon: '📊' },
  { id: 'tasks', label: 'Tasks & Budgets', icon: '📋' },
  { id: 'keys', label: 'API Keys', icon: '🔑' },
  { id: 'router', label: 'AI Router', icon: '🔀' },
  { id: 'providers', label: 'Providers', icon: '🔌' },
  { id: 'gateway', label: 'API Gateway', icon: '🌐' },
  { id: 'social', label: 'Social Publishing', icon: '📱' },
  { id: 'audit', label: 'Monthly Audit', icon: '📑' },
  { id: 'settings', label: 'Settings', icon: '⚙️' },
];

function LoginScreen() {
  const { login, authLoading, authError } = useHubStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const submit = (e: React.FormEvent) => { e.preventDefault(); login(email, password); };
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-violet-950 flex items-center justify-center p-6">
      <form onSubmit={submit} className="w-full max-w-sm bg-white rounded-2xl shadow-2xl p-8 space-y-4">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 via-violet-600 to-purple-600 flex items-center justify-center">
            <span className="text-white text-base font-bold">Q</span>
          </div>
          <div>
            <h1 className="text-base font-bold text-gray-900 leading-tight">Quantum AI Hub</h1>
            <p className="text-[11px] text-gray-400">Admin sign-in</p>
          </div>
        </div>
        {authError && <div className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{authError}</div>}
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Email</label>
          <input type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="username"
            className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="admin@quantum-horizons.com" />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">Password</label>
          <input type="password" required value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password"
            className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
        </div>
        <button type="submit" disabled={authLoading}
          className="w-full py-2.5 rounded-lg bg-gradient-to-r from-blue-600 to-violet-600 text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60">
          {authLoading ? 'Signing in...' : 'Sign In'}
        </button>
        <p className="text-[11px] text-gray-400 text-center">Restricted to Quantum Horizons administrators</p>
      </form>
    </div>
  );
}

function App() {
  const { currentPage, setCurrentPage, currentUser, token, logout, refreshAll, metrics, dataError } = useHubStore();

  useEffect(() => {
    if (token) refreshAll();
    const t = setInterval(() => { if (useHubStore.getState().token) useHubStore.getState().refreshAll(); }, 30000);
    return () => clearInterval(t);
  }, [token]);

  if (!token) return <LoginScreen />;

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard': return <DashboardPage />;
      case 'tasks': return <TasksPage />;
      case 'keys': return <ApiKeysPage />;
      case 'router': return <RouterPage />;
      case 'providers': return <ProvidersPage />;
      case 'gateway': return <GatewayPage />;
      case 'social': return <SocialPage />;
      case 'audit': return <AuditPage />;
      case 'settings': return <SettingsPage />;
      default: return <DashboardPage />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex">
      <aside className="w-64 bg-white border-r border-gray-200 flex flex-col fixed h-full z-40">
        <div className="p-5 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 via-violet-600 to-purple-600 flex items-center justify-center">
              <span className="text-white text-sm font-bold">Q</span>
            </div>
            <div>
              <h1 className="text-sm font-bold text-gray-900 leading-tight">Quantum AI Hub</h1>
              <p className="text-[10px] text-gray-400">Credit-Governed Gateway</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
          {navItems.map(item => (
            <button key={item.id} onClick={() => setCurrentPage(item.id)}
              className={clsx('w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all',
                currentPage === item.id ? 'bg-gradient-to-r from-blue-50 to-violet-50 text-blue-700 border border-blue-100' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900')}>
              <span className="text-base">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-violet-500 flex items-center justify-center text-white text-xs font-bold">
              {currentUser.name.split(' ').map(n => n[0]).join('')}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">{currentUser.name}</p>
              <p className="text-xs text-gray-500 capitalize">{currentUser.role.replace('_', ' ')}</p>
            </div>
            <button onClick={logout} title="Sign out" className="text-xs text-gray-400 hover:text-red-600">⎋</button>
          </div>
        </div>
      </aside>

      <main className="flex-1 ml-64">
        <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-gray-200 px-6 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-xs text-gray-500">Live · connected to gateway</span>
              <span className="text-gray-300">|</span>
              <span className="text-xs text-gray-500 font-mono">ai-api.quantum-horizons.com/v1</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="bg-gray-100 rounded-lg px-3 py-1.5">
                <span className="text-xs text-gray-600">💎 <strong>{metrics.totalCreditsUsed}</strong> / {metrics.totalCreditsMinted} QC used</span>
              </div>
              <div className="bg-emerald-50 border border-emerald-100 rounded-lg px-3 py-1.5">
                <span className="text-xs text-emerald-700 font-medium">{metrics.activeKeys} active keys</span>
              </div>
            </div>
          </div>
        </header>

        {dataError && <div className="mx-6 mt-4 text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{dataError}</div>}
        <div className="p-6">{renderPage()}</div>
      </main>
    </div>
  );
}

export default App;
