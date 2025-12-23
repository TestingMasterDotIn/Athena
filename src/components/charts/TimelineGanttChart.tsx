import React, { useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell
} from 'recharts';
import { TestBehavior } from '../../types/behaviors';
import { Info } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';

interface TimelineGanttChartProps {
  data: Array<{ name: string; tests: TestBehavior[] }>;
  groupBy: 'thread' | 'suite' | 'status';
  showConcurrency: boolean;
}

const TimelineGanttChart: React.FC<TimelineGanttChartProps> = ({ data, groupBy, showConcurrency }) => {
  // Helper function to format duration
  const formatDuration = (durationMs: number): string => {
    if (!durationMs || durationMs === 0) return '0s';
    if (durationMs < 0) return 'N/A';
    const seconds = durationMs / 1000;
    const minutes = seconds / 60;
    const hours = minutes / 60;
    if (hours >= 1) return `${hours.toFixed(1)}h`;
    if (minutes >= 1) return `${minutes.toFixed(1)}m`;
    return `${seconds.toFixed(1)}s`;
  };

  if (!data || data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-muted-foreground">
        No timeline data available
      </div>
    );
  }

  // Process data for Recharts
  const chartData = data.map(group => {
    const validTests = group.tests.filter(t => t.time && t.time.start && t.time.stop);

    if (validTests.length === 0) return null;

    const startTimes = validTests.map(t => t.time!.start);
    const stopTimes = validTests.map(t => t.time!.stop);
    const minStart = Math.min(...startTimes);
    const maxStop = Math.max(...stopTimes);

    return {
      name: group.name,
      start: minStart,
      end: maxStop,
      duration: maxStop - minStart,
      testCount: validTests.length,
      tests: validTests,
      // Range for BarChart: [start, end]
      range: [minStart, maxStop]
    };
  }).filter(Boolean);

  // Custom Tooltip
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-3 rounded-xl shadow-xl min-w-[200px]">
          <p className="font-semibold text-slate-900 dark:text-slate-100 mb-1">{label}</p>
          <div className="text-xs space-y-1 text-slate-600 dark:text-slate-400">
            <p>Start: {new Date(data.start).toLocaleTimeString()}</p>
            <p>End: {new Date(data.end).toLocaleTimeString()}</p>
            <p>Duration: {formatDuration(data.duration)}</p>
            <p>Tests: {data.testCount}</p>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="w-full">
      <div className="h-96 mb-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            layout="vertical"
            data={chartData}
            margin={{ top: 20, right: 30, left: 40, bottom: 5 }}
          >
            <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="rgba(148, 163, 184, 0.1)" />
            <XAxis
              type="number"
              domain={['dataMin', 'dataMax']}
              tickFormatter={(tick) => new Date(tick).toLocaleTimeString()}
              stroke="#94a3b8"
              fontSize={12}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              dataKey="name"
              type="category"
              width={100}
              stroke="#94a3b8"
              fontSize={12}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(148, 163, 184, 0.1)' }} />
            <Bar dataKey="range" barSize={20} radius={[4, 4, 4, 4]}>
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={index % 2 === 0 ? '#8b5cf6' : '#6366f1'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {showConcurrency && (
        <div className="mt-4 text-sm text-muted-foreground text-center">
          {chartData.length} {groupBy}s active
        </div>
      )}

      {/* Group details list below chart */}
      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {chartData.map((group: any, index: number) => (
          <div key={group.name} className="p-3 bg-muted/50 rounded-lg relative border border-transparent hover:border-slate-200 dark:hover:border-slate-700 transition-colors">
            <div className="flex items-center justify-between mb-2">
              <div className="font-medium text-sm text-slate-700 dark:text-slate-300">
                {group.name}
              </div>
              <Dialog>
                <DialogTrigger asChild>
                  <button className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-full transition-colors">
                    <Info className="h-4 w-4 text-gray-500" />
                  </button>
                </DialogTrigger>
                <DialogContent className="max-w-2xl">
                  <DialogHeader>
                    <DialogTitle>{group.name} Details</DialogTitle>
                  </DialogHeader>
                  <div className="py-4">
                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-lg">
                        <div className="text-sm text-slate-500">Duration</div>
                        <div className="text-lg font-bold">{formatDuration(group.duration)}</div>
                      </div>
                      <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-lg">
                        <div className="text-sm text-slate-500">Tests</div>
                        <div className="text-lg font-bold">{group.testCount}</div>
                      </div>
                    </div>
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {group.tests.map((test: TestBehavior, i: number) => (
                        <div key={i} className="flex items-center justify-between p-2 bg-slate-50 dark:bg-slate-800/50 rounded text-sm">
                          <span className="truncate max-w-[300px]" title={test.name}>{test.name}</span>
                          <Badge variant={test.status === 'passed' ? 'default' : 'destructive'} className="text-xs">
                            {test.status}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>
            <div className="text-xs text-slate-500">
              {new Date(group.start).toLocaleTimeString()} - {new Date(group.end).toLocaleTimeString()}
            </div>
            <div className="mt-2 h-1.5 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{
                  width: '100%',
                  backgroundColor: index % 2 === 0 ? '#8b5cf6' : '#6366f1'
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default TimelineGanttChart;
