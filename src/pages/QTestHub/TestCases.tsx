import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
  FolderOpen,
  Folder,
  ChevronRight,
  ChevronDown,
  AlertCircle,
  RefreshCw,
  Search,
  Hash,
  Calendar,
  ClipboardList,
  ChevronLeft,
  Loader2,
  Wand2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { qtestService } from '@/services/qtest';
import { createIssue, assignIssue, getRepoTree } from '@/services/cicd/githubService';
import type { QTestModule, QTestTestCase, QTestTestStep, QTestPaginatedResponse } from '@/types/qtest';

// ─── Module Tree Node (Lazy-loading children) ───────────────────
const ModuleNode: React.FC<{
  module: QTestModule;
  projectId: number;
  selectedId: number | null;
  onSelect: (id: number, name: string) => void;
  depth?: number;
}> = ({ module, projectId, selectedId, onSelect, depth = 0 }) => {
  const [expanded, setExpanded] = useState(false);
  const [children, setChildren] = useState<QTestModule[]>(module.children ?? []);
  const [childrenLoaded, setChildrenLoaded] = useState(
    (module.children && module.children.length > 0) || false,
  );
  const [loadingChildren, setLoadingChildren] = useState(false);

  const hasKnownChildren = children.length > 0;
  // Assume all modules might have children unless we've confirmed they don't
  const mayHaveChildren = !childrenLoaded || hasKnownChildren;
  const isSelected = selectedId === module.id;

  const handleToggle = async () => {
    // Select this module for test cases
    onSelect(module.id, module.name);

    // Toggle expansion
    if (expanded) {
      setExpanded(false);
      return;
    }

    // If children not yet loaded, fetch them
    if (!childrenLoaded) {
      setLoadingChildren(true);
      try {
        const fetched = await qtestService.getModuleChildren(projectId, module.id);
        setChildren(fetched);
        setChildrenLoaded(true);
      } catch {
        setChildrenLoaded(true); // Mark as loaded even on error (no children)
      } finally {
        setLoadingChildren(false);
      }
    }

    setExpanded(true);
  };

  return (
    <div>
      <button
        onClick={handleToggle}
        className={`w-full flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors ${isSelected
            ? 'bg-cyan-100 dark:bg-cyan-900/40 text-cyan-700 dark:text-cyan-300 font-medium'
            : 'hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300'
          }`}
        style={{ paddingLeft: `${depth * 16 + 12}px` }}
      >
        {loadingChildren ? (
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-cyan-400" />
        ) : mayHaveChildren ? (
          expanded ? <ChevronDown className="h-3.5 w-3.5 shrink-0" /> : <ChevronRight className="h-3.5 w-3.5 shrink-0" />
        ) : (
          <span className="w-3.5 shrink-0" />
        )}
        {expanded && hasKnownChildren ? (
          <FolderOpen className="h-4 w-4 shrink-0 text-cyan-500" />
        ) : (
          <Folder className="h-4 w-4 shrink-0 text-gray-400" />
        )}
        <span className="truncate">{module.name}</span>
        {module.test_case_count != null && module.test_case_count > 0 && (
          <Badge variant="secondary" className="ml-auto text-[10px] px-1.5 py-0">
            {module.test_case_count}
          </Badge>
        )}
      </button>
      {expanded && hasKnownChildren && children.map((child) => (
        <ModuleNode
          key={child.id}
          module={child}
          projectId={projectId}
          selectedId={selectedId}
          onSelect={onSelect}
          depth={depth + 1}
        />
      ))}
    </div>
  );
};

// ─── Main Component ──────────────────────────────────────────────
const TestCases: React.FC = () => {
  const navigate = useNavigate();
  const projectId = qtestService.getProjectId();

  // modules
  const [modules, setModules] = useState<QTestModule[]>([]);
  const [modulesLoading, setModulesLoading] = useState(true);

  // test cases
  const [selectedModuleId, setSelectedModuleId] = useState<number | null>(null);
  const [selectedModuleName, setSelectedModuleName] = useState('All Test Cases');
  const [testCases, setTestCases] = useState<QTestTestCase[]>([]);
  const [tcPage, setTcPage] = useState(1);
  const [tcTotal, setTcTotal] = useState(0);
  const [tcLoading, setTcLoading] = useState(false);

  // search
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');

  // debounce search
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
      setTcPage(1);
    }, 800);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  // detail dialog
  const [detailCase, setDetailCase] = useState<QTestTestCase | null>(null);
  const [detailSteps, setDetailSteps] = useState<QTestTestStep[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);

  // Automate Dialog
  const [showAutomateDialog, setShowAutomateDialog] = useState(false);
  const [automateForm, setAutomateForm] = useState({
    prompt: '',
  });
  const [automateLoading, setAutomateLoading] = useState(false);
  const [automateSuccessUrl, setAutomateSuccessUrl] = useState<string | null>(null);
  const [automateError, setAutomateError] = useState<string | null>(null);
  const [specfiles, setSpecfiles] = useState<string[]>([]);
  const [specfilesLoading, setSpecfilesLoading] = useState(false);
  const [showSpecfileSuggestions, setShowSpecfileSuggestions] = useState(false);

  const [error, setError] = useState<string | null>(null);

  // ─── helpers ────────────────────────────────────────────────
  /** Format an id into TC-XXXXX (uses pid if available, otherwise id) */
  const formatTcId = (tc: QTestTestCase): string => {
    if (tc.pid && String(tc.pid).startsWith('TC-')) return String(tc.pid);
    return `TC-${tc.id}`;
  };

  /** Extract a named property value from the test case properties array */
  const getProp = (tc: QTestTestCase, fieldName: string): string => {
    if (!tc.properties) return '';
    const prop = tc.properties.find(
      (p) => p.field_name?.toLowerCase() === fieldName.toLowerCase(),
    );
    if (!prop) return '';
    if (prop.field_value_name) return String(prop.field_value_name);
    if (prop.field_value != null) return String(prop.field_value);
    return '';
  };

  /** Get the Type property (Manual / Automated / etc.) */
  const getType = (tc: QTestTestCase): string => {
    return getProp(tc, 'Type') || tc.automation || 'Manual';
  };

  /** Status badge color */
  const statusColor = (status: string): string => {
    const s = status.toLowerCase();
    if (s.includes('approved')) return 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300';
    if (s.includes('new') || s.includes('draft')) return 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300';
    if (s.includes('obsolete') || s.includes('deprecated')) return 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300';
    if (s.includes('review')) return 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300';
    return 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300';
  };

  /** Priority badge color */
  const priorityColor = (priority: string): string => {
    const p = priority.toLowerCase();
    if (p.includes('high') || p.includes('critical')) return 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300';
    if (p.includes('medium')) return 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300';
    if (p.includes('low')) return 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300';
    return 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300';
  };

  /** Type badge color */
  const typeColor = (type: string): string => {
    const t = type.toLowerCase();
    if (t.includes('auto')) return 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300';
    return 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400';
  };

  // ─── fetch modules ──────────────────────────────────────────
  useEffect(() => {
    if (!projectId) return;
    setModulesLoading(true);
    qtestService
      .getModules(projectId)
      .then(setModules)
      .catch((e) => setError(String(e)))
      .finally(() => setModulesLoading(false));
  }, [projectId]);

  // ─── fetch test cases ──────────────────────────────────────
  const loadTestCases = useCallback(
    async (moduleId: number | null, page: number) => {
      if (!projectId) return;
      setTcLoading(true);
      setError(null);
      try {
        let res: QTestPaginatedResponse<QTestTestCase>;
        const query = debouncedSearchQuery.trim();
        if (query) {
          const safeQuery = query.replace(/'/g, "''");
          let queryStr = `'Name' ~ '${safeQuery}'`;

          // Also search by exact visible TC ID (e.g. TC-15098 or 15098)
          const tcMatch = query.match(/^(?:TC-)?(\d+)$/i);
          if (tcMatch) {
            const numId = tcMatch[1];
            queryStr = `(${queryStr} or 'id' = '${numId}' or 'id' = 'TC-${numId}')`;
          }

          res = await qtestService.search<QTestTestCase>(projectId, 'test-cases', queryStr, page, 25);
        } else {
          res = await qtestService.getTestCases(projectId, { parentId: moduleId ?? undefined, page, size: 25 });
        }
        setTestCases(res.items);
        setTcTotal(res.total);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        setTestCases([]);
      } finally {
        setTcLoading(false);
      }
    },
    [projectId, debouncedSearchQuery],
  );

  useEffect(() => {
    loadTestCases(selectedModuleId, tcPage);
  }, [selectedModuleId, tcPage, loadTestCases]);

  const handleModuleSelect = (id: number, name: string) => {
    setSelectedModuleId(id);
    setSelectedModuleName(name);
    setTcPage(1);
  };

  // ─── detail ────────────────────────────────────────────────
  const openDetail = async (tc: QTestTestCase) => {
    setDetailCase(tc);
    setDetailSteps([]);
    setDetailLoading(true);
    try {
      if (projectId) {
        const steps = await qtestService.getTestSteps(projectId, tc.id);
        setDetailSteps(steps);
      }
    } catch {
      // steps may not exist
    } finally {
      setDetailLoading(false);
    }
  };

  // ─── No project selected ──────────────────────────────────
  if (!projectId) {
    return (
      <div className="max-w-xl mx-auto mt-20 text-center space-y-4">
        <FlaskConical className="h-12 w-12 mx-auto text-gray-300" />
        <h2 className="text-2xl font-light text-gray-900 dark:text-white">No Project Selected</h2>
        <p className="text-gray-500">Select a project from the Projects tab first.</p>
        <Button variant="outline" onClick={() => navigate('/qtesthub')}>Go to Projects</Button>
      </div>
    );
  }

  const totalPages = Math.ceil(tcTotal / 25) || 1;

  return (
    <div className="flex gap-6 min-h-[60vh]">
      {/* Sidebar: Module Tree */}
      <div className="w-72 shrink-0 hidden lg:block">
        <Card className="bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50 sticky top-28">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Folder className="h-4 w-4 text-cyan-500" /> Modules
            </CardTitle>
          </CardHeader>
          <CardContent className="max-h-[65vh] overflow-y-auto pr-1">
            {modulesLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-8 bg-gray-100 dark:bg-gray-800 rounded animate-pulse" />
                ))}
              </div>
            ) : (
              <>
                <button
                  onClick={() => { setSelectedModuleId(null); setSelectedModuleName('All Test Cases'); setTcPage(1); }}
                  className={`w-full flex items-center gap-2 px-3 py-2 text-sm rounded-lg mb-1 ${!selectedModuleId ? 'bg-cyan-100 dark:bg-cyan-900/40 text-cyan-700 dark:text-cyan-300 font-medium' : 'hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300'
                    }`}
                >
                  <ClipboardList className="h-4 w-4" /> All
                </button>
                {modules.map((m) => (
                  <ModuleNode key={m.id} module={m} projectId={projectId} selectedId={selectedModuleId} onSelect={handleModuleSelect} />
                ))}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Main Content */}
      <div className="flex-1 space-y-4">
        {/* Header & Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-light text-gray-900 dark:text-white">{selectedModuleName}</h2>
            <p className="text-sm text-gray-500">{tcTotal} test case{tcTotal !== 1 ? 's' : ''}</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search test cases…"
                className="pl-9 w-64 bg-white dark:bg-slate-800"
              />
            </div>
            <Button variant="outline" size="icon" onClick={() => loadTestCases(selectedModuleId, tcPage)}>
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Table */}
        <Card className="bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50 overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50 dark:bg-slate-800/50">
                <TableHead className="w-28">ID</TableHead>
                <TableHead>Name</TableHead>
                <TableHead className="hidden md:table-cell w-24">Status</TableHead>
                <TableHead className="hidden md:table-cell w-24">Type</TableHead>
                <TableHead className="hidden lg:table-cell w-24">Priority</TableHead>
                <TableHead className="hidden xl:table-cell">Category</TableHead>
                <TableHead className="hidden xl:table-cell w-32">Last Modified</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tcLoading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={7}><div className="h-6 bg-gray-100 dark:bg-gray-800 rounded animate-pulse" /></TableCell>
                  </TableRow>
                ))
              ) : testCases.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-12 text-gray-400">
                    No test cases found.
                  </TableCell>
                </TableRow>
              ) : (
                testCases.map((tc) => {
                  const status = getProp(tc, 'Status');
                  const type = getType(tc);
                  const priority = getProp(tc, 'Priority');
                  const category = getProp(tc, 'Category');

                  return (
                    <TableRow
                      key={tc.id}
                      className="cursor-pointer hover:bg-cyan-50/50 dark:hover:bg-cyan-900/10 transition-colors"
                      onClick={() => openDetail(tc)}
                    >
                      <TableCell>
                        <Badge variant="outline" className="font-mono text-xs whitespace-nowrap">
                          {formatTcId(tc)}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-medium text-gray-900 dark:text-white max-w-xs truncate">{tc.name}</TableCell>
                      <TableCell className="hidden md:table-cell">
                        {status ? (
                          <Badge className={`text-[10px] ${statusColor(status)}`}>{status}</Badge>
                        ) : (
                          <span className="text-gray-400 text-xs">—</span>
                        )}
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <Badge className={`text-[10px] ${typeColor(type)}`}>{type}</Badge>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {priority ? (
                          <Badge className={`text-[10px] ${priorityColor(priority)}`}>{priority}</Badge>
                        ) : (
                          <span className="text-gray-400 text-xs">—</span>
                        )}
                      </TableCell>
                      <TableCell className="hidden xl:table-cell text-gray-600 dark:text-gray-400 text-xs">
                        {category || '—'}
                      </TableCell>
                      <TableCell className="hidden xl:table-cell text-gray-500 text-xs">
                        {tc.last_modified_date ? new Date(tc.last_modified_date).toLocaleDateString() : '—'}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </Card>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between">
            <Button variant="outline" size="sm" disabled={tcPage <= 1} onClick={() => setTcPage((p) => p - 1)}>
              <ChevronLeft className="h-4 w-4 mr-1" /> Previous
            </Button>
            <span className="text-sm text-gray-500">Page {tcPage} of {totalPages}</span>
            <Button variant="outline" size="sm" disabled={tcPage >= totalPages} onClick={() => setTcPage((p) => p + 1)}>
              Next <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        )}
      </div>

      {/* Detail Dialog */}
      <Dialog open={!!detailCase} onOpenChange={(open) => { if (!open) setDetailCase(null); }}>
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto overflow-x-hidden">
          <DialogHeader className="overflow-hidden">
            <DialogTitle className="flex justify-between items-center pr-6 gap-4 w-full min-w-0">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <FlaskConical className="h-5 w-5 text-cyan-500 shrink-0" />
                <span className="font-mono text-cyan-600 dark:text-cyan-400 text-sm mr-1 shrink-0">{detailCase ? formatTcId(detailCase) : ''}</span>
                <span className="truncate bg-transparent shrink" title={detailCase?.name}>{detailCase?.name}</span>
              </div>
              <Button
                size="sm"
                variant="default"
                className="bg-cyan-600 hover:bg-cyan-700 text-white gap-2 shrink-0"
                onClick={async () => {
                  setShowAutomateDialog(true);
                  if (specfiles.length === 0) {
                    setSpecfilesLoading(true);
                    try {
                      const files = await getRepoTree();
                      setSpecfiles(files);
                    } catch (e) {
                      console.error('Failed to load specfiles', e);
                    } finally {
                      setSpecfilesLoading(false);
                    }
                  }
                }}
              >
                <Wand2 className="h-4 w-4" />
                Automate
              </Button>
            </DialogTitle>
          </DialogHeader>

          {detailCase && (
            <div className="space-y-6 text-sm">
              {/* Test Case Properties — mirrors QTest layout */}
              <div className="rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden">
                <div className="bg-gray-50 dark:bg-slate-800/60 px-4 py-2">
                  <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Test Case Properties</p>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-x-6 gap-y-4 p-4">
                  {/* Status */}
                  <div>
                    <p className="text-gray-400 text-xs mb-1">Status</p>
                    {getProp(detailCase, 'Status') ? (
                      <Badge className={`text-xs ${statusColor(getProp(detailCase, 'Status'))}`}>
                        {getProp(detailCase, 'Status')}
                      </Badge>
                    ) : <span className="text-gray-500">—</span>}
                  </div>
                  {/* Type */}
                  <div>
                    <p className="text-gray-400 text-xs mb-1">Type</p>
                    <Badge className={`text-xs ${typeColor(getType(detailCase))}`}>{getType(detailCase)}</Badge>
                  </div>
                  {/* Version */}
                  <div>
                    <p className="text-gray-400 text-xs mb-1">Version</p>
                    <span>{detailCase.test_case_version_id || getProp(detailCase, 'Version') || '—'}</span>
                  </div>
                  {/* Assigned To */}
                  <div>
                    <p className="text-gray-400 text-xs mb-1">Assigned To</p>
                    <span>{getProp(detailCase, 'Assigned To') || 'N/A'}</span>
                  </div>
                  {/* Priority */}
                  <div>
                    <p className="text-gray-400 text-xs mb-1">Priority</p>
                    {getProp(detailCase, 'Priority') ? (
                      <Badge className={`text-xs ${priorityColor(getProp(detailCase, 'Priority'))}`}>
                        {getProp(detailCase, 'Priority')}
                      </Badge>
                    ) : <span className="text-gray-500">—</span>}
                  </div>
                  {/* Category */}
                  <div>
                    <p className="text-gray-400 text-xs mb-1">Category</p>
                    <span>{getProp(detailCase, 'Category') || '—'}</span>
                  </div>
                  {/* Customer Issues */}
                  <div>
                    <p className="text-gray-400 text-xs mb-1">Customer Issues</p>
                    <span>{getProp(detailCase, 'Customer Issues') || 'No'}</span>
                  </div>
                  {/* Created */}
                  <div>
                    <p className="text-gray-400 text-xs mb-1 flex items-center gap-1"><Calendar className="h-3 w-3" /> Created</p>
                    <span>{detailCase.created_date ? new Date(detailCase.created_date).toLocaleString() : '—'}</span>
                  </div>
                  {/* Last Modified */}
                  <div>
                    <p className="text-gray-400 text-xs mb-1 flex items-center gap-1"><Calendar className="h-3 w-3" /> Modified</p>
                    <span>{detailCase.last_modified_date ? new Date(detailCase.last_modified_date).toLocaleString() : '—'}</span>
                  </div>
                </div>

                {/* Show any additional custom properties not already displayed */}
                {(() => {
                  const knownFields = ['status', 'type', 'version', 'assigned to', 'priority', 'category', 'customer issues', 'description', 'precondition'];
                  const extras = (detailCase.properties || []).filter(
                    (p) => p.field_name && !knownFields.includes(p.field_name.toLowerCase()),
                  );
                  if (extras.length === 0) return null;
                  return (
                    <div className="border-t border-gray-200 dark:border-gray-700 px-4 py-3">
                      <p className="text-xs font-semibold text-gray-400 mb-2 uppercase tracking-wide">Additional Properties</p>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-x-6 gap-y-3">
                        {extras.map((p) => (
                          <div key={p.field_id || p.field_name}>
                            <p className="text-gray-400 text-xs mb-0.5">{p.field_name}</p>
                            <span className="text-gray-700 dark:text-gray-300">{p.field_value_name || String(p.field_value ?? '—')}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {detailCase.description && (
                <div>
                  <p className="text-gray-400 text-xs mb-1">Description</p>
                  <div className="prose prose-sm dark:prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: detailCase.description }} />
                </div>
              )}

              {detailCase.precondition && (
                <div>
                  <p className="text-gray-400 text-xs mb-1">Precondition</p>
                  <div className="prose prose-sm dark:prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: detailCase.precondition }} />
                </div>
              )}

              {/* Test Steps */}
              <div>
                <p className="font-medium text-gray-900 dark:text-white mb-2">Test Steps</p>
                {detailLoading ? (
                  <div className="space-y-2">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="h-10 bg-gray-100 dark:bg-gray-800 rounded animate-pulse" />
                    ))}
                  </div>
                ) : detailSteps.length === 0 ? (
                  <p className="text-gray-400 text-sm">No test steps recorded.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-12">#</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead>Expected Result</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {detailSteps.map((step, idx) => (
                        <TableRow key={step.id ?? idx}>
                          <TableCell className="text-gray-400">{step.order ?? idx + 1}</TableCell>
                          <TableCell>
                            <div className="prose prose-sm dark:prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: step.description }} />
                          </TableCell>
                          <TableCell>
                            <div className="prose prose-sm dark:prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: step.expected }} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Automate Dialog */}
      <Dialog open={showAutomateDialog} onOpenChange={(open) => {
        if (!open) {
          setShowAutomateDialog(false);
          setAutomateSuccessUrl(null);
          setAutomateError(null);
        }
      }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wand2 className="h-5 w-5 text-cyan-500" /> Automate Test Case
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {automateSuccessUrl ? (
              <Alert className="bg-green-50 text-green-800 border-green-200">
                <AlertTitle>Success</AlertTitle>
                <AlertDescription className="space-y-2 mt-2">
                  <p>The automation agent has been invoked.</p>
                  <a href={automateSuccessUrl} target="_blank" rel="noreferrer" className="text-cyan-600 hover:underline font-medium block">
                    View GitHub Issue →
                  </a>
                </AlertDescription>
              </Alert>
            ) : (
              <>
                <p className="text-sm text-gray-500">
                  Provide the environment details to invoke the AI automation agent for <strong>{detailCase ? formatTcId(detailCase) : ''}</strong>.
                </p>
                {automateError && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>Error</AlertTitle>
                    <AlertDescription>{automateError}</AlertDescription>
                  </Alert>
                )}
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Prompt Instructions</label>
                    <Textarea
                      placeholder="Paste your prompt, URL, credentials, and environment details here..."
                      value={automateForm.prompt}
                      onChange={e => setAutomateForm({ ...automateForm, prompt: e.target.value })}
                      className="min-h-[120px]"
                    />
                  </div>
                </div>
                <div className="flex justify-end pt-4">
                  <Button
                    disabled={automateLoading || !automateForm.prompt}
                    onClick={async () => {
                      if (!detailCase) return;
                      setAutomateLoading(true);
                      setAutomateError(null);
                      try {
                        const tcId = formatTcId(detailCase);
                        const body = `@Playwright-agent I need to automate testing for ${tcId}.

**Test Details:**
- qTest Project ID: ${projectId}
- Test Case ID: ${tcId}

**Prompt Information:**
${automateForm.prompt}`;

                        const res = await createIssue(`[Automation Action] Trigger AI Agent for ${tcId}`, body, ['copilot']);
                        await assignIssue(res.number, ['copilot', 'Playwright-agent']);
                        setAutomateSuccessUrl(res.html_url);
                      } catch (err) {
                        setAutomateError(err instanceof Error ? err.message : String(err));
                      } finally {
                        setAutomateLoading(false);
                      }
                    }}
                    className="bg-cyan-600 hover:bg-cyan-700 text-white"
                  >
                    {automateLoading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Wand2 className="h-4 w-4 mr-2" />}
                    Start Automation
                  </Button>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default TestCases;
