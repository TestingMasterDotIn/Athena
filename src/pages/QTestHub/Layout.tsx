import React from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import ScrollingNavigation from '@/components/ScrollingNavigation';
import {
  FolderKanban,
  FlaskConical,
  BarChart3,
} from 'lucide-react';

const tabs = [
  { id: 'projects',     label: 'Projects',      icon: FolderKanban, path: '/qtesthub' },
  { id: 'test-cases',   label: 'Test Cases',     icon: FlaskConical, path: '/qtesthub/test-cases' },
  { id: 'analytics',    label: 'Analytics',      icon: BarChart3,    path: '/qtesthub/analytics' },
];

const Layout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const currentTab =
    tabs.find((t) => t.path === location.pathname)?.id ??
    tabs.find((t) => location.pathname.startsWith(t.path) && t.path !== '/qtesthub')?.id ??
    'projects';

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-cyan-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-800 relative overflow-hidden">
      <ScrollingNavigation />

      {/* Background accents */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(139,92,246,0.12),_transparent_50%)] dark:bg-[radial-gradient(ellipse_at_top_right,_rgba(139,92,246,0.08),_transparent_50%)]" />
      <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-bl from-cyan-100/40 via-transparent to-transparent dark:from-cyan-900/20 rounded-full blur-3xl" />
      <div className="absolute bottom-0 left-0 w-80 h-80 bg-gradient-to-tr from-indigo-100/40 via-transparent to-transparent dark:from-indigo-900/20 rounded-full blur-3xl" />

      <div className="relative z-10 pt-20">
        {/* Header */}
        <div className="bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl border-b border-gray-200/30 dark:border-gray-700/30">
          <div className="container mx-auto px-1 py-2" />
        </div>

        {/* Navigation Pills */}
        <div className="bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl border-b border-gray-200/30 dark:border-gray-700/30">
          <div className="container mx-auto px-6">
            <nav className="flex space-x-2 overflow-x-auto py-3 px-1 -mx-1">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = currentTab === tab.id;

                return (
                  <button
                    key={tab.id}
                    onClick={() => navigate(tab.path)}
                    className={`flex items-center gap-2 px-6 py-3 text-sm font-medium whitespace-nowrap transition-all duration-300 rounded-2xl ${
                      isActive
                        ? 'text-cyan-600 dark:text-cyan-400 bg-cyan-500/10 dark:bg-cyan-400/10 border border-cyan-200/30 dark:border-cyan-400/20 shadow-lg backdrop-blur-xl transform scale-105'
                        : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 hover:bg-white/60 dark:hover:bg-slate-800/60 hover:backdrop-blur-xl hover:scale-105'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Main Content */}
        <div className="container mx-auto px-6 py-12 md:py-20">
          <Outlet />
        </div>
      </div>
    </div>
  );
};

export default Layout;
