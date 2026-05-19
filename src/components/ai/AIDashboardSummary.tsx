import React, { useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Badge } from '@/components/ui/badge';
import { Sparkles, Loader2, RefreshCw, TrendingUp, TrendingDown, Minus, CheckCircle, AlertTriangle, Info } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getObservabilityAI, type AIDashboardSummary as SummaryType } from '@/services/ai/observabilityAIService';
import { useCopilotStatus } from '@/hooks/useCopilotStatus';
import type { TestData } from '@/types/behaviors';

interface AIDashboardSummaryProps {
  /** Test data to summarize (should reflect active filters) */
  data: TestData | null;
  /** Extra classes */
  className?: string;
}

const trendIcons = {
  improving: TrendingUp,
  stable: Minus,
  declining: TrendingDown,
};
const trendColors = {
  improving: 'text-green-600 dark:text-green-400',
  stable: 'text-yellow-600 dark:text-yellow-400',
  declining: 'text-red-600 dark:text-red-400',
};

/**
 * Compact AI summary button with a Popover for results.
 * Designed to sit inline beside filter controls.
 */
export const AIDashboardSummary: React.FC<AIDashboardSummaryProps> = ({ data, className }) => {
  const { configured, loading: statusLoading } = useCopilotStatus();
  const [summary, setSummary] = useState<SummaryType | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const fetchSummary = useCallback(async () => {
    if (!data || !configured) return;
    setLoading(true);
    setError(null);
    try {
      const ai = getObservabilityAI();
      const result = await ai.generateDashboardSummary(data);
      setSummary(result);
      setOpen(true);
    } catch (err: any) {
      setError(err.message ?? 'Failed to generate summary');
    } finally {
      setLoading(false);
    }
  }, [data, configured]);

  if (statusLoading || !configured) return null;

  const TrendIcon = summary ? trendIcons[summary.trendDirection] : Minus;
  const trendColor = summary ? trendColors[summary.trendDirection] : 'text-muted-foreground';

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          onClick={(e) => {
            if (!summary) {
              e.preventDefault();
              fetchSummary();
            }
          }}
          disabled={loading || !data}
          className={cn(
            'gap-1.5 h-10 border-purple-500/30 bg-purple-500/5 text-purple-600 dark:text-purple-400 hover:bg-purple-500/15 hover:border-purple-400/50 transition-all',
            loading && 'animate-pulse',
            className,
          )}
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" />
          )}
          <span className="text-xs font-medium">{loading ? 'Analyzing…' : 'AI Summary'}</span>
          {summary && (
            <Badge className={cn('text-[10px] ml-0.5 px-1 py-0 h-4 gap-0.5', trendColor, 'bg-transparent border')}>
              <TrendIcon className="h-2.5 w-2.5" />
            </Badge>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-[520px] p-0" align="start" sideOffset={8}>
        <div className="p-4 space-y-3 max-h-[500px] overflow-y-auto">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-purple-600 dark:text-purple-400" />
              <span className="text-sm font-semibold">AI Summary</span>
              {summary && (
                <Badge className={cn('text-[10px] px-1.5 py-0 h-5 gap-0.5', trendColor, 'bg-transparent border')}>
                  <TrendIcon className="h-3 w-3" />
                  {summary.trendDirection}
                </Badge>
              )}
            </div>
            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={fetchSummary} disabled={loading} title="Refresh">
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
            </Button>
          </div>

          {loading && !summary && (
            <div className="flex items-center gap-2 py-3 justify-center text-xs text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-purple-400" />
              Generating AI summary…
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 text-xs text-red-500">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              {error}
            </div>
          )}

          {summary && (
            <>
              <p className="text-xs leading-relaxed text-foreground">{summary.overallHealth}</p>

              {summary.keyFindings.length > 0 && (
                <div>
                  <div className="flex items-center gap-1 mb-1">
                    <CheckCircle className="h-3 w-3 text-green-500" />
                    <span className="text-[11px] font-semibold text-green-600 dark:text-green-300">Key Findings</span>
                  </div>
                  <ul className="space-y-0.5">
                    {summary.keyFindings.map((f, i) => (
                      <li key={i} className="text-[11px] text-muted-foreground pl-4">• {f}</li>
                    ))}
                  </ul>
                </div>
              )}

              {summary.riskAreas.length > 0 && (
                <div>
                  <div className="flex items-center gap-1 mb-1">
                    <AlertTriangle className="h-3 w-3 text-yellow-500" />
                    <span className="text-[11px] font-semibold text-yellow-600 dark:text-yellow-300">Risk Areas</span>
                  </div>
                  <ul className="space-y-0.5">
                    {summary.riskAreas.map((r, i) => (
                      <li key={i} className="text-[11px] text-muted-foreground pl-4">• {r}</li>
                    ))}
                  </ul>
                </div>
              )}

              {summary.recommendations.length > 0 && (
                <div>
                  <div className="flex items-center gap-1 mb-1">
                    <Info className="h-3 w-3 text-blue-500" />
                    <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-300">Recommendations</span>
                  </div>
                  <ul className="space-y-0.5">
                    {summary.recommendations.map((r, i) => (
                      <li key={i} className="text-[11px] text-muted-foreground pl-4">• {r}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex items-center gap-1 pt-1">
                <Sparkles className="h-2.5 w-2.5 text-purple-500/40" />
                <span className="text-[10px] text-muted-foreground/50">Powered by GitHub Copilot</span>
              </div>
            </>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
};
