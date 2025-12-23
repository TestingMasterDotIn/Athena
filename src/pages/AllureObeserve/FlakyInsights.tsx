import { useState, useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { AlertTriangle, TrendingUp, RotateCcw, Target, Tag, Activity, Zap, Calendar, Clock, FileText, Bug, CheckCircle, XCircle, Info, ExternalLink } from "lucide-react";
import { useData, useTestData } from "@/context/DataContext";
import { TestBehavior, FlakyTest } from "@/types/behaviors";
import ShinyText from "@/components/ShinyText";
import { GlowingCard, PulsingDot, TypewriterText, ParticleField } from "@/components/ReactBitsAnimations";
import FlakinessTrendChart from "@/components/charts/FlakinessTrendChart";
import FailurePatternChart from "@/components/charts/FailurePatternChart";

export default function FlakyInsights() {
  const { testData, loading } = useTestData();
  const { projectFilter } = useData();
  const [showKnownFlaky, setShowKnownFlaky] = useState(false);
  const [knownFlakyTests, setKnownFlakyTests] = useState<Set<string>>(new Set());
  const [selectedTest, setSelectedTest] = useState<FlakyTest | null>(null);
  const [selectedTestDetails, setSelectedTestDetails] = useState<TestBehavior[]>([]);

  const flakyAnalysis = useMemo(() => {
    if (!testData?.tests) return { flakyTests: [], overallScore: 0, heatmapData: [], testGroups: new Map() };

    // Apply project filter
    let testsToAnalyze = testData.tests;
    if (projectFilter !== 'all') {
      testsToAnalyze = testsToAnalyze.filter(test => test.packageName === projectFilter);
    }

    // Identify potentially flaky tests based on retries and status patterns
    const testGroups = new Map<string, TestBehavior[]>();

    testsToAnalyze.forEach(test => {
      const key = String(test.name || '');
      if (!testGroups.has(key)) {
        testGroups.set(key, []);
      }
      testGroups.get(key)!.push(test);
    });

    const flakyTests: FlakyTest[] = [];

    testGroups.forEach((executions, testName) => {
      const passCount = executions.filter(t => t.status === 'passed').length;
      const failCount = executions.filter(t => t.status === 'failed' || t.status === 'broken').length;
      const totalRetries = executions.reduce((sum, t) => sum + (t.retryCount || 0), 0);

      // Calculate flakiness score based on pass/fail ratio and retries
      let flakinessScore = 0;
      if (passCount > 0 && failCount > 0) {
        flakinessScore = Math.min(passCount, failCount) / (passCount + failCount);
      }
      if (totalRetries > 0) {
        flakinessScore = Math.max(flakinessScore, totalRetries / executions.length);
      }

      if (flakinessScore > 0.1 || totalRetries > 0) { // Threshold for flakiness
        const validTimestamps = executions
          .filter(e => e.time?.stop)
          .map(e => e.time.stop);

        flakyTests.push({
          testName,
          passCount,
          failCount,
          flakinessScore,
          lastExecution: validTimestamps.length > 0
            ? new Date(Math.max(...validTimestamps))
            : new Date()
        });
      }
    });

    flakyTests.sort((a, b) => b.flakinessScore - a.flakinessScore);

    const overallScore = flakyTests.length > 0 ?
      flakyTests.reduce((sum, t) => sum + t.flakinessScore, 0) / flakyTests.length : 0;

    // Create heatmap data (simplified for demo)
    const heatmapData = flakyTests.slice(0, 20).map((test, index) => ({
      testName: test.testName,
      day: index % 7,
      hour: Math.floor(index / 7),
      flakinessScore: test.flakinessScore
    }));

    return { flakyTests, overallScore, heatmapData, testGroups };
  }, [testData?.tests, projectFilter]);

  const handleTestClick = (test: FlakyTest) => {
    setSelectedTest(test);
    const testExecutions = flakyAnalysis.testGroups.get(String(test.testName || '')) || [];
    setSelectedTestDetails(testExecutions);
  };

  const toggleKnownFlaky = (testName: string) => {
    const testNameStr = String(testName || '');
    const newKnownFlaky = new Set(knownFlakyTests);
    if (newKnownFlaky.has(testNameStr)) {
      newKnownFlaky.delete(testNameStr);
    } else {
      newKnownFlaky.add(testNameStr);
    }
    setKnownFlakyTests(newKnownFlaky);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center relative">
        <ParticleField />
        <div className="backdrop-blur-xl bg-white/10 dark:bg-black/10 border border-white/20 dark:border-white/10 rounded-3xl p-8 text-center">
          <PulsingDot size="lg" className="mx-auto mb-4" />
          <div className="text-lg font-medium text-slate-700 dark:text-slate-300">
            Analyzing flaky patterns...
          </div>
        </div>
      </div>
    );
  }

  const filteredFlakyTests = showKnownFlaky ?
    flakyAnalysis.flakyTests.filter(test => knownFlakyTests.has(String(test.testName || ''))) :
    flakyAnalysis.flakyTests;

  // Aggregate all flaky test executions for the FailurePatternChart
  const allFlakyExecutions = useMemo(() => {
    return flakyAnalysis.flakyTests.flatMap(t => flakyAnalysis.testGroups.get(String(t.testName)) || []);
  }, [flakyAnalysis]);

  return (
    <div className="min-h-screen px-6 pb-6 pt-2 bg-gray-50 dark:bg-gray-900">

      <div className="max-w-7xl mx-auto space-y-4 relative z-10">
        {/* Particle Field Background */}
        {/* <ParticleField particleCount={20} className="opacity-40" /> */}

        {/* <div className="space-y-6 animate-fade-in">
            <div className="inline-flex items-center gap-2 bg-yellow-500/10 dark:bg-yellow-400/10 text-yellow-600 dark:text-yellow-400 px-4 py-2 rounded-full text-sm font-medium backdrop-blur-sm border border-yellow-200/30 dark:border-yellow-400/20 animate-scale-in">
              <PulsingDot color="yellow" size="sm" />
              <TypewriterText text="Flaky Test Analysis - Active" delay={1000} speed={100} />
            </div>
            
            <h1 className="text-4xl md:text-6xl lg:text-7xl font-light tracking-tight leading-none">
              <div className="animate-slide-in-left">
                <ShinyText 
                  text="Flaky Insights" 
                  disabled={false} 
                  speed={3} 
                  className="bg-gradient-to-r from-yellow-600 via-orange-600 to-red-600 bg-clip-text text-transparent"
                />
              </div>
              <span className="text-2xl md:text-3xl lg:text-4xl font-normal mt-4 block animate-slide-in-right">
                <ShinyText 
                  text="Identify & Resolve Test Instability" 
                  disabled={false} 
                  speed={3} 
                  className="text-gray-600 dark:text-gray-400"
                />
              </span>
            </h1>
            
            <p className="text-lg md:text-xl text-gray-600 dark:text-gray-400 max-w-3xl mx-auto leading-relaxed font-light animate-fade-in animate-stagger-2">
              Advanced analytics to detect, analyze, and track flaky test patterns for improved test reliability
            </p>
          </div> */}

        {/* iOS-style feature badges with staggered animations */}
        {/* <div className="flex items-center justify-center gap-3 flex-wrap">
            <GlowingCard className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl px-6 py-3 animate-scale-in animate-stagger-1" glowColor="yellow">
              <div className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                <PulsingDot color="yellow" size="sm" />
                Flakiness Detection
              </div>
            </GlowingCard>
            <GlowingCard className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl px-6 py-3 animate-scale-in animate-stagger-2" glowColor="orange">
              <div className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                <PulsingDot color="orange" size="sm" />
                Pattern Analysis
              </div>
            </GlowingCard>
            <GlowingCard className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl px-6 py-3 animate-scale-in animate-stagger-3" glowColor="red">
              <div className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                <PulsingDot color="red" size="sm" />
                Stability Insights
              </div>
            </GlowingCard>
          </div> */}

        {/* Controls Section */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-8">

          <div className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 rounded-2xl p-4 shadow-lg border border-white/20 dark:border-gray-700/30">
            <div className="flex items-center space-x-3">
              <Switch
                id="show-known-flaky"
                checked={showKnownFlaky}
                onCheckedChange={setShowKnownFlaky}
                className="data-[state=checked]:bg-gradient-to-r data-[state=checked]:from-yellow-500 data-[state=checked]:to-orange-500"
              />
              <label htmlFor="show-known-flaky" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Show only known flaky tests
              </label>
            </div>
          </div>

        </div>

        {/* Flaky Overview with iOS glassmorphism cards */}

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden group hover:scale-105 transition-all duration-500">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-sm font-semibold text-slate-700 dark:text-slate-300">Flaky Tests</CardTitle>
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center">
                <AlertTriangle className="h-5 w-5 text-white" />
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="text-3xl font-bold bg-gradient-to-r from-yellow-600 to-orange-600 bg-clip-text text-transparent">
                {flakyAnalysis.flakyTests.length}
              </div>
              <div className="flex items-center gap-2">
                <PulsingDot size="sm" />
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Tests showing instability
                </p>
              </div>
            </CardContent>
          </GlowingCard>

          <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden group hover:scale-105 transition-all duration-500">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-sm font-semibold text-slate-700 dark:text-slate-300">Flakiness Score</CardTitle>
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-orange-400 to-red-500 flex items-center justify-center">
                <TrendingUp className="h-5 w-5 text-white" />
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="text-3xl font-bold bg-gradient-to-r from-orange-600 to-red-600 bg-clip-text text-transparent">
                {(flakyAnalysis.overallScore * 100).toFixed(1)}%
              </div>
              <Progress
                value={flakyAnalysis.overallScore * 100}
                className="h-2 bg-white/20 [&>div]:bg-gradient-to-r [&>div]:from-orange-400 [&>div]:to-red-500"
              />
            </CardContent>
          </GlowingCard>

          <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden group hover:scale-105 transition-all duration-500">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-sm font-semibold text-slate-700 dark:text-slate-300">Known Flaky</CardTitle>
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center">
                <Tag className="h-5 w-5 text-white" />
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-blue-700 bg-clip-text text-transparent">
                {knownFlakyTests.size}
              </div>
              <div className="flex items-center gap-2">
                <PulsingDot size="sm" />
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Marked as known issues
                </p>
              </div>
            </CardContent>
          </GlowingCard>

          <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden group hover:scale-105 transition-all duration-500">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="text-sm font-semibold text-slate-700 dark:text-slate-300">High Priority</CardTitle>
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-red-500 to-red-700 flex items-center justify-center">
                <Target className="h-5 w-5 text-white" />
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="text-3xl font-bold bg-gradient-to-r from-red-600 to-red-700 bg-clip-text text-transparent">
                {flakyAnalysis.flakyTests.filter(t => t.flakinessScore > 0.5).length}
              </div>
              <div className="flex items-center gap-2">
                <PulsingDot size="sm" />
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Score &gt; 50%
                </p>
              </div>
            </CardContent>
          </GlowingCard>
        </div>

        {/* Flakiness Trends & Insights */}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden" glowColor="purple">
            <CardHeader className="border-b border-white/20 dark:border-white/10 pb-4">
              <CardTitle className="flex items-center gap-3 text-lg font-bold text-slate-800 dark:text-slate-200">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-purple-400 to-pink-500 flex items-center justify-center">
                  <TrendingUp className="h-4 w-4 text-white" />
                </div>
                Flakiness Trend
              </CardTitle>
              <CardDescription className="text-slate-600 dark:text-slate-400">
                7-day flakiness score history
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4">
              <FlakinessTrendChart />
            </CardContent>
          </GlowingCard>

          <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden" glowColor="orange">
            <CardHeader className="border-b border-white/20 dark:border-white/10 pb-4">
              <CardTitle className="flex items-center gap-3 text-lg font-bold text-slate-800 dark:text-slate-200">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-orange-400 to-red-500 flex items-center justify-center">
                  <AlertTriangle className="h-4 w-4 text-white" />
                </div>
                Common Failure Patterns
              </CardTitle>
              <CardDescription className="text-slate-600 dark:text-slate-400">
                Top reasons for test instability
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4">
              <FailurePatternChart tests={allFlakyExecutions} />
            </CardContent>
          </GlowingCard>
        </div>



        {/* Flaky Tests List with iOS styling */}

        <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden">
          <CardHeader className="border-b border-white/20 dark:border-white/10 pb-6">
            <CardTitle className="flex items-center gap-3 text-xl font-bold text-slate-800 dark:text-slate-200">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center">
                <AlertTriangle className="h-4 w-4 text-white" />
              </div>
              Flaky Test Analysis
            </CardTitle>
            <CardDescription className="text-slate-600 dark:text-slate-400 text-base">
              Tests with inconsistent results and retry patterns
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            <div className="space-y-4">
              {filteredFlakyTests.slice(0, 20).map((test, index) => (

                <Dialog>
                  <DialogTrigger asChild>
                    <div
                      className="backdrop-blur-xl bg-white/30 dark:bg-black/30 border border-white/40 dark:border-white/20 rounded-2xl p-5 hover:bg-white/40 dark:hover:bg-black/40 transition-all duration-300 group cursor-pointer hover:scale-[1.02]"
                      onClick={() => handleTestClick(test)}
                    >
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex-1">
                          <div className="font-semibold text-slate-800 dark:text-slate-200 text-sm group-hover:text-yellow-600 transition-colors flex items-center gap-2">
                            {String(test.testName || '')}
                            <ExternalLink className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                          </div>
                          <div className="flex items-center gap-4 mt-2 text-xs text-slate-600 dark:text-slate-400">
                            <span className="flex items-center gap-1">
                              <div className="w-2 h-2 rounded-full bg-green-500"></div>
                              Pass: {test.passCount}
                            </span>
                            <span className="flex items-center gap-1">
                              <div className="w-2 h-2 rounded-full bg-red-500"></div>
                              Fail: {test.failCount}
                            </span>
                            <span className="flex items-center gap-1">
                              <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                              Last run: {test.lastExecution.toLocaleDateString()}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <div className="text-lg font-bold bg-gradient-to-r from-yellow-600 to-orange-600 bg-clip-text text-transparent">
                              {(test.flakinessScore * 100).toFixed(1)}%
                            </div>
                            <div className="text-xs text-slate-600 dark:text-slate-400">flaky score</div>
                          </div>

                          <Button
                            variant={knownFlakyTests.has(test.testName) ? "default" : "outline"}
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleKnownFlaky(String(test.testName || ''));
                            }}
                            className={`rounded-xl ${knownFlakyTests.has(String(test.testName || ''))
                              ? "bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white border-0"
                              : "bg-white/20 dark:bg-black/20 border-white/30 dark:border-white/20 hover:bg-white/30 dark:hover:bg-black/30"
                              }`}
                          >
                            <Tag className="h-3 w-3 mr-1" />
                            {knownFlakyTests.has(String(test.testName || '')) ? "Known" : "Mark"}
                          </Button>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-4">
                        <div className="text-center backdrop-blur-xl bg-white/20 dark:bg-black/20 rounded-xl p-3">
                          <div className="text-green-600 font-semibold text-lg">{test.passCount}</div>
                          <div className="text-xs text-slate-600 dark:text-slate-400 mb-2">Passed</div>
                          <Progress
                            value={(test.passCount / (test.passCount + test.failCount)) * 100}
                            className="h-2 bg-white/30 [&>div]:bg-gradient-to-r [&>div]:from-green-400 [&>div]:to-green-500"
                          />
                        </div>

                        <div className="text-center backdrop-blur-xl bg-white/20 dark:bg-black/20 rounded-xl p-3">
                          <div className="text-red-600 font-semibold text-lg">{test.failCount}</div>
                          <div className="text-xs text-slate-600 dark:text-slate-400 mb-2">Failed</div>
                          <Progress
                            value={(test.failCount / (test.passCount + test.failCount)) * 100}
                            className="h-2 bg-white/30 [&>div]:bg-gradient-to-r [&>div]:from-red-400 [&>div]:to-red-500"
                          />
                        </div>

                        <div className="text-center backdrop-blur-xl bg-white/20 dark:bg-black/20 rounded-xl p-3">
                          <div className="text-yellow-600 font-semibold text-lg">
                            {(test.flakinessScore * 100).toFixed(0)}%
                          </div>
                          <div className="text-xs text-slate-600 dark:text-slate-400 mb-2">Flakiness</div>
                          <Progress
                            value={test.flakinessScore * 100}
                            className="h-2 bg-white/30 [&>div]:bg-gradient-to-r [&>div]:from-yellow-400 [&>div]:to-orange-500"
                          />
                        </div>
                      </div>
                    </div>
                  </DialogTrigger>

                  <DialogContent className="max-w-4xl max-h-[80vh] backdrop-blur-xl bg-white/95 dark:bg-black/95 border border-white/30 dark:border-white/10">
                    <DialogHeader>
                      <DialogTitle className="flex items-center gap-3 text-xl">
                        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center">
                          <Bug className="h-4 w-4 text-white" />
                        </div>
                        Flaky Test Details
                      </DialogTitle>
                      <DialogDescription className="text-base">
                        Comprehensive analysis of test execution patterns and failure details
                      </DialogDescription>
                    </DialogHeader>

                    {selectedTest && (
                      <ScrollArea className="max-h-[60vh] pr-4">
                        <div className="space-y-6">
                          {/* Test Overview */}
                          <div className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-2xl p-6">
                            <h3 className="font-semibold text-lg mb-4 flex items-center gap-2">
                              <Info className="h-5 w-5 text-blue-500" />
                              Test Overview
                            </h3>
                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <div className="text-sm text-slate-600 dark:text-slate-400 mb-1">Test Name</div>
                                <div className="font-medium text-slate-800 dark:text-slate-200 break-all">{String(selectedTest.testName || '')}</div>
                              </div>
                              <div>
                                <div className="text-sm text-slate-600 dark:text-slate-400 mb-1">Flakiness Score</div>
                                <div className="font-bold text-lg bg-gradient-to-r from-yellow-600 to-orange-600 bg-clip-text text-transparent">
                                  {(selectedTest.flakinessScore * 100).toFixed(1)}%
                                </div>
                              </div>
                              <div>
                                <div className="text-sm text-slate-600 dark:text-slate-400 mb-1">Total Executions</div>
                                <div className="font-medium text-slate-800 dark:text-slate-200">
                                  {selectedTestDetails.length}
                                </div>
                              </div>
                              <div>
                                <div className="text-sm text-slate-600 dark:text-slate-400 mb-1">Last Execution</div>
                                <div className="font-medium text-slate-800 dark:text-slate-200">
                                  {selectedTest.lastExecution.toLocaleString()}
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Execution History */}
                          <div className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-2xl p-6">
                            <h3 className="font-semibold text-lg mb-4 flex items-center gap-2">
                              <Calendar className="h-5 w-5 text-purple-500" />
                              Execution History ({selectedTestDetails.length} runs)
                            </h3>
                            <div className="space-y-3 max-h-64 overflow-y-auto">
                              {selectedTestDetails
                                .sort((a, b) => b.time.stop - a.time.stop)
                                .map((execution, index) => (
                                  <div key={index} className="flex items-center justify-between p-3 backdrop-blur-xl bg-white/30 dark:bg-black/30 rounded-xl">
                                    <div className="flex items-center gap-3">
                                      {execution.status === 'passed' ? (
                                        <CheckCircle className="h-4 w-4 text-green-500" />
                                      ) : (
                                        <XCircle className="h-4 w-4 text-red-500" />
                                      )}
                                      <div>
                                        <div className="text-sm font-medium text-slate-800 dark:text-slate-200">
                                          {new Date(execution.time.stop).toLocaleString()}
                                        </div>
                                        <div className="text-xs text-slate-600 dark:text-slate-400">
                                          Duration: {((execution.time.stop - execution.time.start) / 1000).toFixed(2)}s
                                          {execution.retryCount && execution.retryCount > 0 && (
                                            <span className="ml-2 text-orange-500">
                                              • {execution.retryCount} retries
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                    <Badge
                                      variant="outline"
                                      className={`${execution.status === 'passed'
                                        ? 'bg-green-500/20 text-green-600 border-green-300/30'
                                        : execution.status === 'failed'
                                          ? 'bg-red-500/20 text-red-600 border-red-300/30'
                                          : 'bg-orange-500/20 text-orange-600 border-orange-300/30'
                                        }`}
                                    >
                                      {String(execution.status || '')}
                                    </Badge>
                                  </div>
                                ))}
                            </div>
                          </div>

                          {/* Failure Analysis */}
                          {selectedTestDetails.some(t => t.status !== 'passed') && (
                            <div className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-2xl p-6">
                              <h3 className="font-semibold text-lg mb-4 flex items-center gap-2">
                                <AlertTriangle className="h-5 w-5 text-red-500" />
                                Failure Analysis
                              </h3>
                              <div className="space-y-4">
                                {selectedTestDetails
                                  .filter(t => t.status !== 'passed')
                                  .slice(0, 3)
                                  .map((failure, index) => (
                                    <div key={index} className="p-4 backdrop-blur-xl bg-gradient-to-r from-red-500/10 to-orange-500/10 border border-red-300/30 rounded-xl">
                                      <div className="flex items-start justify-between mb-2">
                                        <div className="flex items-center gap-2">
                                          <XCircle className="h-4 w-4 text-red-500 mt-0.5" />
                                          <div>
                                            <div className="font-medium text-sm text-slate-800 dark:text-slate-200">
                                              {new Date(failure.time.stop).toLocaleString()}
                                            </div>
                                            <div className="text-xs text-slate-600 dark:text-slate-400">
                                              {String(failure.statusDetails || 'No error details available')}
                                            </div>
                                          </div>
                                        </div>
                                        <Badge variant="outline" className="bg-red-500/20 text-red-600 border-red-300/30 text-xs">
                                          {String(failure.status || '')}
                                        </Badge>
                                      </div>
                                      {failure.statusDetails?.message && (
                                        <div className="mt-2 p-2 bg-white/20 dark:bg-black/20 rounded-lg">
                                          <div className="text-xs text-slate-700 dark:text-slate-300 font-mono">
                                            {String(failure.statusDetails.message).length > 200
                                              ? `${String(failure.statusDetails.message).substring(0, 200)}...`
                                              : String(failure.statusDetails.message)
                                            }
                                          </div>
                                        </div>
                                      )}
                                    </div>
                                  ))}
                              </div>
                            </div>
                          )}

                          {/* Test Metadata */}
                          <div className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-2xl p-6">
                            <h3 className="font-semibold text-lg mb-4 flex items-center gap-2">
                              <FileText className="h-5 w-5 text-blue-500" />
                              Test Metadata
                            </h3>
                            <div className="grid grid-cols-2 gap-4">
                              {selectedTestDetails.length > 0 && (
                                <>
                                  <div>
                                    <div className="text-sm text-slate-600 dark:text-slate-400 mb-1">Test Suite</div>
                                    <div className="font-medium text-slate-800 dark:text-slate-200">
                                      {String(selectedTestDetails[0].fullName || '').split('.').slice(0, -1).join('.') || 'Unknown'}
                                    </div>
                                  </div>
                                  <div>
                                    <div className="text-sm text-slate-600 dark:text-slate-400 mb-1">Labels</div>
                                    <div className="flex flex-wrap gap-1">
                                      {selectedTestDetails[0].parameters?.map((label, index) => (
                                        <Badge key={index} variant="outline" className="text-xs bg-blue-500/20 text-blue-600 border-blue-300/30">
                                          {String(label.name || '')}: {String(label.value || '')}
                                        </Badge>
                                      )) || <span className="text-sm text-slate-500">None</span>}
                                    </div>
                                  </div>
                                  <div>
                                    <div className="text-sm text-slate-600 dark:text-slate-400 mb-1">Average Duration</div>
                                    <div className="font-medium text-slate-800 dark:text-slate-200">
                                      {(selectedTestDetails.reduce((sum, t) => sum + (t.time.stop - t.time.start), 0) / selectedTestDetails.length / 1000).toFixed(2)}s
                                    </div>
                                  </div>
                                  <div>
                                    <div className="text-sm text-slate-600 dark:text-slate-400 mb-1">Total Retries</div>
                                    <div className="font-medium text-slate-800 dark:text-slate-200">
                                      {selectedTestDetails.reduce((sum, t) => sum + (t.retryCount || 0), 0)}
                                    </div>
                                  </div>
                                </>
                              )}
                            </div>
                          </div>

                          {/* Recommendations */}
                          <div className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-2xl p-6">
                            <h3 className="font-semibold text-lg mb-4 flex items-center gap-2">
                              <Target className="h-5 w-5 text-green-500" />
                              Recommendations
                            </h3>
                            <div className="space-y-3">
                              {selectedTest.flakinessScore > 0.5 && (
                                <div className="p-3 bg-gradient-to-r from-red-500/20 to-orange-500/20 border border-red-300/30 rounded-xl">
                                  <div className="font-medium text-sm text-red-700 dark:text-red-400 mb-1">High Priority Fix</div>
                                  <div className="text-xs text-slate-600 dark:text-slate-400">
                                    This test has a high flakiness score. Consider reviewing the test logic and adding more stable waits.
                                  </div>
                                </div>
                              )}
                              {selectedTestDetails.some(t => (t.retryCount || 0) > 2) && (
                                <div className="p-3 bg-gradient-to-r from-yellow-500/20 to-orange-500/20 border border-yellow-300/30 rounded-xl">
                                  <div className="font-medium text-sm text-yellow-700 dark:text-yellow-400 mb-1">Retry Pattern Issue</div>
                                  <div className="text-xs text-slate-600 dark:text-slate-400">
                                    Multiple retries detected. Consider improving test stability instead of relying on retries.
                                  </div>
                                </div>
                              )}
                              <div className="p-3 bg-gradient-to-r from-blue-500/20 to-cyan-500/20 border border-blue-300/30 rounded-xl">
                                <div className="font-medium text-sm text-blue-700 dark:text-blue-400 mb-1">General Improvement</div>
                                <div className="text-xs text-slate-600 dark:text-slate-400">
                                  Review test environment dependencies, timing issues, and element selectors for better stability.
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </ScrollArea>
                    )}
                  </DialogContent>
                </Dialog>

              ))}
            </div>
          </CardContent>
        </GlowingCard>




        {/* Enhanced Retry Analysis with Resolution Workflow */}

        <GlowingCard className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-3xl overflow-hidden">
          <CardHeader className="border-b border-white/20 dark:border-white/10 pb-6">
            <CardTitle className="flex items-center gap-3 text-xl font-bold text-slate-800 dark:text-slate-200">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-400 to-cyan-500 flex items-center justify-center">
                <RotateCcw className="h-4 w-4 text-white" />
              </div>
              Retry Analysis & Resolution Workflow
            </CardTitle>
            <CardDescription className="text-slate-600 dark:text-slate-400 text-base">
              Understanding retry patterns and actionable fix strategies
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6 space-y-6">

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Enhanced Retry Statistics */}
              <div className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-2xl p-6">
                <h4 className="font-semibold mb-4 text-slate-800 dark:text-slate-200 flex items-center gap-2">
                  <Zap className="h-4 w-4" />
                  Retry Effectiveness Analysis
                </h4>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="text-center p-3 backdrop-blur-xl bg-white/30 dark:bg-black/30 rounded-xl">
                      <div className="text-lg font-bold text-green-600">
                        {testData?.tests ?
                          Math.round((testData.tests.filter(t => (t.retryCount || 0) > 0 && t.status === 'passed').length /
                            Math.max(1, testData.tests.filter(t => (t.retryCount || 0) > 0).length)) * 100) :
                          0
                        }%
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-400">Retry Success Rate</div>
                    </div>
                    <div className="text-center p-3 backdrop-blur-xl bg-white/30 dark:bg-black/30 rounded-xl">
                      <div className="text-lg font-bold text-blue-600">
                        {testData?.tests ?
                          (testData.tests.reduce((sum, t) => sum + (t.retryCount || 0), 0) /
                            Math.max(1, testData.tests.filter(t => (t.retryCount || 0) > 0).length)).toFixed(1) :
                          '0'
                        }
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-400">Avg Retries per Flaky</div>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-3 backdrop-blur-xl bg-white/30 dark:bg-black/30 rounded-xl">
                      <span className="text-sm text-slate-700 dark:text-slate-300">Tests fixed by 1 retry</span>
                      <span className="font-semibold text-green-600 bg-white/20 dark:bg-black/20 px-3 py-1 rounded-lg">
                        {testData?.tests?.filter(t => t.retryCount === 1 && t.status === 'passed').length || 0}
                      </span>
                    </div>
                    <div className="flex items-center justify-between p-3 backdrop-blur-xl bg-white/30 dark:bg-black/30 rounded-xl">
                      <span className="text-sm text-slate-700 dark:text-slate-300">Tests needing 2+ retries</span>
                      <span className="font-semibold text-yellow-600 bg-white/20 dark:bg-black/20 px-3 py-1 rounded-lg">
                        {testData?.tests?.filter(t => (t.retryCount || 0) >= 2).length || 0}
                      </span>
                    </div>
                    <div className="flex items-center justify-between p-3 backdrop-blur-xl bg-white/30 dark:bg-black/30 rounded-xl">
                      <span className="text-sm text-slate-700 dark:text-slate-300">Tests still failing after retries</span>
                      <span className="font-semibold text-red-600 bg-white/20 dark:bg-black/20 px-3 py-1 rounded-lg">
                        {testData?.tests?.filter(t => (t.retryCount || 0) > 0 && (t.status === 'failed' || t.status === 'broken')).length || 0}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Quick Fix Suggestions */}
              <div className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-2xl p-6">
                <h4 className="font-semibold mb-4 text-slate-800 dark:text-slate-200 flex items-center gap-2">
                  <Target className="h-4 w-4" />
                  Quick Fix Suggestions
                </h4>
                <div className="space-y-3">
                  {[
                    {
                      issue: "Timeout Issues",
                      solution: "Increase wait times to 10-15s",
                      impact: "High",
                      effort: "Low",
                      color: "green"
                    },
                    {
                      issue: "Element Not Found",
                      solution: "Use more specific selectors",
                      impact: "High",
                      effort: "Medium",
                      color: "blue"
                    },
                    {
                      issue: "Race Conditions",
                      solution: "Add explicit waits",
                      impact: "Medium",
                      effort: "Medium",
                      color: "yellow"
                    },
                    {
                      issue: "Network Issues",
                      solution: "Implement retry logic",
                      impact: "Medium",
                      effort: "High",
                      color: "orange"
                    }
                  ].map((item, index) => (
                    <div key={index} className="p-3 backdrop-blur-xl bg-white/30 dark:bg-black/30 rounded-xl hover:bg-white/40 dark:hover:bg-black/40 transition-all duration-300">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-medium text-sm text-slate-800 dark:text-slate-200">{item.issue}</span>
                        <div className="flex gap-1">
                          <Badge
                            variant="outline"
                            className={`text-xs px-2 py-1 ${item.color === 'green' ? 'bg-green-500/20 text-green-600 border-green-300/30' :
                              item.color === 'blue' ? 'bg-blue-500/20 text-blue-600 border-blue-300/30' :
                                item.color === 'yellow' ? 'bg-yellow-500/20 text-yellow-600 border-yellow-300/30' :
                                  'bg-orange-500/20 text-orange-600 border-orange-300/30'
                              }`}
                          >
                            {item.impact}
                          </Badge>
                        </div>
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-400 mb-1">{item.solution}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-500">Effort: {item.effort}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Most Problematic Tests requiring immediate attention */}
            <div className="backdrop-blur-xl bg-white/20 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-2xl p-6">
              <h4 className="font-semibold mb-4 text-slate-800 dark:text-slate-200 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-red-500" />
                Tests Requiring Immediate Attention
              </h4>
              <div className="space-y-3">
                {flakyAnalysis.flakyTests
                  .filter(test => test.flakinessScore > 0.4)
                  .slice(0, 5)
                  .map((test, index) => (
                    <div key={index} className="flex items-center justify-between p-4 backdrop-blur-xl bg-gradient-to-r from-red-500/10 to-orange-500/10 border border-red-300/30 rounded-xl">
                      <div className="flex-1">
                        <div className="font-medium text-sm text-slate-800 dark:text-slate-200 mb-1">{test.testName}</div>
                        <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
                          <span>Flaky Score: {(test.flakinessScore * 100).toFixed(1)}%</span>
                          <span>Failed: {test.failCount} times</span>
                          <span>Last: {test.lastExecution.toLocaleDateString()}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge
                          variant="outline"
                          className="bg-red-500/20 text-red-600 border-red-300/30 text-xs"
                        >
                          Critical
                        </Badge>
                        <Button
                          size="sm"
                          variant="outline"
                          className="bg-white/20 dark:bg-black/20 border-white/30 dark:border-white/20 hover:bg-white/30 dark:hover:bg-black/30 text-xs"
                        >
                          Investigate
                        </Button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </CardContent>
        </GlowingCard >

      </div >
    </div >
  );
}
