import React from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import NavigationTabs from '@/components/NavigationTabs';
import ScrollingNavigation from '@/components/ScrollingNavigation';
import { 
  MessageSquare, 
  Bot,
  Settings,
  Brain,
  Activity,
  History,
  Sparkles,
  Home
} from 'lucide-react';

const AIHubLayout = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const tabs = [
    { id: 'home', label: 'Dashboard', href: '/AI', icon: Home, description: 'AI Hub Dashboard' },
    { id: 'chat', label: 'Chat', href: '/AI/chat', icon: MessageSquare, description: 'Chat with AI Assistant' },
    { id: 'agents', label: 'AI Agents', href: '/AI/agents', icon: Bot, description: 'Manage AI Agents' },
    { id: 'insights', label: 'Insights', href: '/AI/insights', icon: Brain, description: 'Test Insights & Analysis' },
    { id: 'history', label: 'History', href: '/AI/history', icon: History, description: 'Conversation History' },
    { id: 'usage', label: 'Usage', href: '/AI/usage', icon: Activity, description: 'Usage Analytics' },
    { id: 'settings', label: 'Settings', href: '/AI/settings', icon: Settings, description: 'Configure AI Settings' }
  ];

  const isActive = (href: string) => {
    if (href === '/AI') {
      return location.pathname === '/AI' || location.pathname === '/AI/';
    }
    return location.pathname.startsWith(href);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50/80 via-indigo-50/60 to-blue-50/80 dark:from-gray-900 dark:via-purple-950/30 dark:to-gray-800 relative overflow-hidden">
      {/* Scrolling Navigation */}
      <ScrollingNavigation />
      
      {/* iOS-style background elements */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,_rgba(168,85,247,0.15),_transparent_50%)] dark:bg-[radial-gradient(ellipse_at_top_left,_rgba(168,85,247,0.1),_transparent_50%)]" />
      <div className="absolute top-0 left-0 w-96 h-96 bg-gradient-to-br from-purple-100/40 via-transparent to-transparent dark:from-purple-900/20 rounded-full blur-3xl" />
      <div className="absolute bottom-0 right-0 w-80 h-80 bg-gradient-to-tl from-indigo-100/40 via-transparent to-transparent dark:from-indigo-900/20 rounded-full blur-3xl" />
      
      {/* Main Content */}
      <div className="px-6 relative z-10 max-w-7xl mx-auto pt-28">
        {/* Navigation Pills */}
        {/* <div className="p-4 bg-white/70 dark:bg-gray-800/70 backdrop-blur-sm border border-white/20 rounded-xl shadow-lg">
          <div className="flex flex-wrap gap-3">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = isActive(tab.href);
              
              return (
                <button
                  key={tab.id}
                  onClick={() => navigate(tab.href)}
                  className={`group relative overflow-hidden flex items-center gap-2 px-4 py-3 text-sm font-medium rounded-full transition-all duration-300 transform hover:scale-105 ${
                    active 
                      ? 'bg-gradient-to-r from-purple-500 to-indigo-600 text-white shadow-lg' 
                      : 'hover:bg-purple-100 dark:hover:bg-purple-900/50 text-gray-600 dark:text-gray-400 hover:text-purple-600 dark:hover:text-purple-400'
                  }`}
                  title={tab.description}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                  {!active && (
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent transform -skew-x-12 -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
                  )}
                </button>
              );
            })}
          </div>
        </div> */}

        {/* Content Area */}
        <div className="py-4">
          <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-3xl shadow-xl border border-white/20 dark:border-gray-700/30 min-h-[calc(100vh-320px)] p-6">
            <Outlet />
          </div>
        </div>
      </div>
    </div>
  );
};

export default AIHubLayout;