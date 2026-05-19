import React, { useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Sparkles, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AIAnalyzeButtonProps {
  /** Called when the user clicks — should trigger the AI analysis and return the result. */
  onAnalyze: () => Promise<void>;
  /** Button label (default: "AI Analyze") */
  label?: string;
  /** Disabled state (e.g. Copilot not configured) */
  disabled?: boolean;
  /** Extra Tailwind classes */
  className?: string;
  /** Size variant */
  size?: 'default' | 'sm' | 'lg' | 'icon';
  /** Tooltip shown when Copilot is not configured */
  disabledTooltip?: string;
}

/**
 * A sparkle-icon button that triggers an AI analysis action.
 * Shows a spinning loader while the request is in flight.
 */
export const AIAnalyzeButton: React.FC<AIAnalyzeButtonProps> = ({
  onAnalyze,
  label = 'AI Analyze',
  disabled = false,
  className,
  size = 'sm',
  disabledTooltip = 'Configure GITHUB_COPILOT_TOKEN on the server to enable AI analysis',
}) => {
  const [loading, setLoading] = useState(false);

  const handleClick = useCallback(async () => {
    if (loading || disabled) return;
    setLoading(true);
    try {
      await onAnalyze();
    } catch (err) {
      console.error('[AIAnalyzeButton] Analysis failed:', err);
    } finally {
      setLoading(false);
    }
  }, [onAnalyze, loading, disabled]);

  return (
    <Button
      variant="outline"
      size={size}
      disabled={disabled || loading}
      onClick={handleClick}
      title={disabled ? disabledTooltip : label}
      className={cn(
        'relative gap-1.5 border-purple-500/30 bg-purple-500/5 text-purple-600 dark:text-purple-400 hover:bg-purple-500/15 hover:text-purple-300 hover:border-purple-400/50 transition-all',
        loading && 'animate-pulse',
        className,
      )}
    >
      {loading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <Sparkles className="h-3.5 w-3.5" />
      )}
      {size !== 'icon' && <span className="text-xs font-medium">{loading ? 'Analyzing…' : label}</span>}
    </Button>
  );
};
