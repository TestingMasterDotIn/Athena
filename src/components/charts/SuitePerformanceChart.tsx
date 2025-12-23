import React, { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import { TestBehavior } from '../../types/behaviors';

interface SuitePerformanceChartProps {
  tests: TestBehavior[];
}

const SuitePerformanceChart: React.FC<SuitePerformanceChartProps> = ({ tests }) => {
  const data = useMemo(() => {
    if (!tests || tests.length === 0) return [];

    const suiteMap = new Map<string, { name: string; passed: number; failed: number; broken: number; skipped: number; total: number }>();

    tests.forEach(test => {
      // Use packageName (Project) as the primary grouping key
      // Fallback to suiteName if package is missing, then "Unknown"
      const groupName = test.packageName || test.suiteName || 'Unknown Project';

      if (!suiteMap.has(groupName)) {
        suiteMap.set(groupName, { name: groupName, passed: 0, failed: 0, broken: 0, skipped: 0, total: 0 });
      }

      const item = suiteMap.get(groupName)!;
      item.total++;

      if (test.status === 'passed') item.passed++;
      else if (test.status === 'failed') item.failed++;
      else if (test.status === 'broken') item.broken++;
      else if (test.status === 'skipped') item.skipped++;
    });

    // Convert to array and sort by total tests (descending)
    return Array.from(suiteMap.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 15); // Top 15 suites to avoid overcrowding
  }, [tests]);

  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        <p>No suite data available</p>
      </div>
    );
  }

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-3 rounded-xl shadow-xl min-w-[200px]">
          <p className="font-semibold text-slate-900 dark:text-slate-100 mb-2 truncate max-w-[250px]">{label}</p>
          <div className="space-y-1">
            {payload.map((entry: any, index: number) => (
              entry.value > 0 && (
                <div key={index} className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }}></div>
                    <span className="text-sm text-slate-600 dark:text-slate-400 capitalize">{entry.name}</span>
                  </div>
                  <span className="text-sm font-medium text-slate-900 dark:text-slate-100">{entry.value}</span>
                </div>
              )
            ))}
            <div className="pt-2 mt-2 border-t border-slate-200 dark:border-slate-800 flex justify-between">
              <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Total</span>
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {payload.reduce((sum: number, entry: any) => sum + entry.value, 0)}
              </span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="h-[350px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 20, right: 30, left: 20, bottom: 60 }}
          barSize={20}
        >
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148, 163, 184, 0.1)" />
          <XAxis
            dataKey="name"
            stroke="#94a3b8"
            fontSize={12}
            tickLine={false}
            axisLine={false}
            angle={-45}
            textAnchor="end"
            height={60}
            interval={0}
            tickFormatter={(value) => value.length > 15 ? `${value.substring(0, 15)}...` : value}
          />
          <YAxis
            stroke="#94a3b8"
            fontSize={12}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(148, 163, 184, 0.1)' }} />
          <Legend
            verticalAlign="top"
            height={36}
            iconType="circle"
            iconSize={8}
            wrapperStyle={{ fontSize: '12px', color: '#94a3b8' }}
          />
          <Bar dataKey="passed" stackId="a" fill="#10b981" name="Passed" radius={[0, 0, 0, 0]} />
          <Bar dataKey="failed" stackId="a" fill="#ef4444" name="Failed" radius={[0, 0, 0, 0]} />
          <Bar dataKey="broken" stackId="a" fill="#f97316" name="Broken" radius={[0, 0, 0, 0]} />
          <Bar dataKey="skipped" stackId="a" fill="#6b7280" name="Skipped" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export default SuitePerformanceChart;
