import React from 'react';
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

// ============================================================
// Quantum AI Hub - Main Application
// Production-Grade AI Hub & Credit-Governed API Gateway
// Quantum Horizons Pvt Ltd
// ============================================================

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

function App() {
  const { currentPage, setCurrentPage, currentUser } = useHubStore();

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
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-gray-200 flex flex-col fixed h-full z-40">
        {/* Logo */}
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

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
          {navItems.map(item => (
            <button
              key={item.id}
              onClick={() => setCurrentPage(item.id)}
              className={clsx(
                'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all',
                currentPage === item.id
                  ? 'bg-gradient-to-r from-blue-50 to-violet-50 text-blue-700 border border-blue-100'
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              )}
            >
              <span className="text-base">{item.icon}</span>
              <span>{item.label}</span>
              {item.id === 'audit' && (
                <span className="ml-auto w-2 h-2 rounded-full bg-emerald-500" />
              )}
            </button>
          ))}
        </nav>

        {/* User */}
        <div className="p-4 border-t border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-violet-500 flex items-center justify-center text-white text-xs font-bold">
              {currentUser.name.split(' ').map(n => n[0]).join('')}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate">{currentUser.name}</p>
              <p className="text-xs text-gray-500 capitalize">{currentUser.role.replace('_', ' ')}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 ml-64">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-gray-200 px-6 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-xs text-gray-500">All systems operational</span>
              </div>
              <span className="text-gray-300">|</span>
              <span className="text-xs text-gray-500 font-mono">ai-hub.quantumhorizons.com/v1</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="bg-gray-100 rounded-lg px-3 py-1.5">
                <span className="text-xs text-gray-600">💎 <strong>371</strong> / 750 QC used</span>
              </div>
              <div className="bg-emerald-50 border border-emerald-100 rounded-lg px-3 py-1.5">
                <span className="text-xs text-emerald-700 font-medium">Jan 2026</span>
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <div className="p-6">
          {renderPage()}
        </div>
      </main>
    </div>
  );
}

export default App;
