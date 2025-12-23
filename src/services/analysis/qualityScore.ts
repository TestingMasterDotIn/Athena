import { TestBehavior } from '@/types/behaviors';
import { analyzePerformance } from './performanceAnalysis';

export interface QualityMetric {
    score: number; // 0-100
    grade: string; // A, B, C...
    label: string;
    impact: 'positive' | 'negative' | 'neutral';
    value: string;
}

export interface QualityScorecard {
    overallScore: number;
    overallGrade: string;
    metrics: {
        reliability: QualityMetric;
        stability: QualityMetric;
        performance: QualityMetric;
    };
    insights: string[];
}

export const calculateQualityScore = (tests: TestBehavior[]): QualityScorecard => {
    if (tests.length === 0) {
        return {
            overallScore: 0,
            overallGrade: 'N/A',
            metrics: {
                reliability: { score: 0, grade: '-', label: 'Pass Rate', impact: 'neutral', value: '0%' },
                stability: { score: 0, grade: '-', label: 'Stability', impact: 'neutral', value: '0%' },
                performance: { score: 0, grade: '-', label: 'Performance', impact: 'neutral', value: '-' }
            },
            insights: ['No data available']
        };
    }

    // 1. Reliability (Pass Rate) - Weight 40%
    const passed = tests.filter(t => t.status === 'passed').length;
    const passRate = (passed / tests.length) * 100;

    // 2. Stability (Flakiness & Broken) - Weight 30%
    // Simplified: "Stability" = 100 - (Flaky% + Broken%)
    const flaky = tests.filter(t => t.flaky).length;
    const broken = tests.filter(t => t.status === 'broken').length;
    const unstableRate = ((flaky + broken) / tests.length) * 100;
    const stabilityScore = Math.max(0, 100 - (unstableRate * 2)); // Penalize instability heavily

    // 3. Performance (Regressions) - Weight 30%
    // Use analyzePerformance to check regressions
    const perfAnalysis = analyzePerformance(tests);
    const regressionCount = perfAnalysis.topRegressions.length;
    const performanceScore = Math.max(0, 100 - (regressionCount * 10)); // Lose 10 points per regression

    // Weighted Average
    const overallScore = Math.round(
        (passRate * 0.4) +
        (stabilityScore * 0.3) +
        (performanceScore * 0.3)
    );

    const getGrade = (s: number) => {
        if (s >= 97) return 'A+';
        if (s >= 93) return 'A';
        if (s >= 90) return 'A-';
        if (s >= 87) return 'B+';
        if (s >= 83) return 'B';
        if (s >= 80) return 'B-';
        if (s >= 70) return 'C';
        if (s >= 60) return 'D';
        return 'F';
    };

    const insights: string[] = [];
    if (passRate < 90) insights.push(`Reliability is low (${passRate.toFixed(1)}%). Investigate failed tests.`);
    if (flaky > 0) insights.push(`${flaky} flaky tests detected affecting stability.`);
    if (regressionCount > 0) insights.push(`${regressionCount} performance regressions detected.`);

    if (insights.length === 0) insights.push("System is healthy. Great job!");

    return {
        overallScore,
        overallGrade: getGrade(overallScore),
        metrics: {
            reliability: {
                score: passRate,
                grade: getGrade(passRate),
                label: 'Pass Rate',
                impact: passRate > 90 ? 'positive' : 'negative',
                value: `${passRate.toFixed(1)}%`
            },
            stability: {
                score: stabilityScore,
                grade: getGrade(stabilityScore),
                label: 'Stability',
                impact: stabilityScore > 80 ? 'positive' : 'negative',
                value: `${(100 - unstableRate).toFixed(1)}%`
            },
            performance: {
                score: performanceScore,
                grade: getGrade(performanceScore),
                label: 'Performance',
                impact: performanceScore > 80 ? 'positive' : 'negative',
                value: regressionCount === 0 ? 'Optimal' : `${regressionCount} Regressions`
            }
        },
        insights
    };
};
