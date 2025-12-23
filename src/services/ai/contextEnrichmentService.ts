import { testDataService } from './testDataService';

interface QueryIntent {
  type: 'failure_analysis' | 'performance' | 'trends' | 'flaky_tests' | 'summary' | 'optimization' | 'unknown';
  timeRange?: number; // hours
  limit?: number;
  specificTests?: string[];
}

export class ContextEnrichmentService {

  // Analyze user query to determine intent
  analyzeQueryIntent(query: string): QueryIntent {
    const lowerQuery = query.toLowerCase();

    console.log('Analyzing query intent for:', query);

    // Determine query type
    let type: QueryIntent['type'] = 'unknown';
    let timeRange = 24; // default 24 hours
    let limit = 5; // default top 5

    // Failure analysis
    if (lowerQuery.includes('fail') || lowerQuery.includes('error') || lowerQuery.includes('broken')) {
      type = 'failure_analysis';
    }
    // Performance analysis - added 'longest' to match your query
    else if (lowerQuery.includes('slow') || lowerQuery.includes('performance') ||
      lowerQuery.includes('execution time') || lowerQuery.includes('duration') ||
      lowerQuery.includes('longest')) {
      type = 'performance';
    }
    // Flaky test detection
    else if (lowerQuery.includes('flaky') || lowerQuery.includes('inconsistent') ||
      lowerQuery.includes('unstable') || lowerQuery.includes('intermittent')) {
      type = 'flaky_tests';
    }
    // Trend analysis
    else if (lowerQuery.includes('trend') || lowerQuery.includes('over time') ||
      lowerQuery.includes('history') || lowerQuery.includes('pattern')) {
      type = 'trends';
      timeRange = 168; // 7 days for trends
    }
    // Optimization suggestions
    else if (lowerQuery.includes('optimize') || lowerQuery.includes('improve') ||
      lowerQuery.includes('fix') || lowerQuery.includes('recommendation')) {
      type = 'optimization';
    }
    // Summary/Overview
    else if (lowerQuery.includes('summary') || lowerQuery.includes('overview') ||
      lowerQuery.includes('status') || lowerQuery.includes('report')) {
      type = 'summary';
    }

    // Extract time range if specified
    const timeMatches = lowerQuery.match(/(\d+)\s*(hour|day|week)/);
    if (timeMatches) {
      const value = parseInt(timeMatches[1]);
      const unit = timeMatches[2];
      if (unit.includes('hour')) {
        timeRange = value;
      } else if (unit.includes('day')) {
        timeRange = value * 24;
      } else if (unit.includes('week')) {
        timeRange = value * 168;
      }
    }

    // Extract limit if specified
    const limitMatches = lowerQuery.match(/top\s*(\d+)|(\d+)\s*most/);
    if (limitMatches) {
      limit = parseInt(limitMatches[1] || limitMatches[2]);
    }

    console.log('Query intent detected:', { type, timeRange, limit });
    return { type, timeRange, limit };
  }

  // Fetch relevant context based on query intent
  async fetchRelevantContext(intent: QueryIntent): Promise<any> {
    const context: any = {
      timestamp: new Date().toISOString(),
      queryType: intent.type,
      data: {}
    };

    try {
      // For all query types, we now provide a lightweight summary and let the AI ask for more details via tools
      // This significantly reduces token usage and allows for deeper analysis on demand

      const summary = await testDataService.getTestSummary();

      context.data = {
        summary: {
          metrics: summary?.metrics,
          topFailedTests: summary?.overview?.topFailedTests?.map((t: any) => ({ name: t.name, count: t.count })), // Only names and counts
          slowestTests: summary?.overview?.slowestTests?.map((t: any) => ({ name: t.name, avgDuration: t.avgDuration })), // Only names and duration
        },
        availableTools: [
          "fetch_test_details(testName) - Get error message and full details",
          "fetch_error_logs(testName) - Get stack traces",
          "fetch_source_code(fileName) - Get test code"
        ]
      };

    } catch (error) {
      console.error('Error fetching context:', error);
      context.error = 'Failed to fetch some test data';
    }

    return context;
  }

  // Format context for AI consumption
  formatContextForAI(context: any): string {
    // Debug logging
    console.log('Formatting context for AI:', JSON.stringify(context, null, 2));

    let formatted = `\n\n===== ACTUAL TEST DATA CONTEXT =====\n`;
    formatted += `Timestamp: ${context.timestamp}\n`;
    formatted += `Query Type: ${context.queryType}\n\n`;

    if (context.error) {
      formatted += `Note: ${context.error}\n\n`;
    }

    const data = context.data;

    // Check if we have any data
    if (!data || Object.keys(data).length === 0) {
      formatted += `NO DATA AVAILABLE: The test data API returned no results for the requested time period.\n`;
      formatted += `This might be because:\n`;
      formatted += `- No test executions occurred in the specified time range\n`;
      formatted += `- The test reports are older than the requested period\n`;
      formatted += `- The API endpoint is not accessible or returning empty results\n\n`;
      formatted += `Please check if test reports exist and are accessible.\n`;
      formatted += `===== END OF CONTEXT =====\n`;
      return formatted;
    }

    // Format based on the new lightweight summary structure
    if (data.summary) {
      formatted += `TEST SUITE SUMMARY:\n`;
      if (data.summary.metrics) {
        formatted += `- Total Failures (24h): ${data.summary.metrics.totalFailures24h}\n`;
        formatted += `- Flaky Tests: ${data.summary.metrics.flakyTestCount}\n`;
      }

      if (data.summary.topFailedTests?.length > 0) {
        formatted += `\nTOP FAILED TESTS:\n`;
        data.summary.topFailedTests.forEach((test: any) => {
          formatted += `- ${test.name} (${test.count} failures)\n`;
        });
      }

      if (data.summary.slowestTests?.length > 0) {
        formatted += `\nSLOWEST TESTS:\n`;
        data.summary.slowestTests.forEach((test: any) => {
          formatted += `- ${test.name} (${(test.avgDuration / 1000).toFixed(2)}s)\n`;
        });
      }
    }

    if (data.availableTools) {
      formatted += `\nAVAILABLE TOOLS:\n`;
      data.availableTools.forEach((tool: string) => {
        formatted += `- ${tool}\n`;
      });
      formatted += `\nUse these tools to fetch more details if needed.\n`;
    }

    formatted += `===== END OF CONTEXT =====\n`;
    return formatted;
  }

  // Helper methods for analysis
  private analyzeFailures(failures: any[], patterns: any[]): string {
    if (failures.length === 0) return 'No failures detected in the specified time range.';

    const totalFailures = failures.reduce((sum, f) => sum + f.count, 0);
    const mostCommonPattern = patterns[0];

    let analysis = `Total failure instances: ${totalFailures} across ${failures.length} unique tests. `;
    if (mostCommonPattern) {
      analysis += `Primary failure type is "${mostCommonPattern.pattern}" affecting ${mostCommonPattern.percentage.toFixed(1)}% of failures. `;
    }

    // Identify critical failures
    const criticalFailures = failures.filter(f => f.count > 5);
    if (criticalFailures.length > 0) {
      analysis += `Critical tests requiring immediate attention: ${criticalFailures.map(f => f.name).join(', ')}. `;
    }

    return analysis;
  }

  private calculatePerformanceMetrics(slowTests: any[]): any {
    if (slowTests.length === 0) return {};

    const avgDuration = slowTests.reduce((sum, t) => sum + t.avgDuration, 0) / slowTests.length;
    const maxDuration = Math.max(...slowTests.map(t => t.maxDuration));

    return {
      averageDuration: (avgDuration / 1000).toFixed(2) + 's',
      maximumDuration: (maxDuration / 1000).toFixed(2) + 's',
      testsOver30s: slowTests.filter(t => t.avgDuration > 30000).length,
      testsOver60s: slowTests.filter(t => t.avgDuration > 60000).length,
      totalSlowTests: slowTests.length
    };
  }

  private generatePerformanceRecommendations(slowTests: any[]): string {
    const recommendations = [];

    const verySlowTests = slowTests.filter(t => t.avgDuration > 60000);
    if (verySlowTests.length > 0) {
      recommendations.push(`- Split or parallelize ${verySlowTests.length} tests exceeding 60 seconds`);
    }

    const dbTests = slowTests.filter(t => t.name.toLowerCase().includes('database') || t.name.toLowerCase().includes('db'));
    if (dbTests.length > 0) {
      recommendations.push(`- Optimize database operations in ${dbTests.length} database-related tests`);
    }

    const e2eTests = slowTests.filter(t => t.name.toLowerCase().includes('e2e') || t.name.toLowerCase().includes('end-to-end'));
    if (e2eTests.length > 0) {
      recommendations.push(`- Consider using test doubles for ${e2eTests.length} E2E tests`);
    }

    recommendations.push('- Implement test result caching for deterministic tests');
    recommendations.push('- Review and optimize test data setup/teardown procedures');

    return recommendations.join('\n');
  }

  private calculateFlakyStatistics(flakyTests: any[]): any {
    if (flakyTests.length === 0) return {};

    const avgFlakiness = flakyTests.reduce((sum, t) => sum + t.flakiness, 0) / flakyTests.length;
    const highlyFlaky = flakyTests.filter(t => t.flakiness > 30);
    const moderatelyFlaky = flakyTests.filter(t => t.flakiness >= 15 && t.flakiness <= 30);

    return {
      totalFlakyTests: flakyTests.length,
      averageFlakiness: avgFlakiness.toFixed(1) + '%',
      highlyFlaky: highlyFlaky.length,
      moderatelyFlaky: moderatelyFlaky.length,
      estimatedTimeWaste: (flakyTests.reduce((sum, t) => sum + (t.failCount * 2), 0) / 60).toFixed(1) + ' hours'
    };
  }

  private generateStabilityRecommendations(flakyTests: any[]): string {
    const recommendations = [];

    if (flakyTests.length > 0) {
      recommendations.push(`- Add retry logic for ${Math.min(5, flakyTests.length)} most flaky tests`);
      recommendations.push('- Implement proper wait strategies and synchronization');
      recommendations.push('- Review and fix race conditions in asynchronous operations');
      recommendations.push('- Ensure proper test isolation and cleanup');
      recommendations.push('- Consider quarantining highly flaky tests until fixed');
    }

    return recommendations.join('\n');
  }

  private analyzeTrends(trends: any[]): string {
    if (trends.length < 2) return 'Insufficient data for trend analysis.';

    const recent = trends[trends.length - 1];
    const previous = trends[0];

    const passRateTrend = recent.passRate - previous.passRate;
    const failureTrend = recent.failedTests - previous.failedTests;
    const durationTrend = recent.avgDuration - previous.avgDuration;

    let analysis = '';

    if (passRateTrend < -5) {
      analysis += `Pass rate decreased by ${Math.abs(passRateTrend).toFixed(1)}% - investigation needed. `;
    } else if (passRateTrend > 5) {
      analysis += `Pass rate improved by ${passRateTrend.toFixed(1)}% - positive trend. `;
    }

    if (failureTrend > 5) {
      analysis += `Failure count increased by ${failureTrend} - requires attention. `;
    }

    if (durationTrend > 5000) {
      analysis += `Average test duration increased by ${(durationTrend / 1000).toFixed(1)}s - performance degradation detected. `;
    }

    return analysis || 'Test suite metrics are stable.';
  }

  private generatePredictions(trends: any[]): string {
    if (trends.length < 3) return 'Need more historical data for predictions.';

    // Simple linear trend prediction
    const recentTrends = trends.slice(-3);
    const passRates = recentTrends.map(t => t.passRate);
    const avgPassRate = passRates.reduce((a, b) => a + b, 0) / passRates.length;
    const trend = (passRates[2] - passRates[0]) / 2;

    let predictions = '';

    if (trend < -2) {
      predictions += `If current trend continues, pass rate may drop below ${(avgPassRate - 5).toFixed(1)}% within next week. `;
    } else if (trend > 2) {
      predictions += `Pass rate trending upward, may reach ${(avgPassRate + 5).toFixed(1)}% if improvements continue. `;
    }

    predictions += 'Recommend maintaining current testing practices and monitoring for anomalies.';

    return predictions;
  }

  private prioritizeIssues(failures: any[], slowTests: any[], flakyTests: any[]): any[] {
    const issues = [];

    // High priority: Frequent failures
    failures.filter(f => f.count > 3).forEach(f => {
      issues.push({
        priority: 'HIGH',
        type: 'FAILURE',
        test: f.name,
        impact: f.count * 10,
        description: `Test failing ${f.count} times`
      });
    });

    // Medium priority: Very slow tests
    slowTests.filter(t => t.avgDuration > 60000).forEach(t => {
      issues.push({
        priority: 'MEDIUM',
        type: 'PERFORMANCE',
        test: t.name,
        impact: (t.avgDuration / 1000),
        description: `Test taking ${(t.avgDuration / 1000).toFixed(1)}s on average`
      });
    });

    // Medium priority: Highly flaky tests
    flakyTests.filter(t => t.flakiness > 30).forEach(t => {
      issues.push({
        priority: 'MEDIUM',
        type: 'FLAKY',
        test: t.name,
        impact: t.flakiness,
        description: `Test flaky ${t.flakiness.toFixed(1)}% of the time`
      });
    });

    return issues.sort((a, b) => b.impact - a.impact).slice(0, 10);
  }

  private generateActionPlan(failures: any[], slowTests: any[], flakyTests: any[]): string {
    const plan = [];

    plan.push('IMMEDIATE ACTIONS (This Week):');
    if (failures.length > 0) {
      plan.push(`1. Fix top ${Math.min(3, failures.length)} failing tests`);
    }
    if (flakyTests.filter(t => t.flakiness > 40).length > 0) {
      plan.push('2. Add retry logic for highly flaky tests');
    }

    plan.push('\nSHORT TERM (Next 2 Weeks):');
    if (slowTests.filter(t => t.avgDuration > 60000).length > 0) {
      plan.push('3. Optimize tests exceeding 60 seconds');
    }
    plan.push('4. Implement proper wait strategies');

    plan.push('\nLONG TERM (Next Month):');
    plan.push('5. Refactor test architecture for better maintainability');
    plan.push('6. Implement comprehensive test monitoring');
    plan.push('7. Create test stability dashboard');

    return plan.join('\n');
  }

  private estimateImpact(failures: any[], slowTests: any[], flakyTests: any[]): string {
    const failureTimeWaste = failures.reduce((sum, f) => sum + (f.count * 5), 0); // 5 min per failure investigation
    const slowTimeWaste = slowTests.filter(t => t.avgDuration > 30000)
      .reduce((sum, t) => sum + ((t.avgDuration - 30000) * t.executions / 1000 / 60), 0);
    const flakyTimeWaste = flakyTests.reduce((sum, t) => sum + (t.failCount * 10), 0); // 10 min per flaky failure

    const totalTimeWaste = failureTimeWaste + slowTimeWaste + flakyTimeWaste;

    return `Estimated time savings if all issues fixed: ${(totalTimeWaste / 60).toFixed(1)} hours per week`;
  }

  private calculateHealthScore(summary: any): number {
    if (!summary || !summary.metrics) return 50;

    let score = 100;

    // Deduct for failures
    if (summary.metrics.totalFailures24h > 0) {
      score -= Math.min(30, summary.metrics.totalFailures24h * 2);
    }

    // Deduct for flaky tests
    if (summary.metrics.flakyTestCount > 0) {
      score -= Math.min(20, summary.metrics.flakyTestCount * 2);
    }

    // Deduct for slow tests
    if (summary.metrics.avgTestDuration > 30000) {
      score -= 10;
    }

    return Math.max(0, score);
  }

  private extractKeyInsights(summary: any): string {
    const insights = [];

    if (summary?.overview?.topFailedTests?.length > 0) {
      insights.push(`- ${summary.overview.topFailedTests[0].name} is the most problematic test`);
    }

    if (summary?.overview?.failurePatterns?.length > 0) {
      insights.push(`- ${summary.overview.failurePatterns[0].pattern} is the primary failure cause`);
    }

    if (summary?.metrics?.flakyTestCount > 5) {
      insights.push(`- ${summary.metrics.flakyTestCount} flaky tests need stabilization`);
    }

    if (summary?.metrics?.avgTestDuration > 20000) {
      insights.push('- Test suite performance needs optimization');
    }

    return insights.join('\n') || 'Test suite is performing within acceptable parameters';
  }
}

export const contextEnrichmentService = new ContextEnrichmentService();