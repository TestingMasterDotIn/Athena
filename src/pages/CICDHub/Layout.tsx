import React from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import NavigationTabs from '@/components/NavigationTabs';
import { PulsingDot } from '@/components/ReactBitsAnimations';
import ScrollingNavigation from '@/components/ScrollingNavigation';
import {
  Home,
  GitBranch,
  Activity,
  Settings,
  Play,
  Database,
  BarChart3,
  Workflow,
  CheckCircle2 // Added CheckCircle2 import
} from 'lucide-react';

const Layout = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const tabs = [
    { id: 'home', label: 'Dashboard', icon: Home, path: '/cicdhub' },
    { id: 'pipelines', label: 'Pipelines', icon: GitBranch, path: '/cicdhub/pipelines' },
    { id: 'workflows', label: 'Workflows', icon: Workflow, path: '/cicdhub/workflows' },
    { id: 'deployments', label: 'Deployments', icon: Play, path: '/cicdhub/deployments' },
    { id: 'artifacts', label: 'Artifacts', icon: Database, path: '/cicdhub/artifacts' },
    { id: 'analytics', label: 'Analytics', icon: BarChart3, path: '/cicdhub/analytics' },
    { id: 'tests', label: 'Test Results', icon: CheckCircle2, path: '/cicdhub/tests' }, // Added Test Results tab
    { id: 'settings', label: 'Settings', icon: Settings, path: '/cicdhub/settings' },
  ];

  const currentTab = tabs.find(tab => tab.path === location.pathname)?.id || 'home';

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-800 relative overflow-hidden">
      {/* Scrolling Navigation */}
      <ScrollingNavigation />

      {/* iOS-style background elements */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(59,130,246,0.15),_transparent_50%)] dark:bg-[radial-gradient(ellipse_at_top_right,_rgba(59,130,246,0.1),_transparent_50%)]" />
      <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-bl from-blue-100/40 via-transparent to-transparent dark:from-blue-900/20 rounded-full blur-3xl" />
      <div className="absolute bottom-0 left-0 w-80 h-80 bg-gradient-to-tr from-purple-100/40 via-transparent to-transparent dark:from-purple-900/20 rounded-full blur-3xl" />

      <div className="relative z-10 pt-20"> {/* Add padding for fixed navigation */}

        {/* Enhanced iOS-style Header */}
        <div className="bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl border-b border-gray-200/30 dark:border-gray-700/30">
          <div className="container mx-auto px-1 py-2">
            {/* <div className="flex items-center gap-4 mb-6">
              <div className="p-3 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl shadow-lg">
                <GitBranch className="h-8 w-8 text-white" />
              </div>
              <div>
                <h1 className="text-4xl md:text-5xl font-light text-gray-900 dark:text-white mb-2">
                  CI/CD Hub
                </h1>
                <p className="text-xl text-gray-600 dark:text-gray-400 font-light flex items-center gap-2">
                  <PulsingDot color="blue" size="sm" />
                  GitHub Actions & Pipeline Management
                </p>
              </div>
            </div> */}

            {/* Status indicator with iOS styling */}
            {/* <div className="flex items-center gap-2">
              <div className="inline-flex items-center gap-2 bg-green-500/10 dark:bg-green-400/10 text-green-600 dark:text-green-400 px-4 py-2 rounded-full text-sm font-medium backdrop-blur-sm border border-green-200/30 dark:border-green-400/20">
                <PulsingDot color="emerald" size="sm" />
                <span>Connected & Active</span>
              </div>
            </div> */}
          </div>
        </div>

        {/* Enhanced Navigation Pills */}
        {/* Removed duplicate div, this div now serves as the navigation container */}
        <div className="bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl border-b border-gray-200/30 dark:border-gray-700/30">
          <div className="container mx-auto px-6">
            <nav className="flex space-x-1 overflow-x-auto py-2">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const isActive = currentTab === tab.id;

                return (
                  <button
                    key={tab.id}
                    onClick={() => navigate(tab.path)}
                    className={`flex items-center gap-2 px-6 py-3 text-sm font-medium whitespace-nowrap transition-all duration-300 rounded-2xl ${isActive
                      ? 'text-blue-600 dark:text-blue-400 bg-blue-500/10 dark:bg-blue-400/10 border border-blue-200/30 dark:border-blue-400/20 shadow-lg backdrop-blur-xl transform scale-105'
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

        {/* Main Content with iOS spacing */}
        <div className="container mx-auto px-6 py-12 md:py-20">
          <Outlet />
        </div>
      </div>
    </div>
  );
};

export default Layout;
