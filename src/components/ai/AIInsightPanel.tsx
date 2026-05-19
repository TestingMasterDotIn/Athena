import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Sparkles, X, ChevronDown, ChevronUp, Copy, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

type ItemEntry = string | { label: string; value: string };

interface AIInsightPanelProps {
  /** Panel title */
  title: string;
  /** Main insight content (supports markdown-ish text) */
  content?: string;
  /** Confidence badge */
  confidence?: 'high' | 'medium' | 'low';
  /** List items — accepts plain strings or { label, value } objects */
  items?: ItemEntry[];
  /** Items heading label */
  itemsLabel?: string;
  /** Secondary list — accepts plain strings or { label, value } objects */
  secondaryItems?: ItemEntry[];
  secondaryLabel?: string;
  /** Optional code snippet to display */
  codeSnippet?: string;
  /** Whether panel is collapsible */
  collapsible?: boolean;
  /** Initially collapsed? */
  defaultCollapsed?: boolean;
  /** Called when user clicks dismiss */
  onDismiss?: () => void;
  /** Extra Tailwind classes */
  className?: string;
}

const confidenceColors: Record<string, string> = {
  high: 'bg-green-500/20 text-green-600 dark:text-green-400 border-green-500/30',
  medium: 'bg-yellow-500/20 text-yellow-600 dark:text-yellow-400 border-yellow-500/30',
  low: 'bg-red-500/20 text-red-600 dark:text-red-400 border-red-500/30',
};

/**
 * A glassmorphism-styled card that shows AI-generated insights.
 * Used throughout the Observability Hub wherever Copilot analysis results
 * need to be displayed.
 */
export const AIInsightPanel: React.FC<AIInsightPanelProps> = ({
  title,
  content,
  confidence,
  items,
  itemsLabel = 'Suggested Actions',
  secondaryItems,
  secondaryLabel = 'Additional Tips',
  collapsible = true,
  defaultCollapsed = false,
  onDismiss,
  codeSnippet,
  className,
}) => {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [copied, setCopied] = useState(false);

  const formatItem = (item: ItemEntry): string =>
    typeof item === 'string' ? item : `${item.label}: ${item.value}`;

  const handleCopy = () => {
    const text = [
      title,
      content,
      items?.length ? `\n${itemsLabel}:\n${items.map(i => `• ${formatItem(i)}`).join('\n')}` : '',
      secondaryItems?.length ? `\n${secondaryLabel}:\n${secondaryItems.map(i => `• ${formatItem(i)}`).join('\n')}` : '',
    ].filter(Boolean).join('\n\n');
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Card
      className={cn(
        'border-purple-500/20 bg-gradient-to-br from-purple-500/5 via-transparent to-blue-500/5 backdrop-blur-sm',
        className,
      )}
    >
      <CardHeader className="pb-2 pt-4 px-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="h-4 w-4 text-purple-600 dark:text-purple-400 shrink-0" />
            <CardTitle className="text-sm font-semibold break-words leading-snug">{title}</CardTitle>
            {confidence && (
              <Badge className={cn('text-[10px] px-1.5 py-0 h-5', confidenceColors[confidence])}>
                {confidence}
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={handleCopy} title="Copy insight">
              {copied ? <Check className="h-3 w-3 text-green-400" /> : <Copy className="h-3 w-3 text-muted-foreground" />}
            </Button>
            {collapsible && (
              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setCollapsed(c => !c)}>
                {collapsed ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
              </Button>
            )}
            {onDismiss && (
              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onDismiss}>
                <X className="h-3 w-3" />
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      {!collapsed && (
        <CardContent className="px-4 pb-4 pt-0">
          <ScrollArea className="max-h-[340px] pr-2">
            <div className="space-y-3">
          {content && <p className="text-xs text-muted-foreground leading-relaxed whitespace-pre-wrap">{content}</p>}

          {items && items.length > 0 && (
            <div>
              <h4 className="text-[11px] font-semibold text-purple-600 dark:text-purple-300 mb-1.5">{itemsLabel}</h4>
              <ul className="space-y-1">
                {items.map((item, i) => (
                  <li key={i} className="text-xs text-muted-foreground flex gap-1.5">
                    <span className="text-purple-600 dark:text-purple-400 mt-0.5">•</span>
                    <span>
                      {typeof item === 'string' ? item : (
                        <><span className="font-medium text-purple-600 dark:text-purple-300">{item.label}:</span> {item.value}</>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {secondaryItems && secondaryItems.length > 0 && (
            <div>
              <h4 className="text-[11px] font-semibold text-blue-600 dark:text-blue-300 mb-1.5">{secondaryLabel}</h4>
              <ul className="space-y-1">
                {secondaryItems.map((item, i) => (
                  <li key={i} className="text-xs text-muted-foreground flex gap-1.5">
                    <span className="text-blue-600 dark:text-blue-400 mt-0.5">•</span>
                    <span>
                      {typeof item === 'string' ? item : (
                        <><span className="font-medium text-blue-600 dark:text-blue-300">{item.label}:</span> {item.value}</>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {codeSnippet && (
            <div className="mt-4">
              <div className="flex items-center justify-between px-3 py-1.5 border-b border-slate-200 dark:border-slate-800 bg-slate-900/60 rounded-t-md shrink-0">
                <span className="text-[10px] font-semibold text-violet-400 uppercase tracking-wide">
                  Code Fix Snippet
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-5 px-2 text-[10px] text-slate-400 hover:text-slate-100"
                  onClick={() => navigator.clipboard.writeText(codeSnippet)}
                >
                  <Copy className="h-3 w-3 mr-1" />
                  Copy
                </Button>
              </div>
              <div className="bg-slate-950 rounded-b-md overflow-x-auto">
                <pre className="p-3 text-xs font-mono text-green-300 whitespace-pre-wrap break-all leading-relaxed">
                  {codeSnippet}
                </pre>
              </div>
            </div>
          )}

          <div className="flex items-center gap-1 pt-3">
            <Sparkles className="h-2.5 w-2.5 text-purple-500/40" />
            <span className="text-[10px] text-muted-foreground/50">Powered by GitHub Copilot</span>
          </div>
            </div>
          </ScrollArea>
        </CardContent>
      )}
    </Card>
  );
};
