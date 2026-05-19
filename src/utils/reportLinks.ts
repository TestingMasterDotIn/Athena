import { TestBehavior } from '@/types/behaviors';

/**
 * Generates the URL for a Playwright test report, handling absolute local paths 
 * when running locally and relative paths in production.
 */
export const getPlaywrightReportUrl = (test: TestBehavior): string | null => {
  if (!test.project || !test.folderName) return null;

  // Try to use the explicit Playwright testId from json if available
  // Fallback to uid, but we must strip any composite appends (-index-base64)
  let testId = test.testId;
  if (!testId && test.uid) {
    // Strips off e.g. "-0-QzpcQXV0b21..." from the end
    testId = test.uid.replace(/-[0-9]+-[A-Za-z0-9+/=]+$/, '');
  }
  if (!testId) return null;

  const reportPathPart = `AutomationReports/${test.project}/${test.folderName}/playwright-report/index.html`;

  // Since the backend proxies /AutomationReports to the Express server, we can just use the relative URL.
  // In production, this runs on the same domain and port so it works there as well.
  const baseUrl = `/${reportPathPart}`;

  return `${baseUrl}#?testId=${testId}`;
};

/**
 * Safely opens a report URL. Defaults to window.open(), but for local file:/// URLs,
 * calls a backend API to natively open the file and bypass browser security blocks.
 */
export const openReportUrl = async (url: string) => {
  if (url.startsWith('file:///')) {
    try {
      const response = await fetch('/api/open-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url })
      });
      if (!response.ok) throw new Error('API request failed');
    } catch (e) {
      console.warn('Backend native open failed, falling back to browser:', e);
      window.open(url, '_blank');
    }
  } else {
    window.open(url, '_blank');
  }
};
