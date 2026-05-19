import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  FlaskConical,
  BarChart3,
  AlertCircle,
  RefreshCw,
  Bot,
  Hand,
  Layers,
  PieChart,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Loader2,
  TrendingUp,
  FileText,
  FolderOpen,
  Folder,
  ChevronRight,
  ChevronDown,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { qtestService } from '@/services/qtest';
import type { QTestTestCase, QTestFieldValue, QTestModule } from '@/types/qtest';

// ─── Helper: extract property value ────────────────────────────
const getProp = (tc: QTestTestCase, fieldName: string): string => {
  if (!tc.properties) return '';
  const prop = tc.properties.find(
    (p: QTestFieldValue) => p.field_name?.toLowerCase() === fieldName.toLowerCase(),
  );
  if (!prop) return '';
  if (prop.field_value_name) return String(prop.field_value_name);
  if (prop.field_value != null) return String(prop.field_value);
  return '';
};

const getType = (tc: QTestTestCase): string =>
  getProp(tc, 'Type') || tc.automation || 'Manual';

// ─── Color Helpers ─────────────────────────────────────────────
const colorForType = (type: string): string => {
  const t = type.toLowerCase();
  if (t.includes('auto')) return 'bg-blue-500';
  return 'bg-gray-400';
};

const badgeForStatus = (status: string): string => {
  const s = status.toLowerCase();
  if (s.includes('approved')) return 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300';
  if (s.includes('new') || s.includes('draft')) return 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300';
  if (s.includes('obsolete') || s.includes('deprecated')) return 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300';
  if (s.includes('review')) return 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300';
  return 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300';
};

const badgeForPriority = (priority: string): string => {
  const p = priority.toLowerCase();
  if (p.includes('high') || p.includes('critical')) return 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300';
  if (p.includes('medium')) return 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300';
  if (p.includes('low')) return 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300';
  return 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300';
};

// ─── Module Checkbox Tree Node ─────────────────────────────────
const ModuleCheckNode: React.FC<{
  module: QTestModule;
  projectId: number;
  selectedIds: Set<number>;
  onToggle: (id: number, name: string, checked: boolean) => void;
  depth?: number;
}> = ({ module, projectId, selectedIds, onToggle, depth = 0 }) => {
  const [expanded, setExpanded] = useState(depth < 1);
  const [children, setChildren] = useState<QTestModule[]>(module.children ?? []);
  const [childrenLoaded, setChildrenLoaded] = useState(
    (module.children && module.children.length > 0) || false,
  );
  const [loadingChildren, setLoadingChildren] = useState(false);

  const hasKnownChildren = children.length > 0;
  const mayHaveChildren = !childrenLoaded || hasKnownChildren;
  const isChecked = selectedIds.has(module.id);

  const handleExpand = async () => {
    if (expanded) {
      setExpanded(false);
      return;
    }
    if (!childrenLoaded) {
      setLoadingChildren(true);
      try {
        const fetched = await qtestService.getModuleChildren(projectId, module.id);
        setChildren(fetched);
        setChildrenLoaded(true);
      } catch {
        setChildrenLoaded(true);
      } finally {
        setLoadingChildren(false);
      }
    }
    setExpanded(true);
  };

  return (
    <div>
      <div
        className="flex items-center gap-1.5 px-2 py-1.5 text-sm rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
      >
        {/* Expand toggle */}
        <button onClick={handleExpand} className="shrink-0 w-4 h-4 flex items-center justify-center">
          {loadingChildren ? (
            <Loader2 className="h-3 w-3 animate-spin text-cyan-400" />
          ) : mayHaveChildren ? (
            expanded ? <ChevronDown className="h-3 w-3 text-gray-400" /> : <ChevronRight className="h-3 w-3 text-gray-400" />
          ) : (
            <span className="w-3" />
          )}
        </button>

        {/* Checkbox */}
        <Checkbox
          id={`mod-${module.id}`}
          checked={isChecked}
          onCheckedChange={(checked) => onToggle(module.id, module.name, !!checked)}
          className="shrink-0"
        />

        {/* Folder icon + label */}
        <label
          htmlFor={`mod-${module.id}`}
          className={`flex items-center gap-1.5 cursor-pointer truncate ${
            isChecked ? 'text-cyan-700 dark:text-cyan-300 font-medium' : 'text-gray-700 dark:text-gray-300'
          }`}
        >
          {expanded && hasKnownChildren ? (
            <FolderOpen className="h-3.5 w-3.5 shrink-0 text-cyan-500" />
          ) : (
            <Folder className="h-3.5 w-3.5 shrink-0 text-gray-400" />
          )}
          <span className="truncate">{module.name}</span>
        </label>
      </div>
      {expanded && hasKnownChildren && children.map((child) => (
        <ModuleCheckNode
          key={child.id}
          module={child}
          projectId={projectId}
          selectedIds={selectedIds}
          onToggle={onToggle}
          depth={depth + 1}
        />
      ))}
    </div>
  );
};

// ─── Analytics Page ────────────────────────────────────────────
const Analytics: React.FC = () => {
  const navigate = useNavigate();
  const projectId = qtestService.getProjectId();

  // Modules
  const [modules, setModules] = useState<QTestModule[]>([]);
  const [modulesLoading, setModulesLoading] = useState(true);
  const [selectedModuleIds, setSelectedModuleIds] = useState<Set<number>>(new Set());
  const [selectedModuleNames, setSelectedModuleNames] = useState<Map<number, string>>(new Map());

  // Test cases
  const [testCases, setTestCases] = useState<QTestTestCase[]>([]);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState({ loaded: 0, total: 0, currentModule: '' });
  const [error, setError] = useState<string | null>(null);

  // Load modules on mount
  useEffect(() => {
    if (!projectId) return;
    setModulesLoading(true);
    qtestService
      .getModules(projectId)
      .then(setModules)
      .catch(() => {})
      .finally(() => setModulesLoading(false));
  }, [projectId]);

  // Toggle a module checkbox
  const handleModuleToggle = useCallback((id: number, name: string, checked: boolean) => {
    setSelectedModuleIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
    setSelectedModuleNames((prev) => {
      const next = new Map(prev);
      if (checked) next.set(id, name);
      else next.delete(id);
      return next;
    });
  }, []);

  // Select / deselect all top-level modules
  const selectAll = useCallback(() => {
    const allIds = new Set<number>();
    const allNames = new Map<number, string>();
    const collect = (list: QTestModule[]) => {
      for (const m of list) {
        allIds.add(m.id);
        allNames.set(m.id, m.name);
        if (m.children?.length) collect(m.children);
      }
    };
    collect(modules);
    setSelectedModuleIds(allIds);
    setSelectedModuleNames(allNames);
  }, [modules]);

  const deselectAll = useCallback(() => {
    setSelectedModuleIds(new Set());
    setSelectedModuleNames(new Map());
  }, []);

  // Fetch test cases for selected modules
  const loadData = useCallback(async () => {
    if (!projectId) return;
    if (selectedModuleIds.size === 0) {
      setTestCases([]);
      return;
    }
    setLoading(true);
    setError(null);
    setProgress({ loaded: 0, total: 0, currentModule: '' });

    try {
      const allCases: QTestTestCase[] = [];
      const moduleArr = Array.from(selectedModuleIds);
      let processed = 0;

      for (const moduleId of moduleArr) {
        const moduleName = selectedModuleNames.get(moduleId) || `Module ${moduleId}`;
        setProgress({ loaded: processed, total: moduleArr.length, currentModule: moduleName });

        try {
          const cases = await qtestService.getAllTestCases(projectId, {
            parentId: moduleId,
            maxPages: 50,
          });
          allCases.push(...cases);
        } catch {
          // skip modules that error (e.g. empty)
        }
        processed++;
        setProgress({ loaded: processed, total: moduleArr.length, currentModule: '' });
      }

      // Deduplicate by test case id (in case of overlapping module selections)
      const unique = new Map<number, QTestTestCase>();
      for (const tc of allCases) unique.set(tc.id, tc);
      setTestCases(Array.from(unique.values()));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [projectId, selectedModuleIds, selectedModuleNames]);

  // ─── Computed analytics ────────────────────────────────────
  const analytics = useMemo(() => {
    const byType = new Map<string, number>();
    const byStatus = new Map<string, number>();
    const byPriority = new Map<string, number>();
    const byCategory = new Map<string, number>();
    const byCustomerIssues = new Map<string, number>();

    for (const tc of testCases) {
      const type = getType(tc);
      byType.set(type, (byType.get(type) || 0) + 1);

      const status = getProp(tc, 'Status') || 'Unknown';
      byStatus.set(status, (byStatus.get(status) || 0) + 1);

      const priority = getProp(tc, 'Priority') || 'Unknown';
      byPriority.set(priority, (byPriority.get(priority) || 0) + 1);

      const category = getProp(tc, 'Category') || 'Uncategorized';
      byCategory.set(category, (byCategory.get(category) || 0) + 1);

      const ci = getProp(tc, 'Customer Issues') || 'No';
      byCustomerIssues.set(ci, (byCustomerIssues.get(ci) || 0) + 1);
    }

    const total = testCases.length;
    const automated = Array.from(byType.entries())
      .filter(([k]) => k.toLowerCase().includes('auto'))
      .reduce((sum, [, v]) => sum + v, 0);
    const manual = total - automated;
    const automationPct = total > 0 ? Math.round((automated / total) * 100) : 0;

    // Sort breakdowns by count desc
    const sortMap = (m: Map<string, number>) =>
      Array.from(m.entries()).sort((a, b) => b[1] - a[1]);

    return {
      total,
      automated,
      manual,
      automationPct,
      byType: sortMap(byType),
      byStatus: sortMap(byStatus),
      byPriority: sortMap(byPriority),
      byCategory: sortMap(byCategory),
      byCustomerIssues: sortMap(byCustomerIssues),
    };
  }, [testCases]);

  // ─── No project ────────────────────────────────────────────
  if (!projectId) {
    return (
      <div className="max-w-xl mx-auto mt-20 text-center space-y-4">
        <BarChart3 className="h-12 w-12 mx-auto text-gray-300" />
        <h2 className="text-2xl font-light text-gray-900 dark:text-white">No Project Selected</h2>
        <p className="text-gray-500">Select a project from the Projects tab first.</p>
        <Button variant="outline" onClick={() => navigate('/qtesthub')}>Go to Projects</Button>
      </div>
    );
  }

  return (
    <div className="flex gap-6 min-h-[60vh]">
      {/* ─── Sidebar: Module Selection ──────────────────────── */}
      <div className="w-72 shrink-0 hidden lg:block">
        <Card className="bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50 sticky top-28">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Folder className="h-4 w-4 text-cyan-500" /> Select Modules
            </CardTitle>
            <div className="flex gap-2 mt-2">
              <Button variant="ghost" size="sm" className="text-xs h-7 px-2" onClick={selectAll}>
                Select All
              </Button>
              <Button variant="ghost" size="sm" className="text-xs h-7 px-2" onClick={deselectAll}>
                Clear
              </Button>
            </div>
          </CardHeader>
          <CardContent className="max-h-[55vh] overflow-y-auto pr-1">
            {modulesLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-7 bg-gray-100 dark:bg-gray-800 rounded animate-pulse" />
                ))}
              </div>
            ) : modules.length === 0 ? (
              <p className="text-xs text-gray-400 py-4 text-center">No modules found.</p>
            ) : (
              modules.map((m) => (
                <ModuleCheckNode
                  key={m.id}
                  module={m}
                  projectId={projectId!}
                  selectedIds={selectedModuleIds}
                  onToggle={handleModuleToggle}
                />
              ))
            )}
          </CardContent>
          <div className="border-t border-gray-200/50 dark:border-gray-700/50 p-3">
            <Button
              className="w-full"
              size="sm"
              onClick={loadData}
              disabled={loading || selectedModuleIds.size === 0}
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1" />
              ) : (
                <BarChart3 className="h-4 w-4 mr-1" />
              )}
              Analyze {selectedModuleIds.size} Module{selectedModuleIds.size !== 1 ? 's' : ''}
            </Button>
          </div>
        </Card>
      </div>

      {/* ─── Main Content ───────────────────────────────────── */}
      <div className="flex-1 space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-light text-gray-900 dark:text-white flex items-center gap-2">
              <BarChart3 className="h-6 w-6 text-cyan-500" />
              Test Case Analytics
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              {loading
                ? `Fetching module ${progress.loaded + 1} of ${progress.total}${progress.currentModule ? ` — ${progress.currentModule}` : ''}…`
                : testCases.length > 0
                  ? `${analytics.total} test cases analyzed from ${selectedModuleIds.size} module${selectedModuleIds.size !== 1 ? 's' : ''}`
                  : selectedModuleIds.size > 0
                    ? 'Click "Analyze" to load test case data'
                    : 'Select modules from the sidebar to begin'}
            </p>
          </div>
          {testCases.length > 0 && (
            <Button variant="outline" size="sm" onClick={loadData} disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <RefreshCw className="h-4 w-4 mr-1" />}
              Refresh
            </Button>
          )}
        </div>

        {/* Mobile module selector (shown on small screens) */}
        <div className="lg:hidden">
          <Card className="bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Select Modules</CardTitle>
            </CardHeader>
            <CardContent className="max-h-48 overflow-y-auto">
              {modules.map((m) => (
                <ModuleCheckNode
                  key={m.id}
                  module={m}
                  projectId={projectId!}
                  selectedIds={selectedModuleIds}
                  onToggle={handleModuleToggle}
                  depth={0}
                />
              ))}
            </CardContent>
            <div className="p-3 border-t border-gray-200/50 dark:border-gray-700/50">
              <Button size="sm" onClick={loadData} disabled={loading || selectedModuleIds.size === 0} className="w-full">
                {loading ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <BarChart3 className="h-4 w-4 mr-1" />}
                Analyze {selectedModuleIds.size} Module{selectedModuleIds.size !== 1 ? 's' : ''}
              </Button>
            </div>
          </Card>
        </div>

        {/* Progress bar while loading */}
        {loading && progress.total > 0 && (
          <Progress value={((progress.loaded) / progress.total) * 100} className="h-2" />
        )}

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {!loading && testCases.length > 0 && (
        <>
          {/* ─── Key Metrics ────────────────────────────────────── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Total */}
            <Card className="bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-gray-400 mb-1 uppercase tracking-wide">Total Test Cases</p>
                    <p className="text-3xl font-bold text-gray-900 dark:text-white">{analytics.total.toLocaleString()}</p>
                  </div>
                  <div className="h-12 w-12 rounded-xl bg-cyan-100 dark:bg-cyan-900/40 flex items-center justify-center">
                    <FileText className="h-6 w-6 text-cyan-600 dark:text-cyan-400" />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Automated */}
            <Card className="bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-gray-400 mb-1 uppercase tracking-wide">Automated</p>
                    <p className="text-3xl font-bold text-blue-600 dark:text-blue-400">{analytics.automated.toLocaleString()}</p>
                  </div>
                  <div className="h-12 w-12 rounded-xl bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center">
                    <Bot className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                  </div>
                </div>
                <p className="text-xs text-gray-400 mt-2">
                  {analytics.automationPct}% of total
                </p>
              </CardContent>
            </Card>

            {/* Manual */}
            <Card className="bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-gray-400 mb-1 uppercase tracking-wide">Manual</p>
                    <p className="text-3xl font-bold text-gray-700 dark:text-gray-300">{analytics.manual.toLocaleString()}</p>
                  </div>
                  <div className="h-12 w-12 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                    <Hand className="h-6 w-6 text-gray-500" />
                  </div>
                </div>
                <p className="text-xs text-gray-400 mt-2">
                  {analytics.total > 0 ? 100 - analytics.automationPct : 0}% of total
                </p>
              </CardContent>
            </Card>

            {/* Automation % */}
            <Card className="bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs text-gray-400 mb-1 uppercase tracking-wide">Automation Coverage</p>
                    <p className="text-3xl font-bold text-green-600 dark:text-green-400">{analytics.automationPct}%</p>
                  </div>
                  <div className="h-12 w-12 rounded-xl bg-green-100 dark:bg-green-900/40 flex items-center justify-center">
                    <TrendingUp className="h-6 w-6 text-green-600 dark:text-green-400" />
                  </div>
                </div>
                <Progress value={analytics.automationPct} className="h-2 mt-3" />
              </CardContent>
            </Card>
          </div>

          {/* ─── Automation Bar Visual ──────────────────────────── */}
          <Card className="bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <PieChart className="h-4 w-4 text-cyan-500" /> Automated vs Manual
              </CardTitle>
            </CardHeader>
            <CardContent>
              {/* Horizontal stacked bar */}
              <div className="flex rounded-xl overflow-hidden h-10 bg-gray-100 dark:bg-gray-800">
                {analytics.automated > 0 && (
                  <div
                    className="bg-blue-500 flex items-center justify-center text-white text-xs font-semibold transition-all duration-500"
                    style={{ width: `${analytics.automationPct}%` }}
                  >
                    {analytics.automationPct > 8 && `${analytics.automationPct}%`}
                  </div>
                )}
                {analytics.manual > 0 && (
                  <div
                    className="bg-gray-400 dark:bg-gray-600 flex items-center justify-center text-white text-xs font-semibold transition-all duration-500"
                    style={{ width: `${100 - analytics.automationPct}%` }}
                  >
                    {(100 - analytics.automationPct) > 8 && `${100 - analytics.automationPct}%`}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-6 mt-3 text-sm">
                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-blue-500 inline-block" />
                  Automated ({analytics.automated.toLocaleString()})
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-gray-400 inline-block" />
                  Manual ({analytics.manual.toLocaleString()})
                </span>
              </div>
            </CardContent>
          </Card>

          {/* ─── Breakdowns Grid ───────────────────────────────── */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">

            {/* By Type */}
            <Card className="bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Layers className="h-4 w-4 text-cyan-500" /> By Type
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {analytics.byType.map(([label, count]) => (
                  <div key={label} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`h-2.5 w-2.5 rounded-full ${colorForType(label)} inline-block`} />
                      <span className="text-sm text-gray-700 dark:text-gray-300">{label}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-gray-900 dark:text-white">{count.toLocaleString()}</span>
                      <span className="text-xs text-gray-400">({Math.round((count / analytics.total) * 100)}%)</span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* By Status */}
            <Card className="bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-green-500" /> By Status
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {analytics.byStatus.map(([label, count]) => (
                  <div key={label} className="flex items-center justify-between">
                    <Badge className={`text-[10px] ${badgeForStatus(label)}`}>{label}</Badge>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-gray-900 dark:text-white">{count.toLocaleString()}</span>
                      <span className="text-xs text-gray-400">({Math.round((count / analytics.total) * 100)}%)</span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* By Priority */}
            <Card className="bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 text-amber-500" /> By Priority
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {analytics.byPriority.map(([label, count]) => (
                  <div key={label} className="flex items-center justify-between">
                    <Badge className={`text-[10px] ${badgeForPriority(label)}`}>{label}</Badge>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-gray-900 dark:text-white">{count.toLocaleString()}</span>
                      <span className="text-xs text-gray-400">({Math.round((count / analytics.total) * 100)}%)</span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* By Category */}
            <Card className="bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50 md:col-span-2 xl:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <FlaskConical className="h-4 w-4 text-cyan-500" /> By Category
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow className="bg-gray-50/50 dark:bg-slate-800/30">
                      <TableHead>Category</TableHead>
                      <TableHead className="w-20 text-right">Count</TableHead>
                      <TableHead className="w-20 text-right">%</TableHead>
                      <TableHead className="w-40">Distribution</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {analytics.byCategory.map(([label, count]) => {
                      const pct = Math.round((count / analytics.total) * 100);
                      return (
                        <TableRow key={label}>
                          <TableCell className="font-medium text-gray-900 dark:text-white">{label}</TableCell>
                          <TableCell className="text-right">{count.toLocaleString()}</TableCell>
                          <TableCell className="text-right text-gray-500">{pct}%</TableCell>
                          <TableCell>
                            <div className="w-full bg-gray-100 dark:bg-gray-800 rounded-full h-2">
                              <div
                                className="bg-cyan-500 rounded-full h-2 transition-all duration-500"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            {/* Customer Issues */}
            <Card className="bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <XCircle className="h-4 w-4 text-red-500" /> Customer Issues
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {analytics.byCustomerIssues.map(([label, count]) => (
                  <div key={label} className="flex items-center justify-between">
                    <span className="text-sm text-gray-700 dark:text-gray-300">{label}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-gray-900 dark:text-white">{count.toLocaleString()}</span>
                      <span className="text-xs text-gray-400">({Math.round((count / analytics.total) * 100)}%)</span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

          </div>

          {/* ─── Type breakdown detail table ───────────────────── */}
          <Card className="bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-cyan-500" /> Type x Category Matrix
              </CardTitle>
            </CardHeader>
            <CardContent>
              {(() => {
                // Build a crossTab: category -> type -> count
                const categories = new Set<string>();
                const types = new Set<string>();
                const crossTab = new Map<string, Map<string, number>>();

                for (const tc of testCases) {
                  const cat = getProp(tc, 'Category') || 'Uncategorized';
                  const type = getType(tc);
                  categories.add(cat);
                  types.add(type);
                  if (!crossTab.has(cat)) crossTab.set(cat, new Map());
                  const row = crossTab.get(cat)!;
                  row.set(type, (row.get(type) || 0) + 1);
                }

                const catArr = Array.from(categories).sort();
                const typeArr = Array.from(types).sort();

                return (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-gray-50/50 dark:bg-slate-800/30">
                          <TableHead>Category</TableHead>
                          {typeArr.map((t) => (
                            <TableHead key={t} className="text-center">{t}</TableHead>
                          ))}
                          <TableHead className="text-right font-semibold">Total</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {catArr.map((cat) => {
                          const row = crossTab.get(cat)!;
                          const rowTotal = typeArr.reduce((s, t) => s + (row.get(t) || 0), 0);
                          return (
                            <TableRow key={cat}>
                              <TableCell className="font-medium text-gray-900 dark:text-white">{cat}</TableCell>
                              {typeArr.map((t) => (
                                <TableCell key={t} className="text-center">
                                  {row.get(t) || <span className="text-gray-300 dark:text-gray-600">0</span>}
                                </TableCell>
                              ))}
                              <TableCell className="text-right font-semibold">{rowTotal}</TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                );
              })()}
            </CardContent>
          </Card>
        </>
      )}

      {!loading && testCases.length === 0 && !error && (
        <div className="text-center py-20">
          <BarChart3 className="h-12 w-12 mx-auto text-gray-300 mb-4" />
          <h3 className="text-lg font-light text-gray-700 dark:text-gray-300">
            {selectedModuleIds.size === 0
              ? 'Select modules to analyze'
              : 'No test cases found in selected modules'}
          </h3>
          <p className="text-sm text-gray-400 mt-1">
            {selectedModuleIds.size === 0
              ? 'Use the checkboxes on the left to pick modules, then click "Analyze".'
              : 'Try selecting different modules or check that test cases exist.'}
          </p>
          {selectedModuleIds.size > 0 && (
            <Button variant="outline" size="sm" className="mt-4" onClick={() => navigate('/qtesthub/test-cases')}>
              <ArrowRight className="h-4 w-4 mr-1" /> Go to Test Cases
            </Button>
          )}
        </div>
      )}
      </div>
    </div>
  );
};

export default Analytics;
