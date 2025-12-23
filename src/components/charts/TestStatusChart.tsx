import React, { useRef } from 'react';
import {
  RadialBarChart,
  RadialBar,
  Legend,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { useContainerDimensions } from '@/hooks/useContainerDimensions';

interface TestStatusChartProps {
  passed: number;
  failed: number;
  broken: number;
  skipped: number;
  chartType?: 'pie' | 'bar';
}

const TestStatusChart: React.FC<TestStatusChartProps> = ({
  passed,
  failed,
  broken,
  skipped,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { width } = useContainerDimensions(containerRef);
  const total = passed + failed + broken + skipped;

  // Adaptive Logic
  const isNarrow = width < 300; // Breakpoint for switching layout

  // Chart Position & Size
  const cx = isNarrow ? "50%" : "35%";
  const innerRadius = isNarrow ? "40%" : "40%";
  const outerRadius = isNarrow ? "100%" : "85%";

  // Legend Props
  const legendProps: any = isNarrow ? {
    layout: "horizontal",
    verticalAlign: "bottom",
    align: "center",
    wrapperStyle: {
      paddingTop: '20px',
      fontFamily: 'Inter, sans-serif',
      fontSize: '11px',
      fontWeight: 500,
      color: '#94a3b8',
      width: '100%'
    }
  } : {
    layout: "vertical",
    verticalAlign: "middle",
    align: "right",
    wrapperStyle: {
      paddingLeft: '10px',
      fontFamily: 'Inter, sans-serif',
      fontSize: '12px',
      fontWeight: 500,
      color: '#94a3b8',
      maxWidth: '120px'
    }
  };

  if (total === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        <p>No test data available</p>
      </div>
    );
  }

  const data = [
    { name: 'Passed', count: passed, fill: '#10b981' },
    { name: 'Failed', count: failed, fill: '#ef4444' },
    { name: 'Broken', count: broken, fill: '#f97316' },
    { name: 'Skipped', count: skipped, fill: '#6b7280' },
  ].filter(item => item.count > 0).sort((a, b) => b.count - a.count);

  // Custom Tooltip
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-3 rounded-xl shadow-xl z-50">
          <p className="font-semibold text-slate-900 dark:text-slate-100">{data.name}</p>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {data.count} tests ({((data.count / total) * 100).toFixed(1)}%)
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div ref={containerRef} className="h-64 w-full relative flex flex-col items-center justify-center">
      <ResponsiveContainer width="100%" height="100%">
        <RadialBarChart
          cx={cx}
          cy="50%"
          innerRadius={innerRadius}
          outerRadius={outerRadius}
          barSize={isNarrow ? 15 : 20}
          data={data}
          startAngle={90}
          endAngle={-270}
        >
          <RadialBar
            background={{ fill: 'rgba(255, 255, 255, 0.05)' }}
            dataKey="count"
            cornerRadius={10}
            label={false}
          />
          <Tooltip content={<CustomTooltip />} cursor={false} />
          <Legend
            iconSize={10}
            {...legendProps}
          />
        </RadialBarChart>
      </ResponsiveContainer>

      {/* Center Text for Total */}
      <div
        className="absolute top-1/2 transform -translate-y-1/2 text-center pointer-events-none transition-all duration-300"
        style={{ left: cx, transform: `translate(-50%, -50%)` }}
      >
        <div className={`font-bold text-slate-800 dark:text-slate-100 tracking-tight ${isNarrow ? 'text-2xl' : 'text-3xl'}`}>
          {total}
        </div>
        <div className="text-[10px] uppercase tracking-widest text-slate-500 dark:text-slate-400 font-semibold">
          Total
        </div>
      </div>
    </div>
  );
};

export default TestStatusChart;
