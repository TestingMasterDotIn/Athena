import React, { useState, useCallback } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sparkles,
  Loader2,
  AlertCircle,
  CheckCircle2,
  XCircle,
  ExternalLink,
} from 'lucide-react';
import { useCopilotStatus } from '@/hooks/useCopilotStatus';
import {
  generateBDDTestCases,
  generateRegularTestCases,
  type GherkinFeature,
  type GherkinScenario,
  type RegularTestSuite,
  type RegularTestCase,
  type ScenarioType,
} from '@/services/ai/jiraAIService';
import { createJiraTestCaseIssue } from '@/services/jiraService';
import type { JiraIssue } from '@/services/jiraService';

/* ─── ADF → plain text (local copy) ───────────────────────────── */
function extractAdfText(node: unknown, depth = 0): string {
  if (!node || typeof node !== 'object') return '';
  const n = node as Record<string, unknown>;
  const type = n.type as string | undefined;
  if (type === 'text') return (n.text as string) ?? '';
  const children = (n.content as unknown[]) ?? [];
  if (type === 'bulletList' || type === 'orderedList') {
    return children.map((child, i) => {
      const inner = extractAdfText(child, depth + 1);
      const prefix = type === 'orderedList' ? `${i + 1}. ` : '• ';
      return inner ? `${'  '.repeat(depth)}${prefix}${inner}` : '';
    }).filter(Boolean).join('\n') + '\n';
  }
  if (type === 'listItem') return children.map(c => extractAdfText(c, depth)).join('').trim();
  const inner = children.map(c => extractAdfText(c, depth)).join('');
  if (type === 'paragraph') return inner ? `${inner}\n` : '';
  if (type === 'hardBreak') return '\n';
  if (type === 'rule') return '---\n';
  if (type === 'blockquote') return inner.split('\n').map(l => `> ${l}`).join('\n') + '\n';
  if (type === 'codeBlock') return `\`\`\`\n${inner}\`\`\`\n`;
  return inner;
}

/* ─── Build Gherkin block for a single BDD scenario ───────────── */
function buildScenarioGherkin(scenario: GherkinScenario, feature: GherkinFeature): string {
  const lines: string[] = [];
  if (scenario.tags.length) lines.push(scenario.tags.map(t => `@${t}`).join(' '));
  lines.push(`${scenario.isOutline ? 'Scenario Outline' : 'Scenario'}: ${scenario.title}`);
  scenario.steps.forEach(s => lines.push(`  ${s.keyword} ${s.text}`));
  if (scenario.examples) {
    lines.push('  Examples:');
    lines.push(`    | ${scenario.examples.headers.join(' | ')} |`);
    scenario.examples.rows.forEach(r => lines.push(`    | ${r.join(' | ')} |`));
  }
  const featureHeader = [
    `Feature: ${feature.title}`,
    ...(feature.background.length
      ? ['  Background:', ...feature.background.map(s => `    ${s}`)]
      : []),
    '',
  ].join('\n');
  return `${featureHeader}${lines.join('\n')}`;
}

/* ─── Build plain-text block for a regular TC ─────────────────── */
function buildRegularTcBlock(tc: RegularTestCase): string {
  const lines: string[] = [];
  lines.push(`Test Case: ${tc.title}`);
  lines.push(`Type: ${tc.type}  |  Priority: ${tc.priority}`);
  if (tc.preconditions.length) {
    lines.push('');
    lines.push('Preconditions:');
    tc.preconditions.forEach(p => lines.push(`  - ${p}`));
  }
  lines.push('');
  lines.push('Steps:');
  tc.steps.forEach(s => lines.push(`  ${s.step}. ${s.action}\n     Expected: ${s.expected}`));
  return lines.join('\n');
}

/* ─── Keyword color map ────────────────────────────────────────── */
const KEYWORD_COLORS: Record<string, string> = {
  Given: 'text-violet-600 dark:text-violet-400 font-semibold',
  When:  'text-amber-600 dark:text-amber-400 font-semibold',
  Then:  'text-emerald-600 dark:text-emerald-400 font-semibold',
  And:   'text-blue-500 dark:text-blue-400 font-medium',
  But:   'text-rose-500 dark:text-rose-400 font-medium',
};

/* ─── Type badge colors ────────────────────────────────────────── */
const TYPE_BADGE: Record<ScenarioType, string> = {
  'happy-path': 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  'negative':   'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
  'edge-case':  'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
};

const PRIORITY_BADGE: Record<string, string> = {
  High:   'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300',
  Medium: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300',
  Low:    'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
};

/* ─── BDD scenario card ────────────────────────────────────────── */
const BDDCard: React.FC<{
  scenario: GherkinScenario;
  checked: boolean;
  onToggle: () => void;
  result?: { key?: string; error?: string };
}> = ({ scenario, checked, onToggle, result }) => {
  const borderAccent = {
    'happy-path': 'border-l-emerald-400',
    'negative':   'border-l-red-400',
    'edge-case':  'border-l-amber-400',
  }[scenario.type] ?? 'border-l-gray-300';

  return (
    <div className={`rounded-xl border border-l-4 transition-all duration-200 ${borderAccent} ${
      checked
        ? 'border-purple-200/60 bg-purple-50/40 dark:bg-purple-950/20 dark:border-purple-700/30'
        : 'border-gray-200/50 bg-white dark:bg-slate-900 dark:border-gray-700/40'
    }`}>
      <div className="flex items-start gap-3 px-4 pt-3 pb-2">
        <Checkbox
          checked={checked}
          onCheckedChange={onToggle}
          className="mt-1 shrink-0"
          disabled={!!result?.key}
        />
        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="flex items-start gap-2 flex-wrap mb-1">
            <span className="text-[10px] font-mono font-bold text-purple-400 dark:text-purple-500 pt-px">
              {scenario.id.toUpperCase()}
            </span>
            {scenario.isOutline && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-100 text-blue-600 dark:bg-blue-900/40 dark:text-blue-400 font-medium">
                Outline
              </span>
            )}
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${TYPE_BADGE[scenario.type]}`}>
              {scenario.type}
            </span>
          </div>
          {/* Title */}
          <h4 className="text-sm font-semibold text-gray-900 dark:text-white leading-snug mb-2">
            {scenario.title}
          </h4>
          {/* Tags */}
          {scenario.tags.length > 0 && (
            <div className="flex flex-wrap gap-x-2 gap-y-0.5 mb-3">
              {scenario.tags.map(t => (
                <span key={t} className="text-[10px] font-mono text-purple-500 dark:text-purple-400">@{t}</span>
              ))}
            </div>
          )}
          {/* Steps — always visible, code-block style */}
          <div className="rounded-lg bg-gray-50 dark:bg-slate-800/60 border border-gray-100 dark:border-gray-700/40 p-2.5 space-y-1">
            {scenario.steps.map((step, i) => (
              <div key={i} className="flex items-baseline gap-2 text-xs">
                <span className={`shrink-0 w-10 text-right font-mono text-[11px] ${KEYWORD_COLORS[step.keyword] ?? 'text-gray-400'}`}>
                  {step.keyword}
                </span>
                <span className="text-gray-700 dark:text-gray-300 leading-relaxed">{step.text}</span>
              </div>
            ))}
            {/* Examples table */}
            {scenario.examples && (
              <div className="mt-2 pt-2 border-t border-gray-200 dark:border-gray-700/40">
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Examples</p>
                <div className="text-[10px] font-mono">
                  <div className="flex gap-3 text-gray-500 dark:text-gray-400 font-semibold">
                    {scenario.examples.headers.map(h => <span key={h} className="min-w-[80px]">{h}</span>)}
                  </div>
                  {scenario.examples.rows.map((row, ri) => (
                    <div key={ri} className="flex gap-3 text-gray-600 dark:text-gray-300">
                      {row.map((cell, ci) => <span key={ci} className="min-w-[80px]">{cell}</span>)}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      {/* Inline result */}
      {result?.key && (
        <div className="px-4 pb-2.5 flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Created{' '}
          <a href={result.key} target="_blank" rel="noreferrer"
            className="font-mono font-semibold hover:underline flex items-center gap-0.5">
            {result.key} <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      )}
      {result?.error && (
        <div className="px-4 pb-2.5 flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400">
          <XCircle className="h-3.5 w-3.5" />
          {result.error}
        </div>
      )}
    </div>
  );
};

/* ─── Regular TC card ──────────────────────────────────────────── */
const RegularCard: React.FC<{
  tc: RegularTestCase;
  checked: boolean;
  onToggle: () => void;
  result?: { key?: string; error?: string };
}> = ({ tc, checked, onToggle, result }) => {
  return (
    <div className={`rounded-xl border border-l-4 transition-all duration-200 border-l-blue-400 ${
      checked
        ? 'border-purple-200/60 bg-purple-50/40 dark:bg-purple-950/20 dark:border-purple-700/30'
        : 'border-gray-200/50 bg-white dark:bg-slate-900 dark:border-gray-700/40'
    }`}>
      <div className="flex items-start gap-3 px-4 pt-3 pb-2">
        <Checkbox
          checked={checked}
          onCheckedChange={onToggle}
          className="mt-1 shrink-0"
          disabled={!!result?.key}
        />
        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="text-[10px] font-mono font-bold text-blue-400 dark:text-blue-500">{tc.id}</span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${PRIORITY_BADGE[tc.priority] ?? ''}`}>
              {tc.priority}
            </span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${TYPE_BADGE[tc.type]}`}>
              {tc.type}
            </span>
          </div>
          {/* Title */}
          <h4 className="text-sm font-semibold text-gray-900 dark:text-white leading-snug mb-2">
            {tc.title}
          </h4>
          {/* Preconditions */}
          {tc.preconditions.length > 0 && (
            <div className="flex flex-wrap gap-x-3 gap-y-0.5 mb-2">
              {tc.preconditions.map((p, i) => (
                <span key={i} className="text-[10px] text-gray-400 dark:text-gray-500">
                  <span className="text-gray-300 dark:text-gray-600 mr-1">Pre:</span>{p}
                </span>
              ))}
            </div>
          )}
          {/* Steps — always visible */}
          <div className="rounded-lg bg-gray-50 dark:bg-slate-800/60 border border-gray-100 dark:border-gray-700/40 divide-y divide-gray-100 dark:divide-gray-700/30 overflow-hidden">
            {tc.steps.map(s => (
              <div key={s.step} className="flex gap-0 text-xs">
                <span className="shrink-0 w-7 text-center py-2 text-gray-300 dark:text-gray-600 font-mono text-[10px] bg-gray-100/60 dark:bg-slate-800">
                  {s.step}
                </span>
                <div className="flex-1 min-w-0 py-2 px-2.5">
                  <p className="text-gray-700 dark:text-gray-300 leading-snug">{s.action}</p>
                  <p className="text-emerald-600 dark:text-emerald-400 mt-0.5 text-[11px]">→ {s.expected}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      {result?.key && (
        <div className="px-4 pb-2.5 flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Created{' '}
          <a href={result.key} target="_blank" rel="noreferrer"
            className="font-mono font-semibold hover:underline flex items-center gap-0.5">
            {result.key} <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      )}
      {result?.error && (
        <div className="px-4 pb-2.5 flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400">
          <XCircle className="h-3.5 w-3.5" />
          {result.error}
        </div>
      )}
    </div>
  );
};

/* ─── Props ────────────────────────────────────────────────────── */
interface TCGeneratorDialogProps {
  issue: JiraIssue | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/* ─── Main dialog ──────────────────────────────────────────────── */
const TCGeneratorDialog: React.FC<TCGeneratorDialogProps> = ({ issue, open, onOpenChange }) => {
  const { configured: copilotReady, loading: copilotLoading } = useCopilotStatus();

  const [style, setStyle] = useState<'bdd' | 'regular'>('bdd');
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [bddSuite, setBddSuite] = useState<GherkinFeature | null>(null);
  const [regularSuite, setRegularSuite] = useState<RegularTestSuite | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [issueType, setIssueType] = useState('Sub-task');
  const [addingToJira, setAddingToJira] = useState(false);
  const [jiraResults, setJiraResults] = useState<Record<string, { key?: string; error?: string }>>({});

  /* Switch style — keep both suites cached so switching back doesn't lose results */
  const handleStyleChange = (s: 'bdd' | 'regular') => {
    setStyle(s);
    setGenError(null);
    // Restore selection for the suite being switched to
    if (s === 'bdd' && bddSuite) {
      setSelectedIds(new Set(bddSuite.scenarios.filter(sc => !jiraResults[sc.id]?.key).map(sc => sc.id)));
    } else if (s === 'regular' && regularSuite) {
      setSelectedIds(new Set(regularSuite.testCases.filter(tc => !jiraResults[tc.id]?.key).map(tc => tc.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  /* Reset everything on dialog close */
  const handleOpenChange = (o: boolean) => {
    if (!o) {
      setBddSuite(null);
      setRegularSuite(null);
      setSelectedIds(new Set());
      setGenError(null);
      setJiraResults({});
      setGenerating(false);
      setAddingToJira(false);
    }
    onOpenChange(o);
  };

  const generateTCs = useCallback(async () => {
    if (!issue) return;
    setGenerating(true);
    setGenError(null);
    setSelectedIds(new Set());
    // Only clear the suite for the current style
    if (style === 'bdd') setBddSuite(null); else setRegularSuite(null);

    const description = issue.fields.description
      ? extractAdfText(issue.fields.description).trim()
      : '';
    const params = {
      jiraKey: issue.key,
      summary: issue.fields.summary,
      description,
      priority: issue.fields.priority?.name,
      labels: issue.fields.labels,
      issueType: issue.fields.issuetype.name,
    };

    try {
      if (style === 'bdd') {
        const suite = await generateBDDTestCases(params);
        setBddSuite(suite);
        setSelectedIds(new Set(suite.scenarios.map(s => s.id)));
      } else {
        const suite = await generateRegularTestCases(params);
        setRegularSuite(suite);
        setSelectedIds(new Set(suite.testCases.map(tc => tc.id)));
      }
    } catch (err) {
      setGenError(err instanceof Error ? err.message : String(err));
    } finally {
      setGenerating(false);
    }
  }, [issue, style]);

  const toggleId = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allItems = style === 'bdd'
    ? (bddSuite?.scenarios ?? [])
    : (regularSuite?.testCases ?? []);

  const selectAll = () => setSelectedIds(new Set(allItems.map(i => i.id)));
  const selectNone = () => setSelectedIds(new Set());
  const allSelected = allItems.length > 0 && selectedIds.size === allItems.length;

  const handleAddToJira = async () => {
    if (!issue) return;
    setAddingToJira(true);
    const jiraBaseUrl = (import.meta.env.VITE_JIRA_URL as string) || 'https://jira.atlassian.net';
    const newResults: Record<string, { key?: string; error?: string }> = { ...jiraResults };

    for (const id of selectedIds) {
      if (jiraResults[id]?.key) continue; // already pushed
      try {
        let summary = '';
        let contentBlock = '';
        let labels: string[] = [];

        if (style === 'bdd' && bddSuite) {
          const scenario = bddSuite.scenarios.find(s => s.id === id);
          if (!scenario) continue;
          summary = `[BDD] ${scenario.title}`;
          contentBlock = buildScenarioGherkin(scenario, bddSuite);
          labels = ['bdd-test-case', 'auto-generated', ...scenario.tags.slice(0, 3)];
        } else if (style === 'regular' && regularSuite) {
          const tc = regularSuite.testCases.find(t => t.id === id);
          if (!tc) continue;
          summary = `[TC] ${tc.title}`;
          contentBlock = buildRegularTcBlock(tc);
          labels = ['test-case', 'auto-generated', tc.type];
        }

        const created = await createJiraTestCaseIssue({
          parentKey: issue.key,
          summary,
          contentBlock,
          issueType,
          labels,
        });
        newResults[id] = { key: `${jiraBaseUrl}/browse/${created.key}` };
      } catch (err) {
        newResults[id] = { error: err instanceof Error ? err.message : String(err) };
      }
    }

    setJiraResults(newResults);
    // Deselect successfully pushed items
    setSelectedIds(prev => {
      const next = new Set(prev);
      Object.entries(newResults).forEach(([id, r]) => { if (r.key) next.delete(id); });
      return next;
    });
    setAddingToJira(false);
  };

  const hasResults = allItems.length > 0;
  const pendingSelected = [...selectedIds].filter(id => !jiraResults[id]?.key).length;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col gap-0 p-0">
        <DialogHeader className="px-6 pt-5 pb-4 shrink-0">
          <DialogTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-purple-500" />
            Generate Test Cases
            {issue && (
              <span className="text-sm font-mono text-gray-400 dark:text-gray-500">— {issue.key}</span>
            )}
          </DialogTitle>
          {issue && (
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 truncate">
              {issue.fields.summary}
            </p>
          )}
        </DialogHeader>

        <Separator />

        <div className="px-6 py-4 flex-1 min-h-0 flex flex-col gap-3 overflow-hidden">
          {/* Style toggle */}
          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-gray-500 dark:text-gray-400 shrink-0">Style:</span>
            <div className="flex rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden">
              <button
                onClick={() => handleStyleChange('bdd')}
                className={`px-4 py-1.5 text-xs font-medium transition-colors ${
                  style === 'bdd'
                    ? 'bg-purple-600 text-white'
                    : 'bg-white dark:bg-slate-900 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-800'
                }`}
              >
                BDD / Gherkin
              </button>
              <button
                onClick={() => handleStyleChange('regular')}
                className={`px-4 py-1.5 text-xs font-medium transition-colors border-l border-gray-200 dark:border-gray-700 ${
                  style === 'regular'
                    ? 'bg-purple-600 text-white'
                    : 'bg-white dark:bg-slate-900 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-slate-800'
                }`}
              >
                Regular Steps
              </button>
            </div>

            <div className="ml-auto flex items-center gap-2">
              {copilotLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-gray-400" />
              ) : copilotReady ? (
                <span className="flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Copilot ready
                </span>
              ) : (
                <span className="flex items-center gap-1 text-[10px] text-amber-600 dark:text-amber-400">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                  Copilot unavailable
                </span>
              )}
              <Button
                size="sm"
                disabled={generating || copilotLoading || !copilotReady}
                onClick={generateTCs}
                className="bg-purple-600 hover:bg-purple-700 text-white gap-1.5 h-8 text-xs px-3"
              >
                {generating
                  ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Generating…</>
                  : <><Sparkles className="h-3.5 w-3.5" /> Generate</>
                }
              </Button>
            </div>
          </div>

          {/* Results area */}
          {genError && (
            <Alert variant="destructive" className="py-2">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription className="text-xs">{genError}</AlertDescription>
            </Alert>
          )}

          {generating && (
            <div className="flex flex-col items-center justify-center py-12 gap-3 text-gray-400">
              <Loader2 className="h-8 w-8 animate-spin text-purple-500" />
              <p className="text-sm">AI is crafting test cases…</p>
            </div>
          )}

          {!generating && !genError && !hasResults && (
            <div className="flex flex-col items-center justify-center py-12 gap-2 text-gray-400">
              <Sparkles className="h-8 w-8 opacity-20" />
              <p className="text-sm">Choose a style and click Generate</p>
            </div>
          )}

          {hasResults && !generating && (
            <div className="overflow-y-auto flex-1" style={{ maxHeight: '50vh' }}>
              <div className="space-y-2 pb-2 pr-1">
                {style === 'bdd' && bddSuite?.scenarios.map(scenario => (
                  <BDDCard
                    key={scenario.id}
                    scenario={scenario}
                    checked={selectedIds.has(scenario.id)}
                    onToggle={() => toggleId(scenario.id)}
                    result={jiraResults[scenario.id]}
                  />
                ))}
                {style === 'regular' && regularSuite?.testCases.map(tc => (
                  <RegularCard
                    key={tc.id}
                    tc={tc}
                    checked={selectedIds.has(tc.id)}
                    onToggle={() => toggleId(tc.id)}
                    result={jiraResults[tc.id]}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sticky footer — only shown when there are results */}
        {hasResults && !generating && (
          <>
            <Separator />
            <div className="px-6 py-3 flex items-center gap-3 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm shrink-0">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="select-all"
                  checked={allSelected}
                  onCheckedChange={checked => checked ? selectAll() : selectNone()}
                />
                <label htmlFor="select-all" className="text-xs text-gray-500 dark:text-gray-400 cursor-pointer select-none">
                  Select all
                </label>
              </div>

              <span className="text-xs text-gray-400">
                {selectedIds.size} of {allItems.length} selected
              </span>

              <div className="ml-auto flex items-center gap-2">
                <Select value={issueType} onValueChange={setIssueType}>
                  <SelectTrigger className="h-8 text-xs w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Sub-task">Sub-task</SelectItem>
                    <SelectItem value="Task">Task</SelectItem>
                    <SelectItem value="Test">Test</SelectItem>
                    <SelectItem value="Story">Story</SelectItem>
                  </SelectContent>
                </Select>

                <Button
                  size="sm"
                  disabled={pendingSelected === 0 || addingToJira}
                  onClick={handleAddToJira}
                  className="bg-cyan-600 hover:bg-cyan-700 text-white gap-1.5 h-8 text-xs px-3"
                >
                  {addingToJira
                    ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Adding…</>
                    : <>Add to Jira ({pendingSelected})</>
                  }
                </Button>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default TCGeneratorDialog;