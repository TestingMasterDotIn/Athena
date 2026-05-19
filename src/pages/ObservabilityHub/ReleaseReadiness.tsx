import React, { useState, useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Shield,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  TrendingUp,
  Radar,
  Sparkles,
} from "lucide-react";
import { useData, useTestData } from "@/context/DataContext";
import ShinyText from "@/components/ShinyText";
import { GlowingCard, PulsingDot } from "@/components/ReactBitsAnimations";
import { AIAnalyzeButton, AIInsightPanel } from "@/components/ai";
import { useCopilotStatus } from "@/hooks/useCopilotStatus";
import {
  getObservabilityAI,
  type AITrendNarrative,
  type AIReleaseRiskAssessment,
} from "@/services/ai/observabilityAIService";
import { ObservabilityFilterBar } from "./components/ObservabilityFilterBar";

export default function ReleaseReadiness() {
  const { testData, loading } = useTestData();
  const { projectFilter, dateRange, selectedCategories } = useData();
  const { configured: copilotReady } = useCopilotStatus();

  const [aiTrendNarrative, setAiTrendNarrative] = useState<AITrendNarrative | null>(null);
  const [aiRiskAssessment, setAiRiskAssessment] = useState<AIReleaseRiskAssessment | null>(null);
  const [aiScoreExplanation, setAiScoreExplanation] = useState<AIReleaseRiskAssessment | null>(null);

  // Compute filtered tests — honors project, category, AND date range filters
  const filteredTests = useMemo(() => {
    let tests = testData?.tests || [];
    if (projectFilter !== "all") {
      tests = tests.filter(
        (t) => t.packageName === projectFilter || t.project === projectFilter
      );
    }
    if (selectedCategories.length > 0) {
      tests = tests.filter(
        (t) => t.category && selectedCategories.includes(t.category)
      );
    }
    // Date range filter
    if (dateRange.start || dateRange.end) {
      tests = tests.filter((t) => {
        if (!t.time?.start) return false;
        const testTime = t.time.start < 10000000000 ? t.time.start * 1000 : t.time.start;
        const testDate = new Date(testTime);
        if (isNaN(testDate.getTime())) return false;
        if (dateRange.start && testDate < dateRange.start) return false;
        if (dateRange.end && testDate > dateRange.end) return false;
        return true;
      });
    }
    return tests;
  }, [testData?.tests, projectFilter, selectedCategories, dateRange]);

  // Compute release readiness metrics — uses Dashboard-consistent flaky counting
  const metrics = useMemo(() => {
    const total = filteredTests.length;
    const passed = filteredTests.filter((t) => t.status === "passed").length;
    const failed = filteredTests.filter((t) => t.status === "failed" || t.status === "broken").length;
    const skipped = filteredTests.filter((t) => t.status === "skipped").length;
    const executed = total - skipped;

    // Flaky count: group by test name, compute flakinessScore — matches Dashboard logic
    const flaky = (() => {
      if (!filteredTests.length) return 0;
      const testGroups = new Map<string, typeof filteredTests>();
      filteredTests.forEach((test) => {
        const key = String(test.name || '');
        if (!testGroups.has(key)) testGroups.set(key, []);
        testGroups.get(key)!.push(test);
      });
      let count = 0;
      testGroups.forEach((executions) => {
        const passCount = executions.filter((t) => t.status === 'passed').length;
        const failCount = executions.filter((t) => t.status === 'failed' || t.status === 'broken').length;
        const totalRetries = executions.reduce((sum, t) => sum + (t.retryCount || 0), 0);
        let flakinessScore = 0;
        if (passCount > 0 && failCount > 0) {
          flakinessScore = Math.min(passCount, failCount) / (passCount + failCount);
        }
        if (totalRetries > 0) {
          flakinessScore = Math.max(flakinessScore, totalRetries / executions.length);
        }
        if (flakinessScore > 0.1 || totalRetries > 0) count++;
      });
      return count;
    })();

    // Rates: pass/fail use 'executed' (excluding skipped) as denominator
    const passRate = executed > 0 ? (passed / executed) * 100 : 0;
    const failRate = executed > 0 ? (failed / executed) * 100 : 0;
    const flakyRate = total > 0 ? (flaky / total) * 100 : 0;

    // Scoring: gentler multipliers so moderate rates don't zero out
    const passScore = Math.min(100, passRate);
    const stabilityScore = Math.max(0, 100 - flakyRate * 3);    // 33% flaky → 0
    const reliabilityScore = Math.max(0, 100 - failRate * 2);    // 50% fail → 0

    const score = Math.round(passScore * 0.5 + stabilityScore * 0.25 + reliabilityScore * 0.25);
    const verdict: "ship-it" | "caution" | "hold" =
      score >= 85 ? "ship-it" : score >= 60 ? "caution" : "hold";

    const avgDuration =
      total > 0
        ? filteredTests.reduce((s, t) => s + (t.duration || 0), 0) / total
        : 0;

    return {
      total,
      passed,
      failed,
      flaky,
      skipped,
      executed,
      passRate,
      failRate,
      flakyRate,
      score,
      verdict,
      avgDuration,
      breakdown: [
        { category: "Pass Rate", score: parseFloat(passScore.toFixed(1)), weight: 50, details: `${passRate.toFixed(1)}% of ${executed} executed tests passing` },
        { category: "Stability", score: parseFloat(stabilityScore.toFixed(1)), weight: 25, details: `${flakyRate.toFixed(1)}% flaky rate (${flaky} unique tests)` },
        { category: "Reliability", score: parseFloat(reliabilityScore.toFixed(1)), weight: 25, details: `${failRate.toFixed(1)}% failure rate (${failed} of ${executed} executed)` },
      ],
    };
  }, [filteredTests]);

  // Quality gates derived from metrics
  const qualityGates = useMemo(() => {
    return [
      {
        gate: "Pass Rate ≥ 95%",
        status: metrics.passRate >= 95 ? "pass" : metrics.passRate >= 80 ? "warn" : "fail",
        detail: `${metrics.passRate.toFixed(1)}% (${metrics.passed}/${metrics.executed} executed)`,
      },
      {
        gate: "Zero Critical Failures",
        status: metrics.failed === 0 ? "pass" : metrics.failed <= 3 ? "warn" : "fail",
        detail: `${metrics.failed} test${metrics.failed !== 1 ? "s" : ""} failing`,
      },
      {
        gate: "Flaky Tests < 5%",
        status: metrics.flakyRate < 5 ? "pass" : metrics.flakyRate < 10 ? "warn" : "fail",
        detail: `${metrics.flakyRate.toFixed(1)}% (${metrics.flaky} tests)`,
      },
      {
        gate: "All Suites Executed",
        status: metrics.skipped === 0 ? "pass" : metrics.skipped <= 5 ? "warn" : "fail",
        detail: `${metrics.skipped} test${metrics.skipped !== 1 ? "s" : ""} skipped`,
      },
    ] as Array<{ gate: string; status: "pass" | "warn" | "fail"; detail: string }>;
  }, [metrics]);

  // Historical daily data for AI Trend Narrative
  const dailyData = useMemo(() => {
    const dayMap = new Map<string, { total: number; passed: number; failed: number; flaky: number; durations: number[] }>();

    filteredTests.forEach((t) => {
      if (!t.time?.start) return;
      const ts = t.time.start < 10000000000 ? t.time.start * 1000 : t.time.start;
      const d = new Date(ts);
      if (isNaN(d.getTime())) return;
      const key = d.toISOString().split("T")[0];

      if (!dayMap.has(key)) dayMap.set(key, { total: 0, passed: 0, failed: 0, flaky: 0, durations: [] });
      const entry = dayMap.get(key)!;
      entry.total++;
      if (t.status === "passed") entry.passed++;
      if (t.status === "failed" || t.status === "broken") entry.failed++;
      if (t.flaky) entry.flaky++;
      if (t.duration) entry.durations.push(t.duration);
    });

    return Array.from(dayMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, v]) => ({
        date,
        total: v.total,
        passed: v.passed,
        failed: v.failed,
        flaky: v.flaky,
        avgDuration: v.durations.length > 0 ? v.durations.reduce((s, d) => s + d, 0) / v.durations.length : 0,
      }));
  }, [filteredTests]);

  // Suite summaries for risk assessment
  const suiteSummaries = useMemo(() => {
    const suiteMap = new Map<string, { passed: number; failed: number; total: number }>();
    filteredTests.forEach((t) => {
      const suite = t.suiteName || "Unknown Suite";
      if (!suiteMap.has(suite)) suiteMap.set(suite, { passed: 0, failed: 0, total: 0 });
      const entry = suiteMap.get(suite)!;
      entry.total++;
      if (t.status === "passed") entry.passed++;
      if (t.status === "failed" || t.status === "broken") entry.failed++;
    });
    return Array.from(suiteMap.entries()).map(([name, v]) => ({ name, ...v }));
  }, [filteredTests]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  const verdictConfig = {
    "ship-it": { color: "text-green-600 dark:text-green-400", bg: "bg-green-500", border: "border-green-200/50 dark:border-green-800/30", label: "Ship It!", icon: CheckCircle2, badgeClass: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400" },
    caution: { color: "text-amber-600 dark:text-amber-400", bg: "bg-amber-500", border: "border-amber-200/50 dark:border-amber-800/30", label: "Caution", icon: AlertTriangle, badgeClass: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400" },
    hold: { color: "text-red-600 dark:text-red-400", bg: "bg-red-500", border: "border-red-200/50 dark:border-red-800/30", label: "Hold", icon: XCircle, badgeClass: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400" },
  };

  const vc = verdictConfig[metrics.verdict];
  const VerdictIcon = vc.icon;

  const gateIcon = (status: "pass" | "warn" | "fail") => {
    switch (status) {
      case "pass":
        return <CheckCircle2 className="h-5 w-5 text-green-500" />;
      case "warn":
        return <AlertTriangle className="h-5 w-5 text-amber-500" />;
      case "fail":
        return <XCircle className="h-5 w-5 text-red-500" />;
    }
  };

  return (
    <div className="min-h-screen px-6 pb-6 pt-2 bg-gray-50 dark:bg-gray-900">
      <div className="max-w-7xl mx-auto space-y-5 relative z-10">
        {/* Filter Bar */}
        <div className="flex justify-end mb-4 bg-white/50 dark:bg-slate-900/50 p-2 rounded-xl backdrop-blur-sm border border-white/20 dark:border-white/5">
          <ObservabilityFilterBar />
        </div>

        {/* ═══════ HERO: Score + Verdict + Quick Stats ═══════ */}
        <GlowingCard
          className={`backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border ${vc.border}`}
          glowColor={metrics.verdict === "ship-it" ? "green" : metrics.verdict === "caution" ? "yellow" : "red"}
        >
          <CardContent className="py-6">
            <div className="flex flex-col md:flex-row items-center gap-6">
              {/* Score Circle */}
              <div className="flex flex-col items-center shrink-0">
                <div className="relative w-28 h-28">
                  <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
                    <circle cx="60" cy="60" r="52" stroke="currentColor" strokeWidth="10" fill="none" className="text-gray-200 dark:text-gray-700" />
                    <circle
                      cx="60" cy="60" r="52"
                      stroke="currentColor" strokeWidth="10" fill="none"
                      strokeLinecap="round"
                      strokeDasharray={`${(metrics.score / 100) * 327} 327`}
                      className={vc.color}
                      style={{ transition: "stroke-dasharray 0.6s ease" }}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className={`text-3xl font-extrabold ${vc.color}`}>{metrics.score}</span>
                    <span className="text-[10px] text-gray-500 dark:text-gray-400">/ 100</span>
                  </div>
                </div>
                <Badge className={`mt-2 ${vc.badgeClass} text-sm px-3 py-1`}>
                  <VerdictIcon className="h-4 w-4 mr-1" />
                  {vc.label}
                </Badge>
              </div>

              {/* Divider */}
              <div className="hidden md:block w-px h-24 bg-gray-200 dark:bg-gray-700" />

              {/* Stat Mini-Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 flex-1 w-full">
                {[
                  { label: "Total Tests", value: metrics.total, color: "text-gray-900 dark:text-white" },
                  { label: "Passed", value: metrics.passed, color: "text-green-600 dark:text-green-400" },
                  { label: "Failed", value: metrics.failed, color: "text-red-600 dark:text-red-400" },
                  { label: "Flaky", value: metrics.flaky, color: "text-amber-600 dark:text-amber-400" },
                  { label: "Skipped", value: metrics.skipped, color: "text-gray-500 dark:text-gray-400" },
                ].map((s) => (
                  <div key={s.label} className="rounded-lg bg-gray-50/80 dark:bg-gray-800/40 border border-gray-200/40 dark:border-gray-700/30 p-3 text-center">
                    <div className={`text-xl font-bold ${s.color}`}>{s.value}</div>
                    <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">{s.label}</div>
                  </div>
                ))}
              </div>

              {/* AI Explain Button */}
              {copilotReady && (
                <div className="shrink-0">
                  <AIAnalyzeButton
                    label="Explain Score"
                    disabled={!copilotReady || filteredTests.length === 0}
                    onAnalyze={async () => {
                      const ai = getObservabilityAI();
                      const result = await ai.assessReleaseRisks({
                        passRate: metrics.passRate,
                        failedTests: metrics.failed,
                        totalTests: metrics.total,
                        flakyTests: metrics.flaky,
                        avgDuration: metrics.avgDuration,
                        suiteSummaries,
                      });
                      setAiScoreExplanation(result);
                    }}
                    size="sm"
                  />
                </div>
              )}
            </div>

            {/* AI Score Explanation (expandable below hero) */}
            {aiScoreExplanation && (
              <div className="mt-5 pt-4 border-t border-gray-200/50 dark:border-gray-700/30">
                <AIInsightPanel
                  title="Score Explanation"
                  content={aiScoreExplanation.narrative}
                  items={[
                    { label: "Overall Risk", value: aiScoreExplanation.overallRisk.toUpperCase() },
                    ...(aiScoreExplanation.riskFactors || []).map((rf) => ({
                      label: `${rf.category} (${rf.level})`,
                      value: `${rf.description} → ${rf.mitigation}`,
                    })),
                  ]}
                  secondaryItems={[
                    ...(aiScoreExplanation.qualityGates || []).map((qg) => ({
                      label: `${qg.status === "pass" ? "✅" : qg.status === "warn" ? "⚠️" : "❌"} ${qg.gate}`,
                      value: qg.detail,
                    })),
                    ...(aiScoreExplanation.actionItems || []).map((a, i) => ({
                      label: `Action ${i + 1}`,
                      value: a,
                    })),
                  ]}
                  onDismiss={() => setAiScoreExplanation(null)}
                />
              </div>
            )}
          </CardContent>
        </GlowingCard>

        {/* ═══════ TWO-COLUMN: Score Breakdown + Quality Gates ═══════ */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Score Breakdown */}
          <GlowingCard
            className={`backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border ${vc.border}`}
            glowColor={metrics.verdict === "ship-it" ? "green" : metrics.verdict === "caution" ? "yellow" : "red"}
          >
            <CardHeader className="pb-2">
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${metrics.verdict === "ship-it" ? "bg-green-500/10" : metrics.verdict === "caution" ? "bg-amber-500/10" : "bg-red-500/10"}`}>
                  <Shield className={`h-5 w-5 ${vc.color}`} />
                </div>
                <div>
                  <CardTitle className="text-sm text-gray-900 dark:text-white">Score Breakdown</CardTitle>
                  <CardDescription className="text-xs text-gray-600 dark:text-gray-400">
                    Weighted components contributing to the readiness score
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {metrics.breakdown.map((b) => (
                  <div key={b.category} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-gray-700 dark:text-gray-300">{b.category}</span>
                      <span className="text-gray-500 dark:text-gray-400">{b.score}% <span className="text-[10px]">(wt {b.weight}%)</span></span>
                    </div>
                    <Progress value={b.score} className="h-2" />
                    <p className="text-xs text-gray-500 dark:text-gray-400">{b.details}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </GlowingCard>

          {/* Quality Gate Checklist */}
          <GlowingCard className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30" glowColor="blue">
            <CardHeader className="pb-2">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-500/10 rounded-lg">
                  <CheckCircle2 className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <CardTitle className="text-sm text-gray-900 dark:text-white">Quality Gates</CardTitle>
                  <CardDescription className="text-xs text-gray-600 dark:text-gray-400">
                    Automated checks that must pass before shipping
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {qualityGates.map((qg) => (
                  <div
                    key={qg.gate}
                    className={`flex items-center justify-between p-3 rounded-lg border ${
                      qg.status === "pass"
                        ? "border-green-200/50 dark:border-green-800/30 bg-green-50/50 dark:bg-green-950/10"
                        : qg.status === "warn"
                        ? "border-amber-200/50 dark:border-amber-800/30 bg-amber-50/50 dark:bg-amber-950/10"
                        : "border-red-200/50 dark:border-red-800/30 bg-red-50/50 dark:bg-red-950/10"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      {gateIcon(qg.status)}
                      <span className="font-medium text-sm text-gray-800 dark:text-gray-200">{qg.gate}</span>
                    </div>
                    <span className="text-sm text-gray-600 dark:text-gray-400">{qg.detail}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex items-center gap-2">
                <Badge variant="outline" className="text-xs">
                  {qualityGates.filter((g) => g.status === "pass").length}/{qualityGates.length} gates passing
                </Badge>
                {qualityGates.every((g) => g.status === "pass") && (
                  <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400 text-xs">
                    <Sparkles className="h-3 w-3 mr-1" />
                    All Clear
                  </Badge>
                )}
              </div>
            </CardContent>
          </GlowingCard>
        </div>

        {/* ═══════ TWO-COLUMN: AI Trend Narrative + AI Risk Radar ═══════ */}
        {copilotReady && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* AI Trend Narrative */}
            <Card className="border-purple-200/50 dark:border-purple-800/30 bg-gradient-to-br from-purple-50/50 to-indigo-50/50 dark:from-purple-950/20 dark:to-indigo-950/20">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-purple-500/10 rounded-lg">
                      <TrendingUp className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                    </div>
                    <div>
                      <CardTitle className="text-sm font-medium text-purple-600 dark:text-purple-400">
                        AI Trend Narrative
                      </CardTitle>
                      <CardDescription className="text-xs">Historical trends & predictions</CardDescription>
                    </div>
                  </div>
                  <AIAnalyzeButton
                    label="Generate"
                    disabled={!copilotReady || dailyData.length === 0}
                    onAnalyze={async () => {
                      const ai = getObservabilityAI();
                      const result = await ai.generateTrendNarrative(dailyData);
                      setAiTrendNarrative(result);
                    }}
                    size="sm"
                  />
                </div>
              </CardHeader>
              {aiTrendNarrative && (
                <CardContent className="pt-0">
                  <AIInsightPanel
                    title="Trend Analysis & Predictions"
                    content={aiTrendNarrative.narrative}
                    items={[
                      ...(aiTrendNarrative.trends || []).map((t, i) => ({
                        label: t.metric || `Trend ${i + 1}`,
                        value: `${t.direction} — ${t.significance}`,
                      })),
                      ...(aiTrendNarrative.actionItems || []).map((a, i) => ({
                        label: `Action ${i + 1}`,
                        value: a,
                      })),
                    ]}
                    secondaryItems={(aiTrendNarrative.predictions || []).map((p, i) => ({
                      label: `Prediction ${i + 1}`,
                      value: p,
                    }))}
                    onDismiss={() => setAiTrendNarrative(null)}
                  />
                </CardContent>
              )}
            </Card>

            {/* AI Risk Radar */}
            <Card className="border-orange-200/50 dark:border-orange-800/30 bg-gradient-to-br from-orange-50/50 to-red-50/50 dark:from-orange-950/20 dark:to-red-950/20">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-orange-500/10 rounded-lg">
                      <Radar className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                    </div>
                    <div>
                      <CardTitle className="text-sm font-medium text-orange-600 dark:text-orange-400">
                        AI Risk Radar
                      </CardTitle>
                      <CardDescription className="text-xs">Release risks & mitigation strategies</CardDescription>
                    </div>
                  </div>
                  <AIAnalyzeButton
                    label="Assess Risks"
                    disabled={!copilotReady || filteredTests.length === 0}
                    onAnalyze={async () => {
                      const ai = getObservabilityAI();
                      const result = await ai.assessReleaseRisks({
                        passRate: metrics.passRate,
                        failedTests: metrics.failed,
                        totalTests: metrics.total,
                        flakyTests: metrics.flaky,
                        avgDuration: metrics.avgDuration,
                        suiteSummaries,
                      });
                      setAiRiskAssessment(result);
                    }}
                    size="sm"
                  />
                </div>
              </CardHeader>
              {aiRiskAssessment && (
                <CardContent className="pt-0">
                  <AIInsightPanel
                    title="Release Risk Assessment"
                    content={aiRiskAssessment.narrative}
                    items={[
                      { label: "Overall Risk", value: aiRiskAssessment.overallRisk.toUpperCase() },
                      ...(aiRiskAssessment.riskFactors || []).map((rf) => ({
                        label: `${rf.category} (${rf.level})`,
                        value: `${rf.description} → ${rf.mitigation}`,
                      })),
                    ]}
                    secondaryItems={[
                      ...(aiRiskAssessment.qualityGates || []).map((qg) => ({
                        label: `${qg.status === "pass" ? "✅" : qg.status === "warn" ? "⚠️" : "❌"} ${qg.gate}`,
                        value: qg.detail,
                      })),
                      ...(aiRiskAssessment.actionItems || []).map((a, i) => ({
                        label: `Action ${i + 1}`,
                        value: a,
                      })),
                    ]}
                    onDismiss={() => setAiRiskAssessment(null)}
                  />
                </CardContent>
              )}
            </Card>
          </div>
        )}

      </div>
    </div>
  );
}
