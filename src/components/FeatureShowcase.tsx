import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FileText,
  Activity,
  Bot,
  FlaskConical,
  ChevronRight,
  BarChart2,
  CheckCircle,
  XCircle,
  Clock,
  Loader2,
  GitPullRequest,
  GitMerge,
  Kanban,
  LayoutDashboard
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { GlowingCard, PulsingDot, ParticleField } from '@/components/ReactBitsAnimations';
import ShinyText from '@/components/ShinyText';
import { pwHistoryService } from '@/services/pwHistoryService';

// Define the feature types based on Clarity Hubs
type FeatureId = 'reporthub' | 'observability' | 'aihub' | 'qtest' | 'cicd';

interface Feature {
  id: FeatureId;
  label: string;
  icon: React.ElementType;
  description: string;
  windowContent: React.ReactNode;
  activeTab: string;
  glowColor: "blue" | "green" | "purple" | "red" | "orange" | "cyan" | "cyan" | "violet";
}

interface Report {
  project: string;
  name: string;
  date: string;
  runIndex: number;
  status: 'passed' | 'failed' | 'warning';
  tests: { total: number; passed: number; failed: number; skipped: number };
  duration: string;
}

const FeatureShowcase = () => {
  const [activeFeature, setActiveFeature] = useState<FeatureId>('reporthub');
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [isPaused, setIsPaused] = useState(false);

  // Auto-switch logic
  useEffect(() => {
    if (isPaused) return;

    const enableCicdHub = import.meta.env.VITE_ENABLE_CICD_HUB !== 'false';
    const enableAiHub = import.meta.env.VITE_ENABLE_AI_HUB !== 'false';
    const activeFeatures: FeatureId[] = ['reporthub', 'observability'];
    if (enableCicdHub) activeFeatures.push('cicd');
    if (enableAiHub) activeFeatures.push('aihub');

    const interval = setInterval(() => {
      setActiveFeature((current) => {
        const currentIndex = activeFeatures.indexOf(current);
        // If current isn't in activeFeatures (e.g. they clicked qtest manually), just go to the first
        if (currentIndex === -1) return activeFeatures[0];
        const nextIndex = (currentIndex + 1) % activeFeatures.length;
        return activeFeatures[nextIndex];
      });
    }, 1700);

    return () => clearInterval(interval);
  }, [isPaused]);

  useEffect(() => {
    const fetchReports = async () => {
      try {
        const reportsList = await pwHistoryService.getReportsList();

        if (reportsList && Array.isArray(reportsList)) {
          const mappedReports = reportsList.map((r) => ({
            project: r.projectName || 'Unknown Project',
            name: r.folderName || 'Unknown Report',
            date: r.date || new Date().toISOString(),
            runIndex: r.runIndex || 0,
            status: (r.summary.failed > 0) ? 'failed' : (r.summary.broken > 0 ? 'warning' : 'passed'),
            tests: {
              total: r.summary.total,
              passed: r.summary.passed,
              failed: r.summary.failed,
              skipped: r.summary.skipped
            },
            duration: formatDuration(r.summary.duration)
          })).slice(0, 5);
          setReports(mappedReports as Report[]);
        }
      } catch (error) {
        console.error("Failed to fetch reports:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchReports();
  }, []);

  const formatDuration = (ms: number) => {
    if (!ms) return '0s';
    const seconds = Math.floor((ms / 1000) % 60);
    const minutes = Math.floor((ms / (1000 * 60)) % 60);
    const hours = Math.floor((ms / (1000 * 60 * 60)) % 24);

    const parts = [];
    if (hours > 0) parts.push(`${hours}h`);
    if (minutes > 0) parts.push(`${minutes}m`);
    if (seconds > 0) parts.push(`${seconds}s`);
    return parts.join(' ') || '0s';
  };

  // Content for Report Hub using real data
  const ReportHubContent = () => (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Recent Test Runs</h3>
        <span className="text-xs text-gray-500 dark:text-slate-400">Live Data</span>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-40">
          <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
        </div>
      ) : reports.length > 0 ? (
        <div className="space-y-3">
          {reports.map((run, i) => (
            <div key={i} className="flex items-center justify-between p-3 bg-white/50 dark:bg-slate-800/50 rounded-lg border border-gray-200 dark:border-slate-700/50 hover:border-blue-500/30 transition-colors">
              <div className="flex items-center gap-3">
                <div className={cn("p-1.5 rounded-full",
                  run.status === 'passed' ? "bg-green-500/10 text-green-600 dark:text-green-500" :
                    run.status === 'failed' ? "bg-red-500/10 text-red-600 dark:text-red-500" :
                      "bg-yellow-500/10 text-yellow-600 dark:text-yellow-500"
                )}>
                  {run.status === 'passed' ? <CheckCircle className="w-4 h-4" /> :
                    run.status === 'failed' ? <XCircle className="w-4 h-4" /> :
                      <Clock className="w-4 h-4" />
                  }
                </div>
                <div>
                  <div className="text-sm font-medium text-gray-900 dark:text-slate-200">{run.name}</div>
                  <div className="text-xs text-gray-500 dark:text-slate-500">{run.tests.passed}/{run.tests.total} tests passed</div>
                </div>
              </div>
              <div className="text-xs font-mono text-gray-500 dark:text-slate-400">{run.duration}</div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center text-gray-500 dark:text-slate-500 py-8">
          No reports found. Run some tests to see data here.
        </div>
      )}
    </div>
  );

  // Mock content for Observability Hub
  const ObservabilityContent = () => (
    <div className="p-6 space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <div className="p-4 bg-white/50 dark:bg-slate-800/50 rounded-xl border border-gray-200 dark:border-slate-700/50">
          <div className="text-xs text-gray-500 dark:text-slate-400 mb-1">Pass Rate</div>
          <div className="text-2xl font-bold text-gray-900 dark:text-white">94.2%</div>
          <div className="w-full bg-gray-200 dark:bg-slate-700 h-1 mt-2 rounded-full overflow-hidden">
            <div className="bg-purple-500 h-full w-[94.2%]"></div>
          </div>
        </div>
        <div className="p-4 bg-white/50 dark:bg-slate-800/50 rounded-xl border border-gray-200 dark:border-slate-700/50">
          <div className="text-xs text-gray-500 dark:text-slate-400 mb-1">Avg Duration</div>
          <div className="text-2xl font-bold text-gray-900 dark:text-white">3m 45s</div>
          <div className="w-full bg-gray-200 dark:bg-slate-700 h-1 mt-2 rounded-full overflow-hidden">
            <div className="bg-blue-500 h-full w-[60%]"></div>
          </div>
        </div>
      </div>
      <div className="p-4 bg-white/30 dark:bg-slate-800/30 rounded-xl border border-gray-200 dark:border-slate-700/30">
        <div className="flex items-center justify-between mb-4">
          <span className="text-sm font-medium text-gray-700 dark:text-slate-300">Failure Categories</span>
        </div>
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-gray-500 dark:text-slate-400">Assertion Error</span>
            <span className="text-red-500 dark:text-red-400">12</span>
          </div>
          <div className="w-full bg-gray-200 dark:bg-slate-700/50 h-1.5 rounded-full overflow-hidden">
            <div className="bg-red-500 h-full w-[45%]"></div>
          </div>
          <div className="flex items-center justify-between text-xs mt-2">
            <span className="text-gray-500 dark:text-slate-400">Timeout</span>
            <span className="text-orange-500 dark:text-orange-400">8</span>
          </div>
          <div className="w-full bg-gray-200 dark:bg-slate-700/50 h-1.5 rounded-full overflow-hidden">
            <div className="bg-orange-500 h-full w-[30%]"></div>
          </div>
        </div>
      </div>
    </div>
  );

  // Mock content for AI Hub
  const AIHubContent = () => (
    <div className="p-4 flex flex-col h-full">
      <div className="flex-1 space-y-4 overflow-hidden">
        <div className="flex gap-3">
          <div className="w-8 h-8 rounded-full bg-gray-200 dark:bg-slate-700 flex items-center justify-center flex-shrink-0">
            <span className="text-xs text-gray-600 dark:text-white">U</span>
          </div>
          <div className="bg-white dark:bg-slate-800/50 p-3 rounded-2xl rounded-tl-none border border-gray-200 dark:border-slate-700/50 text-sm text-gray-700 dark:text-slate-300 shadow-sm">
            Why did the login test fail?
          </div>
        </div>
        <div className="flex gap-3 flex-row-reverse">
          <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-500/20 flex items-center justify-center flex-shrink-0">
            <Bot className="w-4 h-4 text-emerald-600 dark:text-emerald-500" />
          </div>
          <div className="bg-emerald-50 dark:bg-emerald-500/10 p-3 rounded-2xl rounded-tr-none border border-emerald-100 dark:border-emerald-500/20 text-sm text-gray-800 dark:text-slate-200 shadow-sm">
            <p className="mb-2">The login test failed due to a timeout waiting for the dashboard element.</p>
            <div className="bg-black/5 dark:bg-black/30 p-2 rounded border border-emerald-200 dark:border-emerald-500/10 font-mono text-xs text-emerald-700 dark:text-emerald-300">
              TimeoutError: element handle: 30000ms exceeded
            </div>
          </div>
        </div>
      </div>
      <div className="mt-4 relative">
        <input
          type="text"
          placeholder="Ask Clarity..."
          className="w-full bg-white dark:bg-slate-800/50 border border-gray-200 dark:border-slate-700 rounded-full px-4 py-2 text-sm text-gray-900 dark:text-white focus:outline-none focus:border-emerald-500/50 shadow-sm"
          disabled
        />
        <div className="absolute right-3 top-2.5">
          <PulsingDot color="emerald" size="sm" />
        </div>
      </div>
    </div>
  );

  // Mock content for QTest Hub
  const QTestHubContent = () => (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <FlaskConical className="w-5 h-5 text-cyan-600 dark:text-cyan-500" />
          <span className="text-gray-900 dark:text-white font-medium">Test Management</span>
        </div>
        <span className="px-2 py-0.5 bg-cyan-100 dark:bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 text-xs rounded">QTest</span>
      </div>

      <div className="space-y-4 relative">
        <div className="absolute left-3.5 top-2 bottom-2 w-0.5 bg-gray-200 dark:bg-slate-800"></div>

        {[
          { name: 'Projects', status: 'success', time: '3 active' },
          { name: 'Test Cases', status: 'success', time: '1,245 cases' },
          { name: 'Executions', status: 'running', time: 'In progress' },
          { name: 'Defects', status: 'pending', time: '12 open' },
        ].map((stage, i) => (
          <div key={i} className="flex items-center gap-4 relative z-10">
            <div className={cn("w-8 h-8 rounded-full flex items-center justify-center border-2",
              stage.status === 'success' ? "bg-white dark:bg-slate-900 border-green-500 text-green-500" :
                stage.status === 'running' ? "bg-white dark:bg-slate-900 border-cyan-500 text-cyan-500" :
                  "bg-white dark:bg-slate-900 border-gray-200 dark:border-slate-700 text-gray-300 dark:text-slate-700"
            )}>
              {stage.status === 'success' ? <CheckCircle className="w-4 h-4" /> :
                stage.status === 'running' ? <div className="w-2 h-2 bg-cyan-500 rounded-full animate-ping" /> :
                  <div className="w-2 h-2 bg-gray-300 dark:bg-slate-700 rounded-full" />
              }
            </div>
            <div className="flex-1 p-3 bg-white/50 dark:bg-slate-800/30 rounded-lg border border-gray-200 dark:border-slate-700/30 flex items-center justify-between">
              <span className={cn("text-sm font-medium", stage.status === 'pending' ? "text-gray-400 dark:text-slate-500" : "text-gray-900 dark:text-slate-200")}>{stage.name}</span>
              <span className="text-xs text-gray-500 dark:text-slate-500">{stage.time}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  // Mock content for CICD Hub
  const CICDHubContent = () => (
    <div className="p-6 space-y-5">
      <div className="flex items-center gap-5 border-b border-gray-200 dark:border-gray-800 pb-0">
        <div className="text-sm font-medium text-blue-600 dark:text-blue-400 border-b-2 border-blue-500 pb-3 -mb-[2px] flex items-center gap-2 px-1">
          <GitPullRequest className="w-4 h-4" /> Pull Requests
        </div>
        <div className="text-sm font-medium text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 pb-3 -mb-[2px] flex items-center gap-2 px-1">
          <Bot className="w-4 h-4" /> Active Agents
        </div>
      </div>

      <div className="space-y-3">
        {[
          { title: 'fix: resolve flaky checkout test', author: 'copilot', status: 'Open', id: '42' },
          { title: 'feat: add payment gateway retry logic', author: 'dev-team', status: 'Merged', id: '41' },
          { title: 'chore: update playwright dependencies', author: 'dependabot', status: 'Open', id: '40' },
        ].map((pr, i) => (
          <div key={i} className="flex items-center justify-between p-3 bg-white/50 dark:bg-slate-800/50 rounded-lg border border-gray-200 dark:border-slate-700/50 hover:border-blue-500/30 transition-colors">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 ${pr.status === 'Merged' ? 'text-purple-500' : 'text-green-500'}`}>
                {pr.status === 'Merged' ? <GitMerge className="w-4 h-4" /> : <GitPullRequest className="w-4 h-4" />}
              </div>
              <div>
                <div className="text-sm font-medium text-gray-900 dark:text-slate-200">{pr.title}</div>
                <div className="text-xs text-gray-500 dark:text-slate-400">#{pr.id} opened by {pr.author}</div>
              </div>
            </div>
            <span className={`text-[10px] font-medium uppercase tracking-wider px-2 py-1 rounded-full ${pr.status === 'Merged' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400' : 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'}`}>{pr.status}</span>
          </div>
        ))}
      </div>
    </div>
  );

  const testMgmtTool = import.meta.env.VITE_TEST_MANAGEMENT_TOOL || 'jira';
  const enableCicdHub = import.meta.env.VITE_ENABLE_CICD_HUB !== 'false';
  const enableAiHub = import.meta.env.VITE_ENABLE_AI_HUB !== 'false';

  const baseFeatures: Feature[] = [
    {
      id: 'reporthub',
      label: 'Report Hub',
      icon: FileText,
      description: 'Comprehensive test report visualization',
      windowContent: <ReportHubContent />,
      activeTab: 'Reports',
      glowColor: 'blue'
    },
    {
      id: 'observability',
      label: 'Observability Hub',
      icon: BarChart2,
      description: 'Deep insights and failure analysis',
      windowContent: <ObservabilityContent />,
      activeTab: 'Metrics',
      glowColor: 'purple'
    }
  ];

  if (testMgmtTool === 'qtest') {
    baseFeatures.push({
      id: 'qtest',
      label: 'QTest Hub',
      icon: FlaskConical,
      description: 'Test management & traceability',
      windowContent: <QTestHubContent />,
      activeTab: 'Projects',
      glowColor: 'cyan'
    });
  } else if (testMgmtTool === 'azhub') {
    baseFeatures.push({
      id: 'qtest', // keep same ID for rotation tracking consistency since it swaps
      label: 'AzureDevops Hub',
      icon: LayoutDashboard, 
      description: 'AzureDevops test management',
      windowContent: <div className="p-6 text-center text-gray-500 mt-10">Azure DevOps Integration Configured</div>,
      activeTab: 'Search',
      glowColor: 'blue'
    });
  } else {
    baseFeatures.push({
      id: 'qtest',
      label: 'Jira Hub',
      icon: FlaskConical, // Kept for consistency
      description: 'Jira test management',
      windowContent: <div className="p-6 text-center text-gray-500 mt-10">Jira Integration Configured</div>, // Mock for Jira
      activeTab: 'Search',
      glowColor: 'cyan'
    });
  }

  if (enableAiHub) {
    baseFeatures.push({
      id: 'aihub',
      label: 'AI Hub',
      icon: Bot,
      description: 'Intelligent test assistance',
      windowContent: <AIHubContent />,
      activeTab: 'Assistant',
      glowColor: 'green'
    });
  }

  if (enableCicdHub) {
    baseFeatures.push({
      id: 'cicd',
      label: 'CICD Hub',
      icon: GitPullRequest,
      description: 'AI-driven PRs & Agent Tracking',
      windowContent: <CICDHubContent />,
      activeTab: 'CICD',
      glowColor: 'orange'
    });
  }
  
  const features = baseFeatures;

  const currentFeature = features.find(f => f.id === activeFeature) || features[0];

  // Helper to get dynamic colors based on glowColor
  const getFeatureColors = (color: string) => {
    switch (color) {
      case 'blue': return {
        text: 'text-blue-600 dark:text-blue-400',
        bg: 'bg-blue-500/10',
        border: 'border-blue-500/30',
        activeText: 'text-blue-600 dark:text-blue-400'
      };
      case 'purple': return {
        text: 'text-purple-600 dark:text-purple-400',
        bg: 'bg-purple-500/10',
        border: 'border-purple-500/30',
        activeText: 'text-purple-600 dark:text-purple-400'
      };
      case 'green': return {
        text: 'text-emerald-600 dark:text-emerald-400',
        bg: 'bg-emerald-500/10',
        border: 'border-emerald-500/30',
        activeText: 'text-emerald-600 dark:text-emerald-400'
      };
      case 'cyan': return {
        text: 'text-cyan-600 dark:text-cyan-400',
        bg: 'bg-cyan-500/10',
        border: 'border-cyan-500/30',
        activeText: 'text-cyan-600 dark:text-cyan-400'
      };
      case 'orange': return {
        text: 'text-orange-600 dark:text-orange-400',
        bg: 'bg-orange-500/10',
        border: 'border-orange-500/30',
        activeText: 'text-orange-600 dark:text-orange-400'
      };
      default: return {
        text: 'text-blue-600 dark:text-blue-400',
        bg: 'bg-blue-500/10',
        border: 'border-blue-500/30',
        activeText: 'text-blue-600 dark:text-blue-400'
      };
    }
  };

  const currentColors = getFeatureColors(currentFeature.glowColor);

  return (
    <section className="mb-32 relative">
      <ParticleField particleCount={20} className="opacity-20" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        <div className="text-center mb-16 space-y-4">
          <h2 className="text-4xl md:text-5xl font-light text-gray-900 dark:text-white animate-fade-in">
            {/* <ShinyText
              text="Playwright Clarity's Unified Testing Ecosystem"
              disabled={false}
              speed={3}
              className="text-gray-900 dark:text-white"
            /> */}
            <span className="block mt-2 text-3xl md:text-4xl font-normal text-gray-500 dark:text-gray-400">
              Transforming Test Data into Actionable Intelligence.
            </span>
          </h2>
          <p className="text-xl text-gray-600 dark:text-gray-400 max-w-3xl mx-auto font-light animate-fade-in animate-stagger-1">
            From test analysis to AI Integration, Playwright Clarity provides a complete suite of tools to streamline your quality assurance process.
          </p>
        </div>

        <div
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
        >

          {/* Left Side: Window Display */}
          <div className="lg:col-span-8">
            <GlowingCard className="p-1 bg-slate-50 dark:bg-[#111] border-gray-200 dark:border-slate-800 shadow-2xl overflow-hidden min-h-[500px] flex flex-col relative group" glowColor={currentFeature.glowColor}>

              {/* Window Controls */}
              <div className="h-12 bg-white dark:bg-[#161616] border-b border-gray-200 dark:border-slate-800/50 flex items-center px-4 space-x-2 z-10 relative transition-colors">
                <div className="flex space-x-2">
                  <div className="w-3 h-3 rounded-full bg-red-500/80" />
                  <div className="w-3 h-3 rounded-full bg-yellow-500/80" />
                  <div className="w-3 h-3 rounded-full bg-green-500/80" />
                </div>
                <div className="ml-4 flex-1 text-center pr-12">
                  <div className="inline-flex items-center px-3 py-1 rounded-full bg-gray-100 dark:bg-slate-800/50 border border-gray-200 dark:border-slate-700/50 text-xs text-gray-500 dark:text-slate-400 font-mono transition-colors">
                    {activeFeature}
                  </div>
                </div>
              </div>

              {/* Main Content Area */}
              <div className="flex-1 bg-slate-50 dark:bg-[#0c0c0c] relative overflow-hidden transition-colors">
                {/* Grid Background */}
                {/* Grid Background Removed */}

                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeFeature}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 1.05 }}
                    transition={{ duration: 0.2 }}
                    className="absolute inset-0 overflow-auto custom-scrollbar"
                  >
                    {currentFeature.windowContent}
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Bottom Tabs */}
              <div className="h-14 bg-white dark:bg-[#161616] border-t border-gray-200 dark:border-slate-800/50 flex items-center px-2 space-x-1 overflow-x-auto z-10 relative no-scrollbar transition-colors">
                {features.map((feature) => (
                  <button
                    key={feature.id}
                    onClick={() => setActiveFeature(feature.id)}
                    className={cn(
                      "px-4 py-2 rounded-lg text-xs font-medium transition-all whitespace-nowrap flex items-center gap-2",
                      activeFeature === feature.id
                        ? "bg-gray-100 dark:bg-slate-800 text-gray-900 dark:text-white shadow-sm ring-1 ring-gray-200 dark:ring-slate-700"
                        : "text-gray-500 dark:text-slate-500 hover:text-gray-700 dark:hover:text-slate-300 hover:bg-gray-50 dark:hover:bg-slate-800/30"
                    )}
                  >
                    {activeFeature === feature.id && <PulsingDot color={feature.glowColor} size="sm" />}
                    {feature.activeTab}
                  </button>
                ))}
              </div>
            </GlowingCard>
          </div>

          {/* Right Side: Feature List */}
          <div className="lg:col-span-4 space-y-3">
            {features.map((feature) => {
              const colors = getFeatureColors(feature.glowColor);
              const isActive = activeFeature === feature.id;

              return (
                <button
                  key={feature.id}
                  onClick={() => setActiveFeature(feature.id)}
                  className={cn(
                    "w-full text-left p-4 rounded-xl transition-all duration-300 group flex items-center justify-between border",
                    isActive
                      ? cn("bg-white dark:bg-slate-800/50 shadow-lg backdrop-blur-sm", colors.border)
                      : "bg-transparent border-transparent hover:bg-white/50 dark:hover:bg-slate-800/30"
                  )}
                >
                  <div className="flex items-center space-x-4">
                    <div className={cn(
                      "p-2 rounded-lg transition-colors",
                      isActive ? colors.bg : "bg-slate-100 dark:bg-slate-800 group-hover:bg-slate-200 dark:group-hover:bg-slate-700"
                    )}>
                      <feature.icon className={cn(
                        "w-5 h-5 transition-colors",
                        isActive ? colors.text : "text-slate-500 dark:text-slate-400"
                      )} />
                    </div>
                    <div>
                      <span className={cn(
                        "font-medium block transition-colors",
                        isActive ? "text-gray-900 dark:text-white" : "text-gray-600 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-gray-200"
                      )}>
                        {feature.label}
                      </span>
                      {isActive && (
                        <span className={cn("text-xs animate-fade-in", colors.activeText)}>
                          Active View
                        </span>
                      )}
                    </div>
                  </div>
                  {isActive && (
                    <ChevronRight className={cn("w-4 h-4", colors.text)} />
                  )}
                </button>
              );
            })}
          </div>

        </div>
      </div>
    </section>
  );
};

export default FeatureShowcase;
