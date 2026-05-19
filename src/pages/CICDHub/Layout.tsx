import React from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import ScrollingNavigation from '@/components/ScrollingNavigation';
import { GitPullRequest, Bot } from 'lucide-react';

const tabs = [
  { id: 'pull-requests', label: 'Pull Requests', icon: GitPullRequest, path: '/cicdhub' },
  { id: 'active-agents', label: 'Agent Sessions', icon: Bot, path: '/cicdhub/agents' },
];

const Layout: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const currentTab =
    tabs.find((t) => t.path === location.pathname)?.id ??
    tabs.find((t) => location.pathname.startsWith(t.path) && t.path !== '/cicdhub')?.id ??
    'pull-requests';

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-orange-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-800 relative overflow-hidden">
      <ScrollingNavigation />

      {/* Background accents */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(249,115,22,0.10),_transparent_50%)] dark:bg-[radial-gradient(ellipse_at_top_right,_rgba(249,115,22,0.07),_transparent_50%)]" />
      <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-bl from-orange-100/40 via-transparent to-transparent dark:from-orange-900/20 rounded-full blur-3xl" />
      <div className="absolute bottom-0 left-0 w-80 h-80 bg-gradient-to-tr from-amber-100/40 via-transparent to-transparent dark:from-amber-900/20 rounded-full blur-3xl" />

      <div className="relative z-10 pt-20">
        {/* Thin header spacer */}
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
                        ? 'text-orange-600 dark:text-orange-400 bg-orange-500/10 dark:bg-orange-400/10 border border-orange-200/30 dark:border-orange-400/20 shadow-lg backdrop-blur-xl transform scale-105'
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
        <div className="container mx-auto px-6 py-8 md:py-12">
          <Outlet />
        </div>
      </div>
    </div>
  );
};

export default Layout;
