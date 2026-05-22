
import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useData } from '@/context/DataContext';
import {
  Server,
  Database,
  FileText,
  TrendingUp,
  ArrowRight,
  Building2,
  Zap,
  Search,
  BarChart3,
  Clock,
  RefreshCw,
  Activity,
  Eye,
  Gauge,
  Target,
  Users, Award,
  MonitorSpeaker,
  Github,
  Twitter,
  Linkedin,
  Mail,
  ExternalLink,
  Phone,
  MapPin,
  Heart,
  FolderOpen,
  CheckCircle
} from 'lucide-react';
import { ReportCard } from '../ReportHub/components/ReportCard';
import ShinyText from '../../components/ShinyText';
import { CountUpPercentage, CountUpLarge, CountUp } from '@/components/ui/count-up';
import {
  GlowingCard,
  PulsingDot, ParticleField
} from '@/components/ReactBitsAnimations';
import ScrollingNavigation from '@/components/ScrollingNavigation';
import FeatureShowcase from '@/components/FeatureShowcase';
import { pwHistoryService } from '@/services/pwHistoryService';
const PlaywrightSvg = `${import.meta.env.BASE_URL}playwright-logo.svg`;

interface PreviewReport {
  project: string;
  name: string;
  date: string;
  runIndex: number;
  status: 'passed' | 'failed' | 'warning';
  tests: { total: number; passed: number; failed: number; skipped: number };
  duration: string;
}

// Helper functions for status management


export const LandingPage = () => {
  const navigate = useNavigate();
  const { testData } = useData(); // Get background-loaded observability data (removed preloadAllureData)
  const [previewData, setPreviewData] = useState<{
    reports: PreviewReport[];
    projects: number;
    totalReports: number;
    passRate: number;
  }>({
    reports: [],
    projects: 0,
    totalReports: 0,
    passRate: 0
  });

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [observabilityStats, setObservabilityStats] = useState({
    totalTests: 0,
    passRate: 0,
    projects: 0,
    hasData: false
  });

  // Update observability stats when testData changes (from background loading)
  useEffect(() => {
    if (testData) {
      const projectsFromPackages = new Set(
        testData.tests?.map(test => test.packageName || test.suiteName).filter(Boolean)
      ).size;

      const totalTests = testData.totalTests || 0;
      const passedTests = testData.passedTests || 0;
      const passRate = totalTests > 0 ? Math.round((passedTests / totalTests) * 100) : 0;

      setObservabilityStats({
        totalTests,
        passRate,
        projects: projectsFromPackages || 1,
        hasData: true
      });

      console.log('📊 Updated LandingPage with background-loaded Observability data:', {
        totalTests,
        passRate,
        projects: projectsFromPackages
      });
    }
  }, [testData]);

  // Fetch real data for preview
  const fetchPreviewData = useCallback(async () => {
    setIsRefreshing(true);
    try {
      // Use pwHistoryService to get reports
      const reportsList = await pwHistoryService.getReportsList();
      const rawReports = reportsList || [];

      // Map new API data to PreviewReport structure
      const reports = rawReports.map((r) => {
        // Calculate status
        let status: 'passed' | 'failed' | 'warning' = 'warning';
        const failedCount = (r.summary.failed || 0) + (r.summary.broken || 0);
        if (failedCount > 0) {
          status = 'failed';
        } else if (r.summary.passed > 0) {
          status = 'passed';
        }

        // Format duration
        const durationMs = r.summary.duration || 0;
        const hours = Math.floor(durationMs / 3600000);
        const minutes = Math.floor((durationMs % 3600000) / 60000);
        const seconds = Math.floor((durationMs % 60000) / 1000);
        let durationStr = `${seconds}s`;
        if (hours > 0) {
          durationStr = `${hours}hr ${minutes}min`;
        } else if (minutes > 0) {
          durationStr = `${minutes}min ${seconds}s`;
        }

        return {
          project: r.projectName,
          name: r.folderName,
          status: status,
          date: r.date,
          runIndex: r.runIndex,
          tests: {
            total: r.summary.total || 0,
            passed: r.summary.passed || 0,
            failed: failedCount,
            skipped: r.summary.skipped || 0
          },
          duration: durationStr
        };
      });

      // Calculate preview statistics
      const projects = new Set(reports.map((r) => r.project)).size;
      const totalReports = reports.length;
      const passedReports = reports.filter((r) => r.status === 'passed').length;
      const passRate = totalReports > 0 ? Math.round((passedReports / totalReports) * 100) : 0;

      setPreviewData({
        reports: reports.slice(0, 3), // Show first 3 reports
        projects,
        totalReports,
        passRate
      });

    } catch (error) {
      console.log('Preview data fetch failed (this is normal for demo):', error);
      // Keep default empty state for demo
    } finally {
      setIsRefreshing(false);
    }
  }, []); // No dependencies needed since we removed the preloadAllureData call

  useEffect(() => {
    fetchPreviewData();
  }, [fetchPreviewData]); // Include fetchPreviewData as dependency
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-sky-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-sky-950/20 relative overflow-hidden">
      {/* Scrolling Navigation */}
      <ScrollingNavigation />

      {/* iOS-style background elements with Playwrightroo brand theme */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(128,108,240,0.12),_transparent_50%)] dark:bg-[radial-gradient(ellipse_at_top_right,_rgba(128,108,240,0.08),_transparent_50%)]" />
      <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-bl from-violet-100/40 via-transparent to-transparent dark:from-violet-950/20 rounded-full blur-3xl" />
      <div className="absolute bottom-0 left-0 w-80 h-80 bg-gradient-to-tr from-[#806cf0]/20 via-transparent to-transparent dark:from-[#806cf0]/10 rounded-full blur-3xl" />
      <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-gradient-to-r from-violet-200/30 via-fuchsia-200/30 to-violet-200/30 dark:from-violet-900/20 dark:via-fuchsia-900/20 dark:to-violet-900/20 rounded-full blur-3xl" />

      <div className="container mx-auto px-4 sm:px-6 py-8 sm:py-12 md:py-16 relative z-10 max-w-7xl">
        {/* Add top padding to account for fixed navigation */}
        <div className="pt-14 sm:pt-16 lg:pt-20">

          {/* iOS-inspired Hero Section */}
          <div className="text-center mb-16 sm:mb-20 lg:mb-24 space-y-6 sm:space-y-8 relative">
            {/* Particle Field Background */}
            <ParticleField particleCount={40} className="opacity-30" />

            {/* AI Agent Icon with Advanced Animation */}
            <div className="flex justify-center mb-4 sm:mb-6">
              <div className="relative group">
                {/* Outer glow ring */}
                <div className="absolute -inset-12 sm:-inset-14 lg:-inset-16 opacity-25">
                  <div className="w-full h-full rounded-full bg-gradient-to-r from-[#806cf0] via-[#9b8af2] to-[#6b56ea] animate-spin-slow blur-xl"></div>
                </div>

                {/* Playwright Clarity Core */}
                <div className="w-28 sm:w-32 lg:w-36 h-28 sm:h-32 lg:h-36 relative">
                  {/* Main gradient ring */}
                  <div className="absolute inset-0 bg-gradient-to-r from-[#806cf0] via-[#9b8af2] to-[#6b56ea] rounded-full animate-pulse shadow-2xl shadow-[#806cf0]/20"></div>
                  <div className="absolute inset-2 bg-gradient-to-r from-[#6b56ea] via-[#c4bbf7] to-[#806cf0] rounded-full animate-pulse-reverse"></div>
                  <div className="absolute inset-4 bg-white dark:bg-gray-900 rounded-full flex items-center justify-center overflow-hidden">
                    {/* Playwrightroo mascot */}
                    <img src={PlaywrightSvg} alt="PlaywrightSvg" className="h-16 sm:h-20 lg:h-24 w-16 sm:w-20 lg:w-24 animate-bounce-subtle object-contain" />
                  </div>

                  {/* Orbiting elements */}
                  <div className="absolute -inset-8">
                    <div className="absolute top-0 left-1/2 transform -translate-x-1/2 w-4 h-4 bg-gradient-to-r from-[#806cf0] to-[#9b8af2] rounded-full animate-orbit-1 shadow-lg shadow-[#806cf0]/50"></div>
                    <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 w-3 h-3 bg-gradient-to-r from-[#806cf0] to-[#9b8af2] rounded-full animate-orbit-2 shadow-lg shadow-[#806cf0]/50"></div>
                    <div className="absolute top-1/2 left-0 transform -translate-y-1/2 w-3 h-3 bg-gradient-to-r from-[#806cf0] to-[#9b8af2] rounded-full animate-orbit-3 shadow-lg shadow-[#806cf0]/50"></div>
                    <div className="absolute top-1/2 right-0 transform -translate-y-1/2 w-4 h-4 bg-gradient-to-r from-[#9b8af2] to-[#806cf0] rounded-full animate-orbit-4 shadow-lg shadow-[#9b8af2]/50"></div>
                  </div>

                  {/* Data connection lines */}
                  <div className="absolute inset-0 opacity-60">
                    <svg className="w-full h-full animate-pulse" viewBox="0 0 160 160">
                      <defs>
                        <linearGradient id="connectionGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#806cf0" stopOpacity="0.6" />
                          <stop offset="50%" stopColor="#9b8af2" stopOpacity="0.8" />
                          <stop offset="100%" stopColor="#6b56ea" stopOpacity="0.6" />
                        </linearGradient>
                      </defs>
                      <circle cx="80" cy="40" r="2" fill="url(#connectionGradient)" className="animate-ping" />
                      <circle cx="120" cy="80" r="2" fill="url(#connectionGradient)" className="animate-ping" style={{ animationDelay: '0.5s' }} />
                      <circle cx="80" cy="120" r="2" fill="url(#connectionGradient)" className="animate-ping" style={{ animationDelay: '1s' }} />
                      <circle cx="40" cy="80" r="2" fill="url(#connectionGradient)" className="animate-ping" style={{ animationDelay: '1.5s' }} />
                      <line x1="80" y1="40" x2="80" y2="80" stroke="url(#connectionGradient)" strokeWidth="1" className="animate-pulse" />
                      <line x1="80" y1="80" x2="120" y2="80" stroke="url(#connectionGradient)" strokeWidth="1" className="animate-pulse" style={{ animationDelay: '0.5s' }} />
                      <line x1="80" y1="80" x2="80" y2="120" stroke="url(#connectionGradient)" strokeWidth="1" className="animate-pulse" style={{ animationDelay: '1s' }} />
                      <line x1="80" y1="80" x2="40" y2="80" stroke="url(#connectionGradient)" strokeWidth="1" className="animate-pulse" style={{ animationDelay: '1.5s' }} />
                    </svg>
                  </div>
                </div>

                {/* Status indicator */}
                <div className="absolute -bottom-8 left-1/2 transform -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-all duration-500 flex items-center gap-2">
                  <PulsingDot color="red" size="sm" />
                  {/* <span className="text-sm font-medium text-[#e53535] dark:text-[#F04F50]">Quality Intelligence Active</span> */}
                </div>
              </div>
            </div>

            <div className="space-y-6 animate-fade-in">
              {/* Available Now Badge */}
              <br />

              <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl xl:text-8xl font-light tracking-tight">
                <div className="animate-slide-in-left mb-2">
                  <ShinyText
                    text="Playwright Clarity"
                    disabled={false}
                    speed={3}
                    className="text-gray-900 dark:text-white"
                  />
                </div>
                <div className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-normal mt-4 mb-6 animate-slide-in-right">
                  <div className="leading-relaxed pb-2">
                    <ShinyText
                      text="Quality Intelligence Platform"
                      disabled={false}
                      speed={3}
                      className="bg-gradient-to-r from-[#806cf0] via-[#9b8af2] to-[#6b56ea] dark:from-[#9b8af2] dark:via-[#c4bbf7] dark:to-[#806cf0] bg-clip-text text-transparent inline-block"
                    />
                  </div>

                </div>
              </h1>

              <p className="text-lg sm:text-xl md:text-2xl text-gray-600 dark:text-gray-400 max-w-3xl mx-auto leading-relaxed font-light animate-fade-in animate-stagger-2">
                Cleaner test runs. Faster fixes. Turn test chaos into team clarity with AI-powered observability.
              </p>


            </div>

            {/* Feature Showcase Section */}
            <FeatureShowcase />

            {/* AI metrics */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 max-w-4xl mx-auto pt-16">
              <div className="text-center space-y-2">
                <div className="text-2xl sm:text-3xl md:text-4xl font-light text-gray-900 dark:text-white">
                  100%
                </div>
                <div className="text-sm text-gray-500 dark:text-gray-400 font-medium flex items-center justify-center gap-2">
                  <PulsingDot color="red" size="sm" />
                  AI-Powered
                </div>
              </div>
              <div className="text-center space-y-2">
                <div className="text-2xl sm:text-3xl md:text-4xl font-light text-gray-900 dark:text-white">
                  24/7
                </div>
                <div className="text-sm text-gray-500 dark:text-gray-400 font-medium flex items-center justify-center gap-2">
                  <PulsingDot color="orange" size="sm" />
                  Monitoring
                </div>
              </div>
              <div className="text-center space-y-2">
                <div className="text-2xl sm:text-3xl md:text-4xl font-light text-gray-900 dark:text-white">
                  10+
                </div>
                <div className="text-sm text-gray-500 dark:text-gray-400 font-medium flex items-center justify-center gap-2">
                  <PulsingDot color="blue" size="sm" />
                  Integrations
                </div>
              </div>
              <div className="text-center space-y-2">
                <div className="text-2xl sm:text-3xl md:text-4xl font-light text-gray-900 dark:text-white">
                  ∞
                </div>
                <div className="text-sm text-gray-500 dark:text-gray-400 font-medium flex items-center justify-center gap-2">
                  <PulsingDot color="emerald" size="sm" />
                  Scalability
                </div>
              </div>
            </div>
          </div>

        </div>

        {/* iOS-style Platform Overview */}
        <div className="mb-32">
          <div className="text-center mb-16 space-y-4">
            <h2 className="text-4xl md:text-5xl font-light text-gray-900 dark:text-white">
              Platform Intelligence
            </h2>
            <p className="text-xl text-gray-600 dark:text-gray-400 max-w-3xl mx-auto font-light">
              Comprehensive insights across your entire testing ecosystem
            </p>
          </div>

          <div className="grid lg:grid-cols-3 gap-8 max-w-7xl mx-auto">
            {/* Live Dashboard Card */}
            <div className="group relative">
              <div className="bg-gradient-to-br from-blue-50/80 to-blue-100/60 dark:from-blue-900/20 dark:to-blue-800/30 backdrop-blur-2xl rounded-3xl p-8 shadow-xl border border-blue-200/30 dark:border-blue-700/30 hover:shadow-2xl transition-all duration-500 transform hover:-translate-y-2 h-full">
                <div className="space-y-6">
                  <div className="flex items-center gap-4 mb-6">
                    <div className="p-4 bg-blue-500/10 rounded-2xl">
                      <Activity className="h-8 w-8 text-blue-500" />
                    </div>
                    <div>
                      <h3 className="text-xl font-semibold text-gray-900 dark:text-white">Live Dashboard</h3>
                      <p className="text-gray-600 dark:text-gray-400 text-sm">Real-time Intelligence</p>
                    </div>
                  </div>

                  <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                    {previewData.totalReports > 0
                      ? "Real-time data from your active testing environment with live metrics and analytics."
                      : "Experience unified test intelligence with comprehensive monitoring and insights."
                    }
                  </p>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-white/60 dark:bg-gray-800/60 rounded-2xl p-4 text-center backdrop-blur-sm">
                      <div className="text-2xl font-light text-gray-900 dark:text-white">
                        <CountUp
                          end={previewData.projects || 8}
                          duration={2500}
                          delay={400}
                          decimals={0}
                          className="text-2xl font-light text-gray-900 dark:text-white"
                        />
                      </div>
                      <div className="text-xs text-gray-600 dark:text-gray-400 font-medium">Projects</div>
                    </div>
                    <div className="bg-white/60 dark:bg-gray-800/60 rounded-2xl p-4 text-center backdrop-blur-sm">
                      <div className="text-2xl font-light text-gray-900 dark:text-white">
                        <CountUp
                          end={previewData.totalReports || 247}
                          duration={2500}
                          delay={1200}
                          className="text-2xl font-light text-gray-900 dark:text-white"
                        />
                      </div>
                      <div className="text-xs text-gray-600 dark:text-gray-400 font-medium">Reports</div>
                    </div>
                    <div className="bg-white/60 dark:bg-gray-800/60 rounded-2xl p-4 text-center backdrop-blur-sm">
                      <div className="text-2xl font-light text-gray-900 dark:text-white">
                        <CountUpPercentage
                          value={previewData.passRate || 94}
                          duration={2500}
                          delay={1200}
                          className="text-2xl font-light text-gray-900 dark:text-white"
                        />
                      </div>
                      <div className="text-xs text-gray-600 dark:text-gray-400 font-medium">Success</div>
                    </div>
                    <div className="bg-white/60 dark:bg-gray-800/60 rounded-2xl p-4 text-center backdrop-blur-sm">
                      <div className="text-2xl font-light text-gray-900 dark:text-white">
                        <span className="inline-flex">
                          <CountUpLarge value={24} delay={1200} />
                          <span>/</span>
                          <CountUp end={7} delay={1500} />
                        </span>
                      </div>
                      <div className="text-xs text-gray-600 dark:text-gray-400 font-medium">Monitor</div>
                    </div>
                  </div>

                  <div className="space-y-3 pt-4">
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                      <span className="text-sm text-gray-700 dark:text-gray-300">Real-time monitoring</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                      <span className="text-sm text-gray-700 dark:text-gray-300">Live data sync</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 bg-[#806cf0] rounded-full"></div>
                      <span className="text-sm text-gray-700 dark:text-gray-300">Performance analytics</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Getting Started Card */}
            <div className="group relative">
              <div className="bg-gradient-to-br from-violet-50/80 to-violet-100/60 dark:from-violet-950/20 dark:to-violet-900/30 backdrop-blur-2xl rounded-3xl p-8 shadow-xl border border-violet-200/30 dark:border-violet-800/30 hover:shadow-2xl transition-all duration-500 transform hover:-translate-y-2 h-full">
                <div className="space-y-6 h-full flex flex-col">
                  <div className="flex items-center gap-4 mb-6">
                    <div className="p-4 bg-[#806cf0]/10 rounded-2xl">
                      <Target className="h-8 w-8 text-[#806cf0] dark:text-[#9b8af2]" />
                    </div>
                    <div>
                      <h3 className="text-xl font-semibold text-gray-900 dark:text-white">Get Started</h3>
                      <p className="text-gray-600 dark:text-gray-400 text-sm">Begin Your Journey</p>
                    </div>
                  </div>

                  <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                    Join thousands of teams using Playwright Clarity to unify their testing ecosystem
                    and gain actionable insights.
                  </p>

                  <div className="space-y-4 flex-1">
                    <div className="bg-white/60 dark:bg-gray-800/60 rounded-2xl p-4 backdrop-blur-sm">
                      <div className="text-sm font-medium text-gray-900 dark:text-white mb-1">Instant Setup</div>
                      <div className="text-xs text-gray-600 dark:text-gray-400">Zero configuration required</div>
                    </div>
                    <div className="bg-white/60 dark:bg-gray-800/60 rounded-2xl p-4 backdrop-blur-sm">
                      <div className="text-sm font-medium text-gray-900 dark:text-white mb-1">Enterprise Ready</div>
                      <div className="text-xs text-gray-600 dark:text-gray-400">Built for scale</div>
                    </div>
                    <div className="bg-white/60 dark:bg-gray-800/60 rounded-2xl p-4 backdrop-blur-sm">
                      <div className="text-sm font-medium text-gray-900 dark:text-white mb-1">Always Improving</div>
                      <div className="text-xs text-gray-600 dark:text-gray-400">Continuous updates</div>
                    </div>
                  </div>

                  <div className="space-y-3 pt-4">
                    <button
                      onClick={() => navigate('/Hub')}
                      className="w-full bg-[#806cf0] hover:bg-[#6b56ea] text-white px-6 py-3 rounded-2xl font-medium transition-all duration-300 transform hover:scale-105"
                    >
                      Start with Reports Hub
                    </button>
                    <button
                      onClick={() => navigate('/ObservabilityHub')}
                      className="w-full bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm text-gray-900 dark:text-white px-6 py-3 rounded-2xl font-medium border border-gray-200/50 dark:border-gray-700/50 hover:bg-white/80 dark:hover:bg-gray-800/80 transition-all duration-300"
                    >
                      Explore Observability
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Technical Specs Card */}
            <div className="group relative">
              <div className="bg-gradient-to-br from-gray-50/80 to-gray-100/60 dark:from-gray-800/40 dark:to-gray-700/30 backdrop-blur-2xl rounded-3xl p-8 shadow-xl border border-gray-200/30 dark:border-gray-700/30 hover:shadow-2xl transition-all duration-500 transform hover:-translate-y-2 h-full">
                <div className="space-y-6">
                  <div className="flex items-center gap-4 mb-6">
                    <div className="p-4 bg-gray-500/10 rounded-2xl">
                      <MonitorSpeaker className="h-8 w-8 text-gray-600 dark:text-gray-400" />
                    </div>
                    <div>
                      <h3 className="text-xl font-semibold text-gray-900 dark:text-white">Performance</h3>
                      <p className="text-gray-600 dark:text-gray-400 text-sm">Built for Speed</p>
                    </div>
                  </div>

                  <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                    Built with modern technologies for maximum performance and
                    enterprise-scale deployment.
                  </p>

                  <div className="space-y-4">
                    <div>
                      <h4 className="font-medium text-sm text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                        <Gauge className="h-4 w-4" />
                        Performance Metrics
                      </h4>
                      <div className="space-y-2">
                        <div className="flex justify-between items-center p-3 bg-white/60 dark:bg-gray-800/60 rounded-xl backdrop-blur-sm">
                          <span className="text-sm text-gray-700 dark:text-gray-300">Response Time</span>
                          <span className="font-medium text-gray-900 dark:text-white">&lt; 100ms</span>
                        </div>
                        <div className="flex justify-between items-center p-3 bg-white/60 dark:bg-gray-800/60 rounded-xl backdrop-blur-sm">
                          <span className="text-sm text-gray-700 dark:text-gray-300">Concurrent Users</span>
                          <span className="font-medium text-gray-900 dark:text-white">1000+</span>
                        </div>
                      </div>
                    </div>

                    <div>
                      <h4 className="font-medium text-sm text-gray-900 dark:text-white mb-3 flex items-center gap-2">
                        <Zap className="h-4 w-4" />
                        Scalability
                      </h4>
                      <div className="space-y-2">
                        <div className="flex justify-between items-center p-3 bg-white/60 dark:bg-gray-800/60 rounded-xl backdrop-blur-sm">
                          <span className="text-sm text-gray-700 dark:text-gray-300">Reports Capacity</span>
                          <span className="font-medium text-gray-900 dark:text-white">Unlimited</span>
                        </div>
                        <div className="flex justify-between items-center p-3 bg-white/60 dark:bg-gray-800/60 rounded-xl backdrop-blur-sm">
                          <span className="text-sm text-gray-700 dark:text-gray-300">Auto-Scaling</span>
                          <span className="font-medium text-gray-900 dark:text-white">Dynamic</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 pt-4">
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                      <span className="text-sm text-gray-700 dark:text-gray-300">Cloud-native architecture</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                      <span className="text-sm text-gray-700 dark:text-gray-300">Enterprise security</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* AI Capabilities Section */}
        <div className="mb-32">
          <div className="text-center mb-16 space-y-4">
            <h2 className="text-4xl md:text-5xl font-light text-gray-900 dark:text-white">
              AI-Powered Intelligence
            </h2>
            <p className="text-xl text-gray-600 dark:text-gray-400 max-w-3xl mx-auto font-light">
              Powered by GitHub Copilot SDK — real-time AI chat, 4 specialized agents, and natural language querying
            </p>
          </div>

          <div className="grid lg:grid-cols-3 gap-8 max-w-7xl mx-auto">
            {/* AI Failure Analysis Card */}
            <div className="group relative">
              <div className="bg-gradient-to-br from-red-50/80 to-red-100/60 dark:from-red-900/20 dark:to-red-800/30 backdrop-blur-2xl rounded-3xl p-8 shadow-xl border border-red-200/30 dark:border-red-700/30 hover:shadow-2xl transition-all duration-500 transform hover:-translate-y-2 h-full">
                <div className="space-y-6">
                  <div className="flex items-center gap-4 mb-6">
                    <div className="p-4 bg-red-500/10 rounded-2xl">
                      <Search className="h-8 w-8 text-red-500" />
                    </div>
                    <div>
                      <h3 className="text-xl font-semibold text-gray-900 dark:text-white">AI failure categorization</h3>
                      <p className="text-gray-600 dark:text-gray-400 text-sm">Automated Test Intelligence</p>
                    </div>
                  </div>

                  <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                    Stop manually analyzing test failures. Know exactly what broke. Get instant failure classification with confidence scores. Gets smarter with every test run.
                  </p>

                  <div className="space-y-3">
                    <div className="bg-white/60 dark:bg-gray-800/60 rounded-2xl p-4 backdrop-blur-sm">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                        <span className="text-sm font-medium text-gray-900 dark:text-white">Playwright Locator Timeout</span>
                      </div>
                      <div className="text-xs text-gray-600 dark:text-gray-400">
                        AI Confidence: 96% • Pattern: Dynamic content loading
                      </div>
                    </div>
                    <div className="bg-white/60 dark:bg-gray-800/60 rounded-2xl p-4 backdrop-blur-sm">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="w-3 h-3 bg-orange-500 rounded-full"></div>
                        <span className="text-sm font-medium text-gray-900 dark:text-white">Page Navigation Error</span>
                      </div>
                      <div className="text-xs text-gray-600 dark:text-gray-400">
                        AI Confidence: 91% • Pattern: Cross-browser compatibility
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 pt-4">
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                      <span className="text-sm text-gray-700 dark:text-gray-300">Pattern recognition</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 bg-orange-500 rounded-full"></div>
                      <span className="text-sm text-gray-700 dark:text-gray-300">Root cause analysis</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 bg-yellow-500 rounded-full"></div>
                      <span className="text-sm text-gray-700 dark:text-gray-300">Historical correlation</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* AI Code Suggestions Card */}
            <div className="group relative">
              <div className="bg-gradient-to-br from-emerald-50/80 to-emerald-100/60 dark:from-emerald-900/20 dark:to-emerald-800/30 backdrop-blur-2xl rounded-3xl p-8 shadow-xl border border-emerald-200/30 dark:border-emerald-700/30 hover:shadow-2xl transition-all duration-500 transform hover:-translate-y-2 h-full">
                <div className="space-y-6">
                  <div className="flex items-center gap-4 mb-6">
                    <div className="p-4 bg-emerald-500/10 rounded-2xl">
                      <FileText className="h-8 w-8 text-emerald-500" />
                    </div>
                    <div>
                      <h3 className="text-xl font-semibold text-gray-900 dark:text-white">Smart recommendations</h3>
                      <p className="text-gray-600 dark:text-gray-400 text-sm">Step-by-step AI Fixes</p>
                    </div>
                  </div>

                  <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                    Don't just find problems. Get automated insights and step-by-step code fixes that work to save hours of debugging time.
                  </p>

                  <div className="bg-gray-900 dark:bg-gray-800 rounded-2xl p-4 font-mono text-sm overflow-hidden">
                    <div className="text-emerald-400 mb-2">// AI Suggested Fix:</div>
                    <div className="text-gray-300">
                      <span className="text-blue-400">await</span> page.<span className="text-purple-400">locator</span>(<span className="text-green-400">'#submit-btn'</span>)<br />
                      <span className="text-gray-500">&nbsp;&nbsp;</span>.<span className="text-orange-400">waitFor</span>({'{'}<br />
                      <span className="text-gray-500">&nbsp;&nbsp;&nbsp;&nbsp;</span>state: <span className="text-green-400">'visible'</span>,<br />
                      <span className="text-gray-500">&nbsp;&nbsp;&nbsp;&nbsp;</span>timeout: <span className="text-yellow-400">20000</span><br />
                      <span className="text-gray-500">&nbsp;&nbsp;</span>{'}'});
                    </div>
                    <div className="text-emerald-400 mt-2 text-xs">✓ Confidence: 98%</div>
                  </div>

                  <div className="space-y-3 pt-4">
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 bg-emerald-500 rounded-full"></div>
                      <span className="text-sm text-gray-700 dark:text-gray-300">Context-aware fixes</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                      <span className="text-sm text-gray-700 dark:text-gray-300">Multi-language support</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 bg-[#e53535] rounded-full"></div>
                      <span className="text-sm text-gray-700 dark:text-gray-300">Best practice recommendations</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Predictive Analytics Card */}
            <div className="group relative">
              <div className="bg-gradient-to-br from-violet-50/80 to-violet-100/60 dark:from-violet-950/20 dark:to-violet-900/30 backdrop-blur-2xl rounded-3xl p-8 shadow-xl border border-violet-200/30 dark:border-violet-800/30 hover:shadow-2xl transition-all duration-500 transform hover:-translate-y-2 h-full">
                <div className="space-y-6">
                  <div className="flex items-center gap-4 mb-6">
                    <div className="p-4 bg-[#806cf0]/10 rounded-2xl">
                      <TrendingUp className="h-8 w-8 text-[#806cf0] dark:text-[#9b8af2]" />
                    </div>
                    <div>
                      <h3 className="text-xl font-semibold text-gray-900 dark:text-white">Test analytics that actually matter</h3>
                      <p className="text-gray-600 dark:text-gray-400 text-sm">Stop drowning in data</p>
                    </div>
                  </div>

                  <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                    Get insights that drive decisions: Flaky test tracking, slow test identification, environment comparison, and smart root cause analysis.
                  </p>

                  <div className="space-y-4">
                    <div className="bg-white/60 dark:bg-gray-800/60 rounded-2xl p-4 backdrop-blur-sm">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-sm font-medium text-gray-900 dark:text-white">Test Suite Stability</span>
                        <span className="text-[#806cf0] dark:text-[#9b8af2] font-semibold">92%</span>
                      </div>
                      <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                        <div className="bg-[#806cf0] h-2 rounded-full" style={{ width: '92%' }}></div>
                      </div>
                    </div>

                    <div className="bg-white/60 dark:bg-gray-800/60 rounded-2xl p-4 backdrop-blur-sm">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-sm font-medium text-gray-900 dark:text-white">Failure Risk Score</span>
                        <span className="text-orange-600 dark:text-orange-400 font-semibold">Low</span>
                      </div>
                      <div className="text-xs text-gray-600 dark:text-gray-400">
                        Next 24h prediction • Based on 500+ data points
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 pt-4">
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 bg-[#806cf0] rounded-full"></div>
                      <span className="text-sm text-gray-700 dark:text-gray-300">Trend analysis</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 bg-fuchsia-400 rounded-full"></div>
                      <span className="text-sm text-gray-700 dark:text-gray-300">Risk assessment</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 bg-[#6b56ea] rounded-full"></div>
                      <span className="text-sm text-gray-700 dark:text-gray-300">Proactive alerts</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* AI Features Summary */}
          <div className="text-center mt-16 space-y-6">
            <div className="grid md:grid-cols-3 gap-6 max-w-4xl mx-auto">
              <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl p-6 border border-gray-200/50 dark:border-gray-700/50">
                <div className="text-3xl font-light text-gray-900 dark:text-white mb-2">
                  <CountUpPercentage
                    value={85}
                    duration={2500}
                    delay={300}
                    className="text-3xl font-light text-gray-900 dark:text-white"
                  />
                </div>
                <div className="text-sm text-gray-600 dark:text-gray-400">Faster Issue Resolution</div>
              </div>
              <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl p-6 border border-gray-200/50 dark:border-gray-700/50">
                <div className="text-3xl font-light text-gray-900 dark:text-white mb-2">
                  <CountUpPercentage
                    value={40}
                    duration={2500}
                    delay={600}
                    className="text-3xl font-light text-gray-900 dark:text-white"
                  />
                </div>
                <div className="text-sm text-gray-600 dark:text-gray-400">Reduction in False Positives</div>
              </div>
              <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl p-6 border border-gray-200/50 dark:border-gray-700/50">
                <div className="text-3xl font-light text-gray-900 dark:text-white mb-2">
                  <CountUpLarge
                    value={24}
                    showPlus={false}
                    duration={2000}
                    delay={900}
                    className="text-3xl font-light text-gray-900 dark:text-white inline"
                  />
                  <span className="mx-1">/</span>
                  <CountUp
                    end={7}
                    duration={1500}
                    delay={1200}
                    decimals={0}
                    className="text-3xl font-light text-gray-900 dark:text-white inline"
                  />
                </div>
                <div className="text-sm text-gray-600 dark:text-gray-400">Continuous Learning</div>
              </div>
            </div>
            <p className="text-lg text-gray-600 dark:text-gray-400 max-w-3xl mx-auto font-light">
              Powered by advanced machine learning models trained on millions of test executions
            </p>
          </div>
        </div>

        {/* Why Teams Choose Playwright Clarity Section */}
        <div className="mb-32">
          <div className="text-center mb-16 space-y-4">
            <h2 className="text-4xl md:text-5xl font-light text-gray-900 dark:text-white">
              Why Teams Choose Playwright Clarity
            </h2>
            <p className="text-xl text-gray-600 dark:text-gray-400 max-w-3xl mx-auto font-light">
              Catch failures early, reduce noise from flakiness, and gain clarity on every test run.
            </p>
          </div>

          <div className="grid lg:grid-cols-3 gap-8 max-w-7xl mx-auto">
            <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-xl rounded-3xl p-8 border border-gray-200/50 dark:border-gray-700/50 hover:shadow-xl transition-all duration-300">
              <div className="w-12 h-12 bg-blue-500/10 rounded-2xl flex items-center justify-center mb-6">
                <CheckCircle className="h-6 w-6 text-blue-500" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">QA Engineers</h3>
              <p className="text-gray-600 dark:text-gray-400 leading-relaxed">
                Get detailed failure analysis with direct links to Playwright reports and automated flakiness tracking to stop chasing ghosts.
              </p>
            </div>

            <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-xl rounded-3xl p-8 border border-gray-200/50 dark:border-gray-700/50 hover:shadow-xl transition-all duration-300">
              <div className="w-12 h-12 bg-emerald-500/10 rounded-2xl flex items-center justify-center mb-6">
                <FileText className="h-6 w-6 text-emerald-500" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">Developers</h3>
              <p className="text-gray-600 dark:text-gray-400 leading-relaxed">
                See branch-specific failures with AI confidence scores to prioritize real pipeline bugs over transient test issues.
              </p>
            </div>

            <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-xl rounded-3xl p-8 border border-gray-200/50 dark:border-gray-700/50 hover:shadow-xl transition-all duration-300">
              <div className="w-12 h-12 bg-purple-500/10 rounded-2xl flex items-center justify-center mb-6">
                <TrendingUp className="h-6 w-6 text-purple-500" />
              </div>
              <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">Managers</h3>
              <p className="text-gray-600 dark:text-gray-400 leading-relaxed">
                View ROI metrics, test stability trends, and blast radius impact to make data-driven decisions about team resources.
              </p>
            </div>
          </div>
        </div>

        {/* Recent Test Executions - Dashboard Style Cards */}
        <div className="mb-32">
          <div className="text-center mb-16 space-y-4">
            <h2 className="text-4xl md:text-5xl font-light text-gray-900 dark:text-white flex items-center justify-center gap-3">
              <BarChart3 className="h-8 w-8 text-blue-500" />
              Recent Test Executions
              {previewData.reports.length > 0 && (
                <div className="inline-flex items-center gap-2 bg-green-500/10 text-green-600 dark:text-green-400 px-3 py-1 rounded-full text-sm font-medium">
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                  Live Data
                </div>
              )}
            </h2>
            <p className="text-xl text-gray-600 dark:text-gray-400 max-w-3xl mx-auto font-light">
              Detailed view of your latest test execution results
            </p>
            <div className="flex justify-center">
              <button
                onClick={fetchPreviewData}
                disabled={isRefreshing}
                className="inline-flex items-center gap-2 bg-blue-500 hover:bg-blue-600 disabled:bg-blue-300 text-white px-6 py-3 rounded-2xl font-medium transition-all duration-300 transform hover:scale-105"
              >
                <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                {isRefreshing ? 'Syncing...' : 'Refresh Data'}
              </button>
            </div>
          </div>

          {/* Stats Grid */}
          <div className="grid md:grid-cols-4 gap-6 mb-12 max-w-6xl mx-auto">

            <GlowingCard className="p-6" glowColor="green">
              <div className="text-4xl font-light text-green-600 dark:text-green-400 mb-2 flex items-center justify-center gap-2">
                <Users className="h-8 w-8" />
                <CountUp end={Math.max(previewData.projects, observabilityStats.projects) || 8} delay={2400} duration={2000} />
              </div>
              <div className="text-sm text-green-600/70 dark:text-green-400/70 font-medium">Active Projects</div>
              <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                {observabilityStats.hasData ? 'Real-time from observability' : 'Cross-platform testing'}
                {observabilityStats.hasData && <div className="w-2 h-2 bg-green-500 rounded-full inline-block ml-1 animate-pulse"></div>}
              </div>
            </GlowingCard>

            <GlowingCard className="p-6" glowColor="blue">
              <div className="text-4xl font-light text-blue-600 dark:text-blue-400 mb-2 flex items-center justify-center gap-2">
                <FileText className="h-8 w-8" />
                <CountUp end={previewData.totalReports || 247} delay={2700} duration={2500} />
              </div>
              <div className="text-sm text-blue-600/70 dark:text-blue-400/70 font-medium">Total Reports</div>
              <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">Comprehensive coverage</div>
            </GlowingCard>

            <GlowingCard className="p-6" glowColor="red">
              <div className="text-4xl font-light text-[#e53535] dark:text-[#F04F50] mb-2 flex items-center justify-center gap-2">
                <Award className="h-8 w-8" />
                <CountUpPercentage value={observabilityStats.hasData ? observabilityStats.passRate : (previewData.passRate || 94)} delay={3000} duration={2500} />
              </div>
              <div className="text-sm text-[#e53535]/70 dark:text-[#F04F50]/70 font-medium">Success Rate</div>
              <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                {observabilityStats.hasData ? 'Live observability data' : 'Quality excellence'}
                {observabilityStats.hasData && <div className="w-2 h-2 bg-[#e53535] rounded-full inline-block ml-1 animate-pulse"></div>}
              </div>
            </GlowingCard>

            <GlowingCard className="p-6" glowColor="orange">
              <div className="text-4xl font-light text-orange-600 dark:text-orange-400 mb-2 flex items-center justify-center gap-2">
                {observabilityStats.hasData ? (
                  <>
                    <Activity className="h-8 w-8" />
                    <CountUp end={observabilityStats.totalTests} delay={1600} duration={2000} />
                  </>
                ) : (
                  <>
                    <Clock className="h-8 w-8" />
                    <span className="inline-flex">
                      <CountUpLarge value={24} delay={1600} />
                      <span>/</span>
                      <CountUp end={7} delay={1900} />
                    </span>
                  </>
                )}
              </div>
              <div className="text-sm text-orange-600/70 dark:text-orange-400/70 font-medium">
                {observabilityStats.hasData ? 'Total Tests' : 'Monitoring'}
              </div>
              <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                {observabilityStats.hasData ? 'From test execution' : 'Always available'}
                {observabilityStats.hasData && <div className="w-2 h-2 bg-orange-500 rounded-full inline-block ml-1 animate-pulse"></div>}
              </div>
            </GlowingCard>
          </div>

          {/* Reports Grid - Dashboard Style */}
          {previewData.reports.length > 0 ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 max-w-6xl mx-auto">
              {previewData.reports.map((report, index) => (
                <ReportCard
                  key={index}
                  report={report}
                  onClick={() => navigate('/Hub')}
                  index={index}
                />
              ))}
            </div>
          ) : (
            <div className="max-w-md mx-auto">
              <Card className="text-center py-12 border-2 border-dashed border-gray-300 dark:border-gray-700 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl">
                <CardContent>
                  <div className="space-y-4">
                    <div className="mx-auto w-16 h-16 bg-blue-500/10 rounded-full flex items-center justify-center">
                      <FolderOpen className="h-8 w-8 text-blue-500" />
                    </div>
                    <div className="space-y-2">
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                        Click Refresh Data button for latest reports
                      </h3>
                      <p className="text-gray-600 dark:text-gray-400">
                        No recent test executions found.
                      </p>
                    </div>
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-4">
                      <Button
                        onClick={() => navigate('/Hub')}
                        className="bg-blue-500 hover:bg-blue-600 text-white"
                      >
                        <Database className="h-4 w-4 mr-2" />
                        Explore Hub
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => navigate('/ObservabilityHub')}
                        className="border-gray-300 dark:border-gray-600"
                      >
                        <Eye className="h-4 w-4 mr-2" />
                        Try Observability
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </div>

        {/* iOS-style Professional Footer */}
        <footer className="bg-white/40 dark:bg-gray-900/40 backdrop-blur-3xl border-t border-gray-200/50 dark:border-gray-700/50 relative overflow-hidden">
          {/* Background Pattern */}
          <div className="absolute inset-0 bg-gradient-to-t from-blue-50/20 via-transparent to-transparent dark:from-blue-900/5" />

          <div className="container mx-auto px-4 py-16 relative z-10">
            <div className="grid lg:grid-cols-4 md:grid-cols-2 gap-8 mb-12">
              {/* Company Info */}
              <div className="space-y-6">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-blue-500/10 rounded-2xl border border-blue-200/30 dark:border-blue-700/30">
                    <Building2 className="h-6 w-6 text-blue-500" />
                  </div>
                  <div>
                    <h3 className="text-xl font-light text-gray-900 dark:text-white">
                      Playwright Clarity
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">Quality Intelligence Platform</p>
                  </div>
                </div>
                <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                  Empowering teams worldwide with unified test intelligence, advanced observability,
                  and actionable insights for continuous improvement.
                </p>
                <div className="flex items-center gap-3">
                  <a
                    href="https://github.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-3 bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm hover:bg-white/80 dark:hover:bg-gray-800/80 rounded-2xl transition-all duration-300 group transform hover:-translate-y-1"
                  >
                    <Github className="h-5 w-5 text-gray-600 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-white" />
                  </a>
                  <a
                    href="https://twitter.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-3 bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm hover:bg-white/80 dark:hover:bg-gray-800/80 rounded-2xl transition-all duration-300 group transform hover:-translate-y-1"
                  >
                    <Twitter className="h-5 w-5 text-gray-600 dark:text-gray-400 group-hover:text-blue-500" />
                  </a>
                  <a
                    href="https://linkedin.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-3 bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm hover:bg-white/80 dark:hover:bg-gray-800/80 rounded-2xl transition-all duration-300 group transform hover:-translate-y-1"
                  >
                    <Linkedin className="h-5 w-5 text-gray-600 dark:text-gray-400 group-hover:text-blue-600" />
                  </a>
                  <a
                    href="mailto:support@Playwright.com"
                    className="p-3 bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm hover:bg-white/80 dark:hover:bg-gray-800/80 rounded-2xl transition-all duration-300 group transform hover:-translate-y-1"
                  >
                    <Mail className="h-5 w-5 text-gray-600 dark:text-gray-400 group-hover:text-green-500" />
                  </a>
                </div>
              </div>

              {/* Platform Links */}
              <div className="space-y-6">
                <h4 className="text-lg font-light text-gray-900 dark:text-white">Platform</h4>
                <div className="space-y-3">
                  <button
                    onClick={() => navigate('/Hub')}
                    className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-400 hover:text-blue-500 transition-all duration-300 group"
                  >
                    <Database className="h-4 w-4" />
                    Reports Hub
                    <ArrowRight className="h-3 w-3 group-hover:translate-x-1 transition-transform" />
                  </button>
                  <button
                    onClick={() => navigate('/ObservabilityHub')}
                    className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-400 hover:text-blue-500 transition-all duration-300 group"
                  >
                    <Eye className="h-4 w-4" />
                    Observability Portal
                    <ArrowRight className="h-3 w-3 group-hover:translate-x-1 transition-transform" />
                  </button>
                  <a
                    href="#architecture"
                    className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-400 hover:text-blue-500 transition-all duration-300 group"
                  >
                    <MonitorSpeaker className="h-4 w-4" />
                    Architecture
                    <ArrowRight className="h-3 w-3 group-hover:translate-x-1 transition-transform" />
                  </a>
                  <a
                    href="#features"
                    className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-400 hover:text-blue-500 transition-all duration-300 group"
                  >
                    <Target className="h-4 w-4" />
                    Features
                    <ArrowRight className="h-3 w-3 group-hover:translate-x-1 transition-transform" />
                  </a>
                </div>
              </div>

              {/* Resources */}
              <div className="space-y-6">
                <h4 className="text-lg font-light text-gray-900 dark:text-white">Resources</h4>
                <div className="space-y-3">
                  <a
                    href="/Reports/documentation"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-400 hover:text-blue-500 transition-all duration-300 group w-full text-left"
                  >
                    <FileText className="h-4 w-4" />
                    Documentation
                    <ArrowRight className="h-3 w-3 group-hover:translate-x-1 transition-transform" />
                  </a>
                  <a
                    href="/Reports/documentation?section=api-dependencies"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-400 hover:text-blue-500 transition-all duration-300 group w-full text-left"
                  >
                    <Server className="h-4 w-4" />
                    API Reference
                    <ArrowRight className="h-3 w-3 group-hover:translate-x-1 transition-transform" />
                  </a>
                  <a
                    href=""
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-400 hover:text-blue-500 transition-all duration-300 group"
                  >
                    <Users className="h-4 w-4" />
                    Community
                    <ExternalLink className="h-3 w-3 group-hover:scale-110 transition-transform" />
                  </a>
                  <a
                    href=""
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-400 hover:text-blue-500 transition-all duration-300 group"
                  >
                    <BarChart3 className="h-4 w-4" />
                    Blog & Insights
                    <ExternalLink className="h-3 w-3 group-hover:scale-110 transition-transform" />
                  </a>
                </div>
              </div>

              {/* Support & Contact */}
              <div className="space-y-6">
                <h4 className="text-lg font-light text-gray-900 dark:text-white">Support</h4>
                <div className="space-y-3">
                  <a
                    href=""
                    className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-400 hover:text-blue-500 transition-all duration-300 group"
                  >
                    <Mail className="h-4 w-4" />
                    {/* support@Playwright.com */}
                  </a>
                  <a
                    href="tel:+1-800-0000-0000"
                    className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-400 hover:text-blue-500 transition-all duration-300 group"
                  >
                    <Phone className="h-4 w-4" />
                    +1 (800) 0000-0000
                  </a>
                  <div className="flex items-start gap-3 text-sm text-gray-600 dark:text-gray-400">
                    <MapPin className="h-4 w-4 mt-0.5 flex-shrink-0" />
                    <div>
                      <p>Bengaluru, IN</p>
                      {/* <p className="text-xs">Global Remote Team</p> */}
                    </div>
                  </div>
                  <div className="pt-2">
                    <div className="inline-flex items-center gap-2 bg-green-500/10 text-green-600 dark:text-green-400 px-3 py-2 rounded-2xl text-xs font-medium border border-green-200/30 dark:border-green-700/30">
                      <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                      <span className="inline-flex items-center">
                        <CountUpLarge value={24} delay={2000} />
                        <span>/</span>
                        <CountUp end={7} delay={2300} />
                        <span className="ml-1">Support Available</span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Bar */}
            <div className="pt-8 border-t border-gray-200/50 dark:border-gray-700/50">
              <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-4 text-sm text-gray-600 dark:text-gray-400">
                  <span>© 2025 Playwright Clarity</span>
                  <span className="hidden md:inline">•</span>
                  <a href="/privacy" target="_blank" rel="noopener noreferrer" className="hover:text-blue-500 transition-colors">Privacy Policy</a>
                  <span className="hidden md:inline">•</span>
                  <a href="/terms" target="_blank" rel="noopener noreferrer" className="hover:text-blue-500 transition-colors">Terms of Service</a>
                  <span className="hidden md:inline">•</span>
                  <a href="/security" target="_blank" rel="noopener noreferrer" className="hover:text-blue-500 transition-colors">Security</a>
                </div>

                <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                  <span>Made with</span>
                  <Heart className="h-4 w-4 text-red-500 fill-red-500 animate-pulse" />
                  <span>by the Playwright Clarity Team</span>
                </div>
              </div>

              {/* Version & Status */}
              <div className="flex flex-col md:flex-row items-center justify-between gap-4 mt-6 pt-6 border-t border-gray-200/30 dark:border-gray-700/30">
                <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
                  <span className="px-3 py-1 bg-white/60 dark:bg-gray-800/60 text-gray-700 dark:text-gray-300 rounded-xl font-medium">v2.1.0</span>
                  <div className="inline-flex items-center gap-2 bg-green-500/10 text-green-600 dark:text-green-400 px-3 py-1 rounded-xl font-medium border border-green-200/30 dark:border-green-700/30">
                    <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                    All Systems Operational
                  </div>
                  <span>Last updated: Dec 2025</span>
                </div>

                <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                  <span>Powered by</span>
                  <span className="px-3 py-1 bg-white/60 dark:bg-gray-800/60 text-gray-700 dark:text-gray-300 rounded-xl font-medium">React</span>
                  <span className="px-3 py-1 bg-white/60 dark:bg-gray-800/60 text-gray-700 dark:text-gray-300 rounded-xl font-medium">TypeScript</span>
                  <span className="px-3 py-1 bg-white/60 dark:bg-gray-800/60 text-gray-700 dark:text-gray-300 rounded-xl font-medium">Node.js</span>
                </div>
              </div>
            </div>
          </div>
        </footer >
      </div > {/* Close the pt-20 padding div */}
    </div >
  );
};
