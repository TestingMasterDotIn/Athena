import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import ScrollingNavigation from '@/components/ScrollingNavigation';
import {
  MessageSquare,
  Bot,
  Settings,
  Brain,
  Activity,
  History,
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
    <div className="min-h-screen bg-[#FAFAFA] dark:bg-[#09090b] relative overflow-hidden transition-colors duration-700 font-sans selection:bg-violet-500/30">

      {/* Luminous Void Background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {/* Deep, slow-moving aurora gradients */}
        <div className="absolute top-[-10%] left-[-10%] w-[80vw] h-[80vw] bg-violet-500/5 dark:bg-violet-900/10 rounded-full blur-[180px] animate-aurora mix-blend-multiply dark:mix-blend-screen" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[80vw] h-[80vw] bg-indigo-500/5 dark:bg-indigo-900/10 rounded-full blur-[180px] animate-aurora animation-delay-2000 mix-blend-multiply dark:mix-blend-screen" />

        {/* Subtle accent light */}
        <div className="absolute top-[40%] left-[50%] transform -translate-x-1/2 w-[60vw] h-[60vw] bg-blue-400/3 dark:bg-blue-800/5 rounded-full blur-[150px] animate-pulse-slow" />
      </div>

      {/* Refined Noise Texture - Lower opacity for cleaner look */}
      <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-[0.15] dark:opacity-[0.07] brightness-100 contrast-150 mix-blend-overlay pointer-events-none" />

      {/* Scrolling Navigation - Frosted Bar style handled by component update later */}
      <ScrollingNavigation />

      {/* Main Content Structure */}
      <div className="relative z-10 max-w-[1400px] mx-auto pt-24 px-6 sm:px-8 lg:px-12 pb-12">
        <div className="relative">
          {/* Spatial Container: Less rounding, subtler border, refined shadow */}
          <div className="rounded-[1.5rem] overflow-hidden border border-white/20 dark:border-white/5 shadow-2xl shadow-indigo-500/5 backdrop-blur-[2px]">
            <Outlet />
          </div>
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