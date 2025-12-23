import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Home, Database, Eye, Brain, GitBranch, Bot } from 'lucide-react';
import { PulsingDot } from '@/components/ReactBitsAnimations';

interface NavigationTab {
  path: string;
  label: string;
  icon: React.ReactNode;
  color: 'gray' | 'blue' | 'purple' | 'emerald' | 'orange' | 'pink';
  description?: string;
}

const navigationTabs: NavigationTab[] = [
  {
    path: '/',
    label: 'Home',
    icon: <Home className="h-4 w-4" />,
    color: 'gray',
    description: 'Main dashboard'
  },
  {
    path: '/Hub',
    label: 'Reports Hub',
    icon: <Database className="h-4 w-4" />,
    color: 'blue',
    description: 'Test reports & analytics'
  },
  {
    path: '/AllureObserve',
    label: 'Observability Hub',
    icon: <Eye className="h-4 w-4" />,
    color: 'purple',
    description: 'Real-time monitoring'
  },
  {
    path: '/cicdhub',
    label: 'CI/CD Hub',
    icon: <GitBranch className="h-4 w-4" />,
    color: 'pink',
    description: 'CI/CD pipeline monitoring'
  },
  {
    path: '/AI',
    label: 'AI Hub',
    icon: <Brain className="h-4 w-4" />,
    color: 'emerald',
    description: 'Intelligent analysis'
  },
  // {
  //   path: '/AgentHub',
  //   label: 'Agent Hub',
  //   icon: <Bot className="h-4 w-4" />,
  //   color: 'purple',
  //   description: 'Autonomous AI testing agents'
  // }
  
];const getColorClasses = (color: 'gray' | 'blue' | 'purple' | 'emerald' | 'orange' | 'pink', isActive: boolean) => {
  const colorMap = {
    gray: {
      active: 'bg-gray-500/20 text-gray-700 dark:text-gray-300 border-gray-400/50',
      inactive: 'hover:bg-gray-50 dark:hover:bg-gray-800/50 text-gray-600 dark:text-gray-400 border-gray-200/30 dark:border-gray-700/30'
    },
    blue: {
      active: 'bg-blue-500/20 text-blue-700 dark:text-blue-300 border-blue-400/50',
      inactive: 'hover:bg-blue-50 dark:hover:bg-blue-900/30 text-blue-600 dark:text-blue-400 border-blue-200/30 dark:border-blue-700/30'
    },
    purple: {
      active: 'bg-purple-500/20 text-purple-700 dark:text-purple-300 border-purple-400/50',
      inactive: 'hover:bg-purple-50 dark:hover:bg-purple-900/30 text-purple-600 dark:text-purple-400 border-purple-200/30 dark:border-purple-700/30'
    },
    emerald: {
      active: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-400/50',
      inactive: 'hover:bg-emerald-50 dark:hover:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 border-emerald-200/30 dark:border-emerald-700/30'
    },
    orange: {
      active: 'bg-orange-500/20 text-orange-700 dark:text-orange-300 border-orange-400/50',
      inactive: 'hover:bg-orange-50 dark:hover:bg-orange-900/30 text-orange-600 dark:text-orange-400 border-orange-200/30 dark:border-orange-700/30'
    },
    pink: {
      active: 'bg-pink-500/20 text-pink-700 dark:text-pink-300 border-pink-400/50',
      inactive: 'hover:bg-pink-50 dark:hover:bg-pink-900/30 text-pink-600 dark:text-pink-400 border-pink-200/30 dark:border-pink-700/30'
    }
  };

  return colorMap[color]?.[isActive ? 'active' : 'inactive'] || colorMap.gray.inactive;
};

interface NavigationTabsProps {
  variant?: 'default' | 'compact' | 'pills';
  showDescriptions?: boolean;
  className?: string;
}

const NavigationTabs: React.FC<NavigationTabsProps> = ({ 
  variant = 'default', 
  showDescriptions = false,
  className = ''
}) => {
  const navigate = useNavigate();
  const location = useLocation();

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  if (variant === 'compact') {
    return (
      <div className={`flex items-center gap-1 p-1 bg-white/60 dark:bg-slate-900/60 backdrop-blur-xl rounded-2xl border border-white/20 dark:border-gray-700/30 shadow-lg max-w-fit mx-auto ${className}`}>
        {navigationTabs.map((tab) => {
          const active = isActive(tab.path);
          return (
            <button
              key={tab.path}
              onClick={() => navigate(tab.path)}
              className={`
                relative px-2 sm:px-3 lg:px-4 py-1.5 sm:py-2 rounded-xl font-medium text-xs sm:text-sm transition-all duration-300 transform hover:scale-105
                ${active 
                  ? `${getColorClasses(tab.color, true)} shadow-lg` 
                  : `${getColorClasses(tab.color, false)} hover:shadow-md`
                }
              `}
            >
              <div className="flex items-center gap-1 sm:gap-2">
                {tab.icon}
                <span className="hidden sm:block truncate max-w-[100px] lg:max-w-none">{tab.label}</span>
                {active && <PulsingDot color={tab.color} size="sm" />}
              </div>
            </button>
          );
        })}
      </div>
    );
  }

  if (variant === 'pills') {
    return (
      <div className={`flex items-center gap-1 sm:gap-2 flex-wrap justify-center max-w-4xl mx-auto ${className}`}>
        {navigationTabs.map((tab) => {
          const active = isActive(tab.path);
          return (
            <button
              key={tab.path}
              onClick={() => navigate(tab.path)}
              disabled={active}
              className={`
                group relative overflow-hidden px-3 sm:px-4 lg:px-6 py-2 sm:py-2.5 lg:py-3 rounded-full font-medium text-xs sm:text-sm transition-all duration-300 transform hover:scale-105 backdrop-blur-xl border
                ${active 
                  ? `${getColorClasses(tab.color, true)} cursor-default shadow-lg` 
                  : `${getColorClasses(tab.color, false)} hover:shadow-md`
                }
              `}
            >
              <div className="flex items-center gap-1.5 sm:gap-2 relative z-10">
                {tab.icon}
                <span className="truncate max-w-[80px] sm:max-w-[100px] lg:max-w-none">{tab.label}</span>
                {active && <PulsingDot color={tab.color} size="sm" />}
              </div>
              {!active && (
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent transform -skew-x-12 -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
              )}
            </button>
          );
        })}
      </div>
    );
  }

  // Default variant
  return (
    <div className={`grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6 gap-2 sm:gap-3 max-w-7xl mx-auto ${className}`}>
      {navigationTabs.map((tab) => {
        const active = isActive(tab.path);
        return (
          <button
            key={tab.path}
            onClick={() => navigate(tab.path)}
            disabled={active}
            className={`
              group relative overflow-hidden p-4 rounded-2xl font-medium text-sm transition-all duration-300 transform hover:scale-105 backdrop-blur-xl border
              ${active 
                ? `${getColorClasses(tab.color, true)} cursor-default shadow-lg` 
                : `${getColorClasses(tab.color, false)} hover:shadow-md`
              }
            `}
          >
            <div className="flex items-center gap-3 relative z-10">
              <div className={`p-2 rounded-xl ${active ? 'bg-white/20' : 'bg-white/10 dark:bg-gray-800/20'} group-hover:bg-white/20 transition-colors`}>
                {tab.icon}
              </div>
              <div className="flex-1 text-left">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{tab.label}</span>
                  {active && <PulsingDot color={tab.color} size="sm" />}
                </div>
                {showDescriptions && tab.description && (
                  <div className="text-xs opacity-70 mt-1">{tab.description}</div>
                )}
              </div>
            </div>
            {!active && (
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent transform -skew-x-12 -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
            )}
          </button>
        );
      })}
    </div>
  );
};

export default NavigationTabs;
