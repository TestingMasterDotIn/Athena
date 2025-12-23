import React, { useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
  Home,
  BarChart3,
  AlertTriangle,
  Clock,
  History,
  Search,

  Zap,
  ArrowLeft,
  RefreshCw,
  Activity,
  Bell,
  Brain
} from 'lucide-react';
import { useData } from '@/context/DataContext';
import { pwHistoryService } from '@/services/pwHistoryService';
import ScrollingNavigation from '@/components/ScrollingNavigation';

const Layout: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { setTestData, setIsLoading } = useData();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    setIsLoading(true);

    try {
      const allureData = await pwHistoryService.refreshAllureData();
      if (allureData) {
        setTestData(allureData);
        console.log('Data refreshed successfully:', allureData);
      }
    } catch (error) {
      console.error('Error refreshing data:', error);
      // You could add a toast notification here for user feedback
    } finally {
      setIsRefreshing(false);
      setIsLoading(false);
    }
  };

  const navigationItems = [
    { path: '/AllureObserve', label: 'Home', icon: Home },
    { path: '/AllureObserve/Dashboard', label: 'Dashboard', icon: BarChart3 },
    { path: '/AllureObserve/TestExplorer', label: 'Test Explorer', icon: Search },
    { path: '/AllureObserve/Failures', label: 'Failures', icon: AlertTriangle },
    { path: '/AllureObserve/FlakyInsights', label: 'Flaky Insights', icon: Zap },
    { path: '/AllureObserve/Timeline', label: 'Timeline', icon: Clock },
    { path: '/AllureObserve/History', label: 'History', icon: History },
  ];

  const isActivePath = (path: string) => {
    if (path === '/AllureObserve') {
      return location.pathname === '/AllureObserve';
    }
    return location.pathname.startsWith(path);
  };

  // Create Refresh button component to pass to ScrollingNavigation
  const refreshButton = (
    <Button
      variant="outline"
      size="sm"
      onClick={handleRefresh}
      disabled={isRefreshing}
      className="flex items-center gap-2 backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30"
    >
      <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
      {isRefreshing ? 'Refreshing...' : 'Refresh Data'}
    </Button>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Scrolling Navigation with Refresh button */}
      <ScrollingNavigation actions={refreshButton} />

      {/* Content with padding for fixed navigation */}
      <div className="pt-20">

        {/* Secondary Header */}
        <header className="border-b bg-card/50 backdrop-blur">
          <div className="container mx-auto px-4 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="h-6 w-px bg-border" />
              </div>
              <div className="flex items-center gap-2">
                {/* Refresh button moved to ScrollingNavigation */}
              </div>
            </div>
          </div>

          {/* Top Navigation Bar */}
          <div className="border-t bg-muted/30">
            <div className="container mx-auto px-4">
              <nav className="flex items-center gap-1 overflow-x-auto py-2">
                {navigationItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Button
                      key={item.path}
                      variant={isActivePath(item.path) ? "default" : "ghost"}
                      size="sm"
                      className="flex items-center gap-2 whitespace-nowrap"
                      onClick={() => navigate(item.path)}
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </Button>
                  );
                })}
              </nav>
            </div>
          </div>
        </header>

        {/* Main Content - Full Width */}
        <div className="container mx-auto px-4 py-6">
          <Outlet />
        </div>
      </div> {/* Close the pt-20 padding div */}
    </div>
  );
};

export default Layout;
