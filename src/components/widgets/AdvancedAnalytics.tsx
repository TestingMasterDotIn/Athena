import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertTriangle,
  RefreshCw,
  GitBranch,
  Clock,
  Zap,
  TrendingDown,
  Activity,
  Layers
} from 'lucide-react';
import { TestData } from '../../types/behaviors';
import { cn } from '@/lib/utils';

interface AdvancedAnalyticsProps {
  testData: TestData;
}

const AdvancedAnalytics: React.FC<AdvancedAnalyticsProps> = ({ testData }) => {
  const {
    flakiness,
    failureClusters,
    retryAnalysis,
    performanceMetrics
  } = testData;

  // Calculate flaky test statistics
  const flakyTests = flakiness?.flakyTests || [];
  const totalFlakyTests = flakyTests.length;
  const averageFlakiness = flakyTests.length > 0
    ? flakyTests.reduce((sum, test) => sum + test.flakinessScore, 0) / flakyTests.length
    : 0;

  // Calculate retry statistics
  const totalRetries = retryAnalysis?.totalRetries || 0;
  const retriedTests = retryAnalysis?.retriedTests || 0;
  const retryRate = testData.tests.length > 0 ? (retriedTests / testData.tests.length) * 100 : 0;

  // Performance metrics
  const avgDuration = performanceMetrics?.averageDuration || 0;
  const slowestTest = performanceMetrics?.slowestTest;
  const fastestTest = performanceMetrics?.fastestTest;

  return (
    <div className="space-y-6">
      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-slate-200 dark:border-slate-800 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-600 dark:text-slate-400">Flaky Tests</CardTitle>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">{totalFlakyTests}</div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Avg Score: {averageFlakiness.toFixed(2)}
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200 dark:border-slate-800 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-600 dark:text-slate-400">Test Retries</CardTitle>
            <RefreshCw className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">{totalRetries}</div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {retryRate.toFixed(1)}% of tests retried
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200 dark:border-slate-800 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-600 dark:text-slate-400">Failure Clusters</CardTitle>
            <GitBranch className="h-4 w-4 text-rose-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">
              {failureClusters?.clusters?.length || 0}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Common failure patterns
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200 dark:border-slate-800 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-600 dark:text-slate-400">Avg Duration</CardTitle>
            <Clock className="h-4 w-4 text-violet-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">
              {(avgDuration / 1000).toFixed(1)}s
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Per test execution
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Detailed Analytics */}
      <Tabs defaultValue="flaky" className="w-full">
        <TabsList className="w-full justify-start border-b border-slate-200 dark:border-slate-800 bg-transparent p-0 h-auto rounded-none">
          <TabsTrigger
            value="flaky"
            className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-amber-500 rounded-none px-4 py-2"
          >
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4" />
              Flaky Tests
            </div>
          </TabsTrigger>
          <TabsTrigger
            value="retries"
            className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-blue-500 rounded-none px-4 py-2"
          >
            <div className="flex items-center gap-2">
              <RefreshCw className="h-4 w-4" />
              Retries
            </div>
          </TabsTrigger>
          <TabsTrigger
            value="clusters"
            className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-rose-500 rounded-none px-4 py-2"
          >
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4" />
              Failure Clusters
            </div>
          </TabsTrigger>
          <TabsTrigger
            value="performance"
            className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-violet-500 rounded-none px-4 py-2"
          >
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4" />
              Performance
            </div>
          </TabsTrigger>
        </TabsList>

        <div className="mt-6">
          <TabsContent value="flaky" className="space-y-4 m-0">
            <div className="grid gap-4">
              {flakyTests.length > 0 ? (
                flakyTests.slice(0, 10).map((test, index) => (
                  <div key={index} className="flex items-center justify-between p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:shadow-sm transition-shadow">
                    <div className="flex-1 min-w-0 mr-4">
                      <div className="font-medium text-slate-900 dark:text-slate-100 truncate" title={test.testName}>
                        {test.testName}
                      </div>
                      <div className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                        {test.passCount} passes, {test.failCount} failures
                      </div>
                    </div>
                    <Badge
                      variant={test.flakinessScore > 0.7 ? "destructive" : "secondary"}
                      className="whitespace-nowrap"
                    >
                      {(test.flakinessScore * 100).toFixed(0)}% flaky
                    </Badge>
                  </div>
                ))
              ) : (
                <div className="text-center py-12 text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/50 rounded-lg border border-dashed border-slate-200 dark:border-slate-800">
                  No flaky tests detected
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="retries" className="space-y-6 m-0">
            {retryAnalysis && retryAnalysis.retriedTests > 0 ? (
              <>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 bg-blue-50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-900/30 rounded-lg text-center">
                    <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">{retryAnalysis.retriedTests}</div>
                    <div className="text-sm text-blue-600/80 dark:text-blue-400/80">Tests with retries</div>
                  </div>
                  <div className="p-4 bg-blue-50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-900/30 rounded-lg text-center">
                    <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">{retryAnalysis.totalRetries}</div>
                    <div className="text-sm text-blue-600/80 dark:text-blue-400/80">Total retry attempts</div>
                  </div>
                  <div className="p-4 bg-blue-50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-900/30 rounded-lg text-center">
                    <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                      {((retryAnalysis.successfulRetries / retryAnalysis.totalRetries) * 100).toFixed(1)}%
                    </div>
                    <div className="text-sm text-blue-600/80 dark:text-blue-400/80">Retry success rate</div>
                  </div>
                </div>

                <div className="space-y-3">
                  <h4 className="text-sm font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Most Retried Tests</h4>
                  {retryAnalysis.mostRetriedTests?.slice(0, 5).map((test, index) => (
                    <div key={index} className="flex items-center justify-between p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
                      <span className="font-medium text-slate-900 dark:text-slate-100 truncate flex-1 mr-4" title={test.testName}>
                        {test.testName}
                      </span>
                      <Badge variant="outline" className="bg-slate-50 dark:bg-slate-800">
                        {test.retryCount} retries
                      </Badge>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="text-center py-12 text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/50 rounded-lg border border-dashed border-slate-200 dark:border-slate-800">
                No test retries detected
              </div>
            )}
          </TabsContent>

          <TabsContent value="clusters" className="space-y-4 m-0">
            {failureClusters && failureClusters.clusters && failureClusters.clusters.length > 0 ? (
              <div className="space-y-4">
                {failureClusters.clusters.map((cluster, index) => (
                  <div key={index} className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                    <div className="bg-slate-50 dark:bg-slate-900/50 p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                      <div>
                        <h4 className="font-medium text-slate-900 dark:text-slate-100">Cluster #{index + 1}</h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Similarity: {(cluster.similarity * 100).toFixed(1)}%
                        </p>
                      </div>
                      <Badge variant="destructive">{cluster.tests.length} tests</Badge>
                    </div>
                    <div className="p-4 bg-white dark:bg-slate-900">
                      <div className="text-sm font-mono bg-slate-100 dark:bg-slate-950 p-3 rounded text-slate-700 dark:text-slate-300 mb-4 overflow-x-auto">
                        {cluster.commonError}
                      </div>
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase">Affected Tests</p>
                        {cluster.tests.slice(0, 5).map((testName, testIndex) => (
                          <div key={testIndex} className="text-sm text-slate-600 dark:text-slate-300 truncate pl-2 border-l-2 border-slate-200 dark:border-slate-800">
                            {testName}
                          </div>
                        ))}
                        {cluster.tests.length > 5 && (
                          <div className="text-sm text-slate-400 pl-2 italic">
                            ... and {cluster.tests.length - 5} more
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/50 rounded-lg border border-dashed border-slate-200 dark:border-slate-800">
                No failure clusters detected
              </div>
            )}
          </TabsContent>

          <TabsContent value="performance" className="space-y-6 m-0">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 bg-emerald-50 dark:bg-emerald-900/10 border border-emerald-100 dark:border-emerald-900/30 rounded-lg text-center">
                <Zap className="h-6 w-6 mx-auto mb-2 text-emerald-600 dark:text-emerald-400" />
                <div className="text-xl font-bold text-emerald-700 dark:text-emerald-300">
                  {fastestTest ? (fastestTest.duration / 1000).toFixed(2) : 'N/A'}s
                </div>
                <div className="text-xs text-emerald-600/80 dark:text-emerald-400/80 mt-1">Fastest Test</div>
              </div>

              <div className="p-4 bg-violet-50 dark:bg-violet-900/10 border border-violet-100 dark:border-violet-900/30 rounded-lg text-center">
                <Clock className="h-6 w-6 mx-auto mb-2 text-violet-600 dark:text-violet-400" />
                <div className="text-xl font-bold text-violet-700 dark:text-violet-300">
                  {(avgDuration / 1000).toFixed(2)}s
                </div>
                <div className="text-xs text-violet-600/80 dark:text-violet-400/80 mt-1">Average Duration</div>
              </div>

              <div className="p-4 bg-rose-50 dark:bg-rose-900/10 border border-rose-100 dark:border-rose-900/30 rounded-lg text-center">
                <TrendingDown className="h-6 w-6 mx-auto mb-2 text-rose-600 dark:text-rose-400" />
                <div className="text-xl font-bold text-rose-700 dark:text-rose-300">
                  {slowestTest ? (slowestTest.duration / 1000).toFixed(2) : 'N/A'}s
                </div>
                <div className="text-xs text-rose-600/80 dark:text-rose-400/80 mt-1">Slowest Test</div>
              </div>
            </div>

            {performanceMetrics?.durationDistribution && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-6">
                <h4 className="text-sm font-medium text-slate-900 dark:text-slate-100 mb-4">Duration Distribution</h4>
                <div className="space-y-3">
                  {Object.entries(performanceMetrics.durationDistribution).map(([range, count]) => {
                    const countNum = typeof count === 'number' ? count : 0;
                    const percentage = (countNum / testData.tests.length) * 100;
                    return (
                      <div key={range} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-slate-700 dark:text-slate-300">{range}</span>
                          <span className="text-slate-500">{countNum} tests ({percentage.toFixed(1)}%)</span>
                        </div>
                        <Progress value={percentage} className="h-2" />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
};

export default AdvancedAnalytics;
