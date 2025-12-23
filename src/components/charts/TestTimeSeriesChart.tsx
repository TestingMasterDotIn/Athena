import React from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';
import { TestBehavior } from '../../types/behaviors';
import { format } from 'date-fns';

interface TestTimeSeriesChartProps {
  tests: TestBehavior[];
}

const TestTimeSeriesChart: React.FC<TestTimeSeriesChartProps> = ({ tests }) => {
  // Generate mock data if no tests available
  const generateMockData = () => {
    const days = 14;
    return Array.from({ length: days }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - (days - i - 1));
      return {
        date: date.toISOString().split('T')[0],
        passed: Math.floor(Math.random() * 20) + 10,
        failed: Math.floor(Math.random() * 5),
        timestamp: date.getTime()
      };
    });
  };

  const processData = () => {
    if (!tests || tests.length === 0) return generateMockData();

    // Group tests by runId (or date if runId missing)
    const groupedData = tests.reduce((acc, test) => {
      if (!test.time?.start) return acc;

      let key = test.runId;
      let timestamp = test.time.start;

      if (!key) {
        const date = new Date(test.time.start < 10000000000 ? test.time.start * 1000 : test.time.start);
        if (isNaN(date.getTime())) return acc;
        key = date.toISOString().split('T')[0];
        timestamp = date.getTime();
      }

      if (!acc[key]) {
        acc[key] = {
          passed: 0,
          failed: 0,
          timestamp: timestamp,
          date: new Date(timestamp).toLocaleDateString()
        };
      }

      if (timestamp < acc[key].timestamp) {
        acc[key].timestamp = timestamp;
      }

      if (test.status === 'passed') {
        acc[key].passed++;
      } else if (test.status === 'failed' || test.status === 'broken') {
        acc[key].failed++;
      }

      return acc;
    }, {} as Record<string, { passed: number; failed: number; timestamp: number; date: string }>);

    return Object.values(groupedData).sort((a, b) => a.timestamp - b.timestamp);
  };

  const data = processData();

  // Custom Tooltip
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const dateStr = new Date(payload[0].payload.timestamp).toLocaleDateString(undefined, {
        month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
      });

      return (
        <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-3 rounded-xl shadow-xl min-w-[150px]">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">{dateStr}</p>
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Passed</span>
              </div>
              <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">{payload[0].value}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-rose-500"></div>
                <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Failed</span>
              </div>
              <span className="text-sm font-bold text-rose-600 dark:text-rose-400">{payload[1].value}</span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="colorPassed" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="colorFailed" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148, 163, 184, 0.1)" />
          <XAxis
            dataKey="timestamp"
            tickFormatter={(tick) => new Date(tick).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
            stroke="#94a3b8"
            fontSize={12}
            tickLine={false}
            axisLine={false}
            minTickGap={30}
          />
          <YAxis
            stroke="#94a3b8"
            fontSize={12}
            tickLine={false}
            axisLine={false}
            tickFormatter={(value) => `${value}`}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ stroke: '#94a3b8', strokeWidth: 1, strokeDasharray: '4 4' }} />
          <Area
            type="monotone"
            dataKey="passed"
            stroke="#10b981"
            strokeWidth={2}
            fillOpacity={1}
            fill="url(#colorPassed)"
            stackId="1"
          />
          <Area
            type="monotone"
            dataKey="failed"
            stroke="#ef4444"
            strokeWidth={2}
            fillOpacity={1}
            fill="url(#colorFailed)"
            stackId="1"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

export default TestTimeSeriesChart;
