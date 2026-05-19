import React, { useState, useEffect, useMemo } from 'react';
import { CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
  AreaChart,
  Area,
  LabelList,
} from 'recharts';
import {
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  Clock,
  Circle,
  Users,
  Layers,
  Loader2,
  BarChart2,
  Activity,
  Target,
} from 'lucide-react';
import { GlowingCard, PulsingDot } from '@/components/ReactBitsAnimations';
import {
  fetchBoardConfig,
  fetchBoardIssues,
  type JiraIssue,
  type JiraBoardConfig,
} from '@/services/jiraService';

/* ─── Constants ─────────────────────────────────────────────────── */
const STATUS_COLORS: Record<string, string> = {
  new: '#94a3b8',
  indeterminate: '#06b6d4',
  done: '#22c55e',
};

const PRIORITY_COLORS: Record<string, string> = {
  Highest: '#ef4444',
  High: '#f97316',
  Medium: '#eab308',
  Low: '#3b82f6',
  Lowest: '#94a3b8',
};

const TYPE_COLORS = [
  '#06748C', '#0A9DB8', '#FFD000', '#CCA800',
  '#1A1446', '#2D2470', '#22c55e', '#a855f7',
];

/* ─── Custom tooltip (matches ObservabilityHub chart style) ─────── */
const ChartTooltip = ({ active, payload, label, valueLabel = 'Issues' }: {
  active?: boolean; payload?: { value: number; color?: string; name?: string }[]; label?: string; valueLabel?: string;
}) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border border-slate-200 dark:border-slate-800 p-3 rounded-xl shadow-xl">
      {label && <p className="font-semibold text-slate-900 dark:text-slate-100 mb-1.5 text-sm">{label}</p>}
      {payload.map((p, i) => (
        <div key={i} className="flex items-center gap-2">
          {p.color && <span className="w-2 h-2 rounded-full shrink-0" style={{ background: p.color }} />}
          <span className="text-slate-500 dark:text-slate-400 text-xs">{p.name ?? valueLabel}:</span>
          <span className="font-bold text-slate-900 dark:text-slate-100 text-xs">{p.value}</span>
        </div>
      ))}
    </div>
  );
};

/* ─── KPI card (matches GlowingCard + PulsingDot pattern) ───────── */
const KpiCard: React.FC<{
  label: string;
  value: number | string;
  sub: string;
  icon: React.ElementType;
  glowColor: string;
  textColor: string;
  bgColor: string;
  dotColor: string;
}> = ({ label, value, sub, icon: Icon, glowColor, textColor, bgColor, dotColor }) => (
  <GlowingCard
    className={`bg-white dark:bg-gray-800 border ${bgColor}`}
    glowColor={glowColor as 'blue' | 'emerald' | 'orange' | 'cyan' | 'purple'}
  >
    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
      <CardTitle className={`text-sm font-medium ${textColor}`}>{label}</CardTitle>
      <div className={`p-2 rounded-lg ${bgColor.replace('border-', 'bg-').replace('/30', '/10')}`}>
        <Icon className={`h-4 w-4 ${textColor}`} />
      </div>
    </CardHeader>
    <CardContent>
      <div className={`text-2xl font-bold ${textColor}`}>{value}</div>
      <div className={`text-xs ${textColor.replace('700', '600/70').replace('300', '400/70')} flex items-center gap-1 mt-1`}>
        <PulsingDot color={dotColor as 'blue' | 'emerald' | 'orange' | 'cyan'} size="sm" />
        {sub}
      </div>
    </CardContent>
  </GlowingCard>
);

/* ─── Custom bar count label ────────────────────────────────────── */
const BarCountLabel: React.FC<{ x?: number; y?: number; width?: number; value?: number }> = (
  { x = 0, y = 0, width = 0, value = 0 }
) => (
  <text x={x + width + 6} y={y + 10} fill="#94a3b8" fontSize={11} fontFamily="Inter, sans-serif">
    {value}
  </text>
);

/* ─── Main component ────────────────────────────────────────────── */
const JiraAnalytics: React.FC = () => {
  const boardId = import.meta.env.VITE_JIRA_BOARD_ID as string | undefined;

  const [boardConfig, setBoardConfig] = useState<JiraBoardConfig | null>(null);
  const [issues, setIssues] = useState<JiraIssue[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    if (!boardId) {
      setError('VITE_JIRA_BOARD_ID is not set in .env');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [config, page] = await Promise.all([
        fetchBoardConfig(boardId),
        fetchBoardIssues(boardId, 0, 100),
      ]);
      setBoardConfig(config);
      let all = [...page.issues];
      let start = page.issues.length;
      while (start < page.total) {
        const next = await fetchBoardIssues(boardId, start, 100);
        all.push(...next.issues);
        start += next.issues.length;
        if (!next.issues.length) break;
      }
      setIssues(all);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, [boardId]);

  /* ── Derived data ─────────────────────────────────────────────── */

  // Status distribution
  const statusData = useMemo(() => {
    const counts: Record<string, number> = { new: 0, indeterminate: 0, done: 0 };
    issues.forEach(i => {
      const k = i.fields.status.statusCategory.key;
      counts[k] = (counts[k] ?? 0) + 1;
    });
    return [
      { name: 'To Do', value: counts.new, fill: STATUS_COLORS.new },
      { name: 'In Progress', value: counts.indeterminate, fill: STATUS_COLORS.indeterminate },
      { name: 'Done', value: counts.done, fill: STATUS_COLORS.done },
    ].filter(d => d.value > 0);
  }, [issues]);

  // Priority breakdown
  const priorityData = useMemo(() => {
    const counts: Record<string, number> = {};
    issues.forEach(i => {
      const p = i.fields.priority?.name ?? 'None';
      counts[p] = (counts[p] ?? 0) + 1;
    });
    const order = ['Highest', 'High', 'Medium', 'Low', 'Lowest', 'None'];
    return order
      .filter(k => counts[k])
      .map(k => ({ name: k, count: counts[k], fill: PRIORITY_COLORS[k] ?? '#94a3b8' }));
  }, [issues]);

  // Issue type distribution
  const typeData = useMemo(() => {
    const counts: Record<string, number> = {};
    issues.forEach(i => {
      const t = i.fields.issuetype.name;
      counts[t] = (counts[t] ?? 0) + 1;
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([name, value], idx) => ({ name, value, fill: TYPE_COLORS[idx % TYPE_COLORS.length] }));
  }, [issues]);

  // Assignee workload (top 10)
  const assigneeData = useMemo(() => {
    const counts: Record<string, number> = {};
    issues.forEach(i => {
      const name = i.fields.assignee?.displayName ?? 'Unassigned';
      counts[name] = (counts[name] ?? 0) + 1;
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([name, count]) => ({ name: name.length > 18 ? name.slice(0, 17) + '…' : name, count }));
  }, [issues]);

  // Monthly creation trend (last 12 months)
  const trendData = useMemo(() => {
    const now = new Date();
    const months: Record<string, number> = {};
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = d.toLocaleDateString('default', { month: 'short', year: '2-digit' });
      months[key] = 0;
    }
    issues.forEach(i => {
      const d = new Date(i.fields.created);
      const key = d.toLocaleDateString('default', { month: 'short', year: '2-digit' });
      if (key in months) months[key]++;
    });
    return Object.entries(months).map(([month, created]) => ({ month, created }));
  }, [issues]);

  // Resolution rate (done vs total)
  const doneCount = useMemo(() => issues.filter(i => i.fields.status.statusCategory.key === 'done').length, [issues]);
  const inProgressCount = useMemo(() => issues.filter(i => i.fields.status.statusCategory.key === 'indeterminate').length, [issues]);
  const todoCount = useMemo(() => issues.filter(i => i.fields.status.statusCategory.key === 'new').length, [issues]);
  const unassignedCount = useMemo(() => issues.filter(i => !i.fields.assignee).length, [issues]);
  const completionRate = issues.length ? Math.round((doneCount / issues.length) * 100) : 0;

  /* ── Render ──────────────────────────────────────────────────── */
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-32 gap-4">
        <Loader2 className="h-10 w-10 animate-spin text-cyan-500" />
        <p className="text-sm text-gray-400">Loading board analytics…</p>
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive" className="max-w-xl">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>Could not load analytics</AlertTitle>
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto">

      {/* ── Header ──────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-cyan-500/10 rounded-lg">
            <BarChart2 className="h-5 w-5 text-cyan-600 dark:text-cyan-400" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white leading-none">
              {boardConfig?.name ?? 'Board'} — Analytics
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              {issues.length} issues across all statuses
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={loadData} className="gap-2">
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </Button>
      </div>

      {/* ── KPI row ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard
          label="Total Issues"
          value={issues.length}
          sub={`${boardConfig?.type ?? 'board'} board`}
          icon={Layers}
          glowColor="cyan"
          textColor="text-cyan-700 dark:text-cyan-300"
          bgColor="border-cyan-200/30 dark:border-cyan-800/30"
          dotColor="cyan"
        />
        <KpiCard
          label="Completion Rate"
          value={`${completionRate}%`}
          sub={`${doneCount} done`}
          icon={CheckCircle2}
          glowColor="emerald"
          textColor="text-green-700 dark:text-green-300"
          bgColor="border-green-200/30 dark:border-green-800/30"
          dotColor="emerald"
        />
        <KpiCard
          label="In Progress"
          value={inProgressCount}
          sub={`${todoCount} to do`}
          icon={Clock}
          glowColor="orange"
          textColor="text-orange-700 dark:text-orange-300"
          bgColor="border-orange-200/30 dark:border-orange-800/30"
          dotColor="orange"
        />
        <KpiCard
          label="Unassigned"
          value={unassignedCount}
          sub={`${issues.length - unassignedCount} assigned`}
          icon={Users}
          glowColor="blue"
          textColor="text-blue-700 dark:text-blue-300"
          bgColor="border-blue-200/30 dark:border-blue-800/30"
          dotColor="blue"
        />
      </div>

      {/* ── Row 1: Status donut + Priority bar ──────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Status distribution */}
        <GlowingCard className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30" glowColor="purple">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-500/10 rounded-lg">
                <Circle className="h-5 w-5 text-purple-600 dark:text-purple-400" />
              </div>
              <div>
                <CardTitle className="text-gray-900 dark:text-white">Status Distribution</CardTitle>
                <CardDescription className="text-gray-600 dark:text-gray-400">Issues by workflow stage</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusData}
                    cx="50%"
                    cy="50%"
                    innerRadius={65}
                    outerRadius={100}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {statusData.map((entry, i) => (
                      <Cell key={i} fill={entry.fill} stroke="transparent" />
                    ))}
                  </Pie>
                  <Legend
                    iconType="circle"
                    iconSize={8}
                    formatter={(v) => <span style={{ color: '#94a3b8', fontSize: 12 }}>{v}</span>}
                  />
                  <Tooltip content={<ChartTooltip />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </GlowingCard>

        {/* Priority breakdown */}
        <GlowingCard className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30" glowColor="orange">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 bg-orange-500/10 rounded-lg">
                <Target className="h-5 w-5 text-orange-600 dark:text-orange-400" />
              </div>
              <div>
                <CardTitle className="text-gray-900 dark:text-white">Priority Breakdown</CardTitle>
                <CardDescription className="text-gray-600 dark:text-gray-400">Issue count per priority level</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={priorityData} layout="vertical" margin={{ left: 0, right: 44, top: 4, bottom: 4 }} barSize={20}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" horizontal={false} />
                  <XAxis type="number" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="name" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} width={58} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(148,163,184,0.07)' }} />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                    {priorityData.map((entry, i) => (
                      <Cell key={i} fill={entry.fill} />
                    ))}
                    <LabelList content={<BarCountLabel />} position="right" />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </GlowingCard>
      </div>

      {/* ── Row 2: Issue types + Assignee workload ───────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Issue type distribution */}
        <GlowingCard className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30" glowColor="cyan">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 bg-cyan-500/10 rounded-lg">
                <Layers className="h-5 w-5 text-cyan-600 dark:text-cyan-400" />
              </div>
              <div>
                <CardTitle className="text-gray-900 dark:text-white">Issue Types</CardTitle>
                <CardDescription className="text-gray-600 dark:text-gray-400">Distribution by issue type</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={typeData} margin={{ left: 0, right: 10, top: 4, bottom: 24 }} barSize={32}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" vertical={false} />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} interval={0} />
                  <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(148,163,184,0.07)' }} />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                    {typeData.map((entry, i) => (
                      <Cell key={i} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </GlowingCard>

        {/* Assignee workload */}
        <GlowingCard className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30" glowColor="blue">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-500/10 rounded-lg">
                <Users className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <CardTitle className="text-gray-900 dark:text-white">Assignee Workload</CardTitle>
                <CardDescription className="text-gray-600 dark:text-gray-400">Open issues per team member — top 10</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={assigneeData} layout="vertical" margin={{ left: 0, right: 44, top: 4, bottom: 4 }} barSize={18}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" horizontal={false} />
                  <XAxis type="number" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis type="category" dataKey="name" stroke="#94a3b8" fontSize={11} tickLine={false} axisLine={false} width={110} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(148,163,184,0.07)' }} />
                  <Bar dataKey="count" fill="#06748C" radius={[0, 4, 4, 0]}>
                    <LabelList content={<BarCountLabel />} position="right" />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </GlowingCard>
      </div>

      {/* ── Row 3: Monthly creation trend (area chart with gradient) ── */}
      <GlowingCard className="backdrop-blur-xl bg-white/80 dark:bg-slate-900/80 border border-white/20 dark:border-gray-700/30" glowColor="emerald">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-emerald-500/10 rounded-lg">
              <Activity className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <CardTitle className="text-gray-900 dark:text-white">Issue Creation Trend</CardTitle>
              <CardDescription className="text-gray-600 dark:text-gray-400">
                New issues created per month — last 12 months
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorCreated" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(148,163,184,0.1)" />
                <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip
                  content={<ChartTooltip valueLabel="Created" />}
                  cursor={{ stroke: '#94a3b8', strokeWidth: 1, strokeDasharray: '4 4' }}
                />
                <Area
                  type="monotone"
                  dataKey="created"
                  stroke="#06b6d4"
                  strokeWidth={3}
                  fillOpacity={1}
                  fill="url(#colorCreated)"
                  dot={{ fill: '#06b6d4', strokeWidth: 0, r: 4 }}
                  activeDot={{ r: 6, fill: '#FFD000', strokeWidth: 0 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </GlowingCard>

    </div>
  );
};

export default JiraAnalytics;