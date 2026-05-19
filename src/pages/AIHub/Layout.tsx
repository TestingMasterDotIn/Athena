import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import ScrollingNavigation from '@/components/ScrollingNavigation';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  MessageSquare,
  Bot,
  Settings,
  Brain,
  Activity,
  History,
  LayoutDashboard,
  Sparkles,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { useCopilotStatus } from '@/hooks/useCopilotStatus';

const navigationItems = [
  { id: 'dashboard', label: 'Dashboard', href: '/AI', icon: LayoutDashboard },
  { id: 'chat', label: 'Chat', href: '/AI/chat', icon: MessageSquare },
  { id: 'agents', label: 'AI Agents', href: '/AI/agents', icon: Bot },
  { id: 'insights', label: 'Insights', href: '/AI/insights', icon: Brain },
  { id: 'history', label: 'History', href: '/AI/history', icon: History },
  { id: 'usage', label: 'Usage', href: '/AI/usage', icon: Activity },
  { id: 'settings', label: 'Settings', href: '/AI/settings', icon: Settings },
];

const AIHubLayout = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { configured, loading: statusLoading } = useCopilotStatus();

  const isActive = (href: string) => {
    if (href === '/AI') {
      return location.pathname === '/AI' || location.pathname === '/AI/';
    }
    return location.pathname.startsWith(href);
  };

  // Connection status indicator passed to top nav
  const statusIndicator = (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/60 dark:bg-zinc-900/60 backdrop-blur-xl border border-white/20 dark:border-zinc-700/30">
      <div className="h-6 w-6 rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center shadow-sm shadow-violet-500/20">
        <Sparkles className="h-3 w-3 text-white" />
      </div>
      <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">AI Hub</span>
      <div className="w-px h-4 bg-zinc-200 dark:bg-zinc-700" />
      {statusLoading ? (
        <div className="h-1.5 w-1.5 rounded-full bg-zinc-400 animate-pulse" />
      ) : configured ? (
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
      ) : (
        <XCircle className="h-3.5 w-3.5 text-amber-500" />
      )}
      <span className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
        {statusLoading ? 'Checking...' : configured ? 'Connected' : 'Not connected'}
      </span>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAFAFA] dark:bg-[#09090b] relative overflow-hidden transition-colors duration-700 font-sans selection:bg-violet-500/30">

      {/* Aurora Background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[80vw] h-[80vw] bg-violet-500/5 dark:bg-violet-900/10 rounded-full blur-[180px] animate-aurora mix-blend-multiply dark:mix-blend-screen" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[80vw] h-[80vw] bg-indigo-500/5 dark:bg-indigo-900/10 rounded-full blur-[180px] animate-aurora animation-delay-2000 mix-blend-multiply dark:mix-blend-screen" />
        <div className="absolute top-[40%] left-[50%] transform -translate-x-1/2 w-[60vw] h-[60vw] bg-blue-400/3 dark:bg-blue-800/5 rounded-full blur-[150px] animate-pulse-slow" />
      </div>

      {/* Noise */}
      <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-[0.15] dark:opacity-[0.07] brightness-100 contrast-150 mix-blend-overlay pointer-events-none" />

      <ScrollingNavigation actions={statusIndicator} />

      {/* Content with padding for fixed navigation */}
      <div className="relative z-10 pt-20">

        {/* Sub Navigation Bar — horizontal tabs like Observability Hub */}
        <div className="bg-white/30 dark:bg-zinc-900/30 backdrop-blur-md border-b border-zinc-200/40 dark:border-zinc-800/40">
          <div className="container mx-auto px-4">
            <nav className="flex items-center gap-1 overflow-x-auto py-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
              {navigationItems.map(item => {
                const active = isActive(item.href);
                const Icon = item.icon;
                return (
                  <Button
                    key={item.id}
                    variant={active ? 'default' : 'ghost'}
                    size="sm"
                    className={cn(
                      'flex items-center gap-2 whitespace-nowrap',
                      active && 'bg-violet-600 hover:bg-violet-700 text-white shadow-sm shadow-violet-500/20'
                    )}
                    onClick={() => navigate(item.href)}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Button>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Main Content — full width */}
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <Outlet />
        </div>
      </div>

      <style>{`
        @keyframes aurora {
          0% { transform: translate(0px, 0px) scale(1) rotate(0deg); opacity: 0.5; }
          33% { transform: translate(20px, -20px) scale(1.1) rotate(2deg); opacity: 0.7; }
          66% { transform: translate(-10px, 10px) scale(0.95) rotate(-1deg); opacity: 0.6; }
          100% { transform: translate(0px, 0px) scale(1) rotate(0deg); opacity: 0.5; }
        }
        @keyframes pulse-slow {
          0%, 100% { opacity: 0.4; transform: translate(-50%, -50%) scale(1); }
          50% { opacity: 0.6; transform: translate(-50%, -50%) scale(1.05); }
        }
        .animate-aurora {
          animation: aurora 20s ease-in-out infinite alternate;
        }
        .animate-pulse-slow {
          animation: pulse-slow 10s ease-in-out infinite;
        }
        .animation-delay-2000 {
          animation-delay: -5s;
        }
      `}</style>
    </div>
  );
};

export default AIHubLayout;