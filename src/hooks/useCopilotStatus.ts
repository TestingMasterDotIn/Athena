import { useState, useEffect, useCallback } from 'react';

interface CopilotStatus {
  /** Whether the GITHUB_COPILOT_TOKEN is configured on the server */
  configured: boolean;
  /** Whether the status check is still loading */
  loading: boolean;
  /** Error message if the check failed */
  error: string | null;
}

/**
 * Hook that checks whether the Copilot backend proxy is configured.
 * Calls GET /api/copilot/status once on mount (cached for the session).
 */
export function useCopilotStatus(): CopilotStatus & { refresh: () => void } {
  const [configured, setConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const check = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/copilot/status');
      if (!res.ok) throw new Error(`Status check failed (${res.status})`);
      const data = await res.json();
      setConfigured(data.configured === true);
    } catch (err: any) {
      setConfigured(false);
      setError(err.message ?? 'Unable to reach Copilot backend');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  return { configured, loading, error, refresh: check };
}
