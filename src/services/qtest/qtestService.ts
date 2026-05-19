import type {
  QTestSettings,
  QTestProject,
  QTestModule,
  QTestTestCase,
  QTestTestStep,
  QTestTestCycle,
  QTestTestSuite,
  QTestTestRun,
  QTestTestLog,
  QTestExecutionStatus,
  QTestRelease,
  QTestRequirement,
  QTestDefect,
  QTestPaginatedResponse,
} from '@/types/qtest';

const STORAGE_KEY = 'qtest-settings';
const DEFAULT_PAGE_SIZE = 25;

/**
 * Singleton service for interacting with QTest Manager API
 * via the server-side proxy at /api/qtest/*
 */
class QTestService {
  private settings: QTestSettings = { baseUrl: 'apttus.qtestnet.com', token: '', projectId: null };

  constructor() {
    this.loadSettings();
  }

  // ─── Settings ──────────────────────────────────────────────────

  loadSettings(): QTestSettings {
    // Priority: .env variables > default values
    this.settings = {
      baseUrl: import.meta.env.VITE_QTEST_URL || 'apttus.qtestnet.com',
      token: import.meta.env.VITE_QTEST_TOKEN || '',
      projectId: import.meta.env.VITE_QTEST_PROJECT ? Number(import.meta.env.VITE_QTEST_PROJECT) : null,
    };

    // If there is any dynamically selected project in local storage, allow it to override env
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.projectId) {
          this.settings.projectId = parsed.projectId;
        }
      }
    } catch {
      // ignore corrupt data
    }
    return { ...this.settings };
  }

  saveSettings(s: Partial<QTestSettings>): void {
    this.settings = { ...this.settings, ...s };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
  }

  getSettings(): QTestSettings {
    return { ...this.settings };
  }

  isConfigured(): boolean {
    return !!this.settings.token;
  }

  getProjectId(): number | null {
    return this.settings.projectId;
  }

  // ─── HTTP ──────────────────────────────────────────────────────

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
    query?: Record<string, string | number>,
  ): Promise<T> {
    if (!this.settings.token) throw new Error('QTest token not configured. Go to Settings.');

    const url = new URL(`/api/qtest/api/v3${path}`, window.location.origin);
    if (query) {
      Object.entries(query).forEach(([k, v]) => url.searchParams.set(k, String(v)));
    }

    const headers: Record<string, string> = {
      Authorization: `bearer ${this.settings.token}`,
      'Content-Type': 'application/json',
      'x-qtest-host': this.settings.baseUrl,
    };

    const opts: RequestInit = { method, headers };
    if (body && ['POST', 'PUT', 'PATCH'].includes(method)) {
      opts.body = JSON.stringify(body);
    }

    const res = await fetch(url.toString(), opts);

    if (!res.ok) {
      if (res.status === 401) throw new Error('Authentication failed — check your QTest bearer token.');
      if (res.status === 403) throw new Error('Access forbidden — your token may lack permissions for this project.');
      if (res.status === 404) throw new Error('Resource not found in QTest.');
      if (res.status === 429) throw new Error('QTest rate limit exceeded — please wait and try again.');
      const text = await res.text().catch(() => '');
      throw new Error(`QTest API error ${res.status}: ${text || res.statusText}`);
    }

    // some DELETE endpoints return 204
    if (res.status === 204) return undefined as unknown as T;

    return res.json() as Promise<T>;
  }

  // ─── Projects ──────────────────────────────────────────────────

  async getProjects(): Promise<QTestProject[]> {
    return this.request<QTestProject[]>('GET', '/projects');
  }

  async getProject(projectId: number): Promise<QTestProject> {
    return this.request<QTestProject>('GET', `/projects/${projectId}`);
  }

  // ─── Modules ───────────────────────────────────────────────────

  async getModules(projectId: number, parentId?: number): Promise<QTestModule[]> {
    const query: Record<string, string | number> = {};
    if (parentId !== undefined) query.parentId = parentId;

    const raw = await this.request<QTestModule[] | QTestModule>(
      'GET',
      `/projects/${projectId}/modules`,
      undefined,
      query,
    );

    // Normalize response: could be a single root module or an array
    const list = Array.isArray(raw) ? raw : [raw];

    // If the API returned a flat list (children empty/absent), build a tree
    return this.buildModuleTree(list);
  }

  /**
   * Fetch child modules under a specific parent module.
   * Uses GET /modules/{moduleId} which returns the module with its direct children,
   * or falls back to GET /modules?parentId={moduleId}
   */
  async getModuleChildren(projectId: number, parentModuleId: number): Promise<QTestModule[]> {
    try {
      // Try fetching the parent module which should include direct children
      const parent = await this.request<QTestModule>(
        'GET',
        `/projects/${projectId}/modules/${parentModuleId}`,
      );
      if (parent.children && parent.children.length > 0) {
        return parent.children;
      }
    } catch {
      // Fall through to parentId approach
    }

    // Fallback: fetch modules filtered by parentId
    try {
      const children = await this.request<QTestModule[]>(
        'GET',
        `/projects/${projectId}/modules`,
        undefined,
        { parentId: parentModuleId },
      );
      return Array.isArray(children) ? children : [];
    } catch {
      return [];
    }
  }

  /**
   * Build a proper tree from a flat or partially-nested module list.
   * Uses the `pid` (parent id) field to reconstruct hierarchy.
   */
  private buildModuleTree(modules: QTestModule[]): QTestModule[] {
    // First, flatten everything (in case some nodes have partial children)
    const flat = new Map<number, QTestModule>();
    const flatten = (list: QTestModule[]) => {
      for (const m of list) {
        if (!flat.has(m.id)) {
          flat.set(m.id, { ...m, children: [] });
        }
        if (m.children && m.children.length > 0) {
          flatten(m.children);
        }
      }
    };
    flatten(modules);

    // If only a few items, they're likely already root-level — return as-is
    if (flat.size === modules.length) {
      // Check if any item has children already populated from API
      const hasNested = modules.some(m => m.children && m.children.length > 0);
      if (hasNested) return modules;
    }

    // Build tree from pid references
    const roots: QTestModule[] = [];
    for (const m of flat.values()) {
      if (m.pid != null && m.pid !== 0 && flat.has(m.pid)) {
        const parent = flat.get(m.pid)!;
        if (!parent.children) parent.children = [];
        parent.children.push(m);
      } else {
        roots.push(m);
      }
    }

    return roots.length > 0 ? roots : modules;
  }

  // ─── Test Cases ────────────────────────────────────────────────

  async getTestCases(
    projectId: number,
    opts: { parentId?: number; page?: number; size?: number } = {},
  ): Promise<QTestPaginatedResponse<QTestTestCase>> {
    const query: Record<string, string | number> = {
      page: opts.page ?? 1,
      size: opts.size ?? DEFAULT_PAGE_SIZE,
    };
    if (opts.parentId) query.parentId = opts.parentId;

    // QTest returns an array directly for some endpoints, wrap it
    try {
      const raw = await this.request<QTestTestCase[] | QTestPaginatedResponse<QTestTestCase>>(
        'GET',
        `/projects/${projectId}/test-cases`,
        undefined,
        query,
      );
      if (Array.isArray(raw)) {
        return { items: raw, page: opts.page ?? 1, page_size: opts.size ?? DEFAULT_PAGE_SIZE, total: raw.length };
      }
      return raw;
    } catch (e) {
      // 404 means no test cases in module
      if (String(e).includes('404')) return { items: [], page: 1, page_size: DEFAULT_PAGE_SIZE, total: 0 };
      throw e;
    }
  }

  async getTestCase(projectId: number, testCaseId: number): Promise<QTestTestCase> {
    return this.request<QTestTestCase>('GET', `/projects/${projectId}/test-cases/${testCaseId}`);
  }

  /**
   * Fetch ALL test cases across pages for analytics.
   * Uses a large page size and iterates until done. Caps at maxPages to avoid runaway.
   * An optional onProgress callback reports progress.
   */
  async getAllTestCases(
    projectId: number,
    opts: { parentId?: number; maxPages?: number; onProgress?: (loaded: number, total: number) => void } = {},
  ): Promise<QTestTestCase[]> {
    const all: QTestTestCase[] = [];
    const maxPages = opts.maxPages ?? 100;
    const pageSize = 100; // max allowed per page
    let page = 1;
    let total = Infinity;

    while (page <= maxPages && all.length < total) {
      const res = await this.getTestCases(projectId, { parentId: opts.parentId, page, size: pageSize });
      all.push(...res.items);
      total = res.total;
      opts.onProgress?.(all.length, total);
      if (res.items.length < pageSize) break; // no more
      page++;
    }

    return all;
  }

  async getTestSteps(projectId: number, testCaseId: number): Promise<QTestTestStep[]> {
    const res = await this.request<QTestTestStep[] | { test_steps: QTestTestStep[] }>(
      'GET',
      `/projects/${projectId}/test-cases/${testCaseId}/test-steps`,
    );
    return Array.isArray(res) ? res : (res as { test_steps: QTestTestStep[] }).test_steps ?? [];
  }

  // ─── Test Cycles ───────────────────────────────────────────────

  async getTestCycles(projectId: number, parentId?: number): Promise<QTestTestCycle[]> {
    const query: Record<string, string | number> = {};
    if (parentId) query.parentId = parentId;
    return this.request<QTestTestCycle[]>('GET', `/projects/${projectId}/test-cycles`, undefined, query);
  }

  // ─── Test Suites ───────────────────────────────────────────────

  async getTestSuites(projectId: number, parentId?: number, parentType?: string): Promise<QTestTestSuite[]> {
    const query: Record<string, string | number> = {};
    if (parentId) query.parentId = parentId;
    if (parentType) query.parentType = parentType;
    return this.request<QTestTestSuite[]>('GET', `/projects/${projectId}/test-suites`, undefined, query);
  }

  // ─── Test Runs ─────────────────────────────────────────────────

  async getTestRuns(
    projectId: number,
    opts: { parentId?: number; parentType?: string; page?: number; size?: number } = {},
  ): Promise<QTestPaginatedResponse<QTestTestRun>> {
    const query: Record<string, string | number> = {
      page: opts.page ?? 1,
      pageSize: opts.size ?? DEFAULT_PAGE_SIZE,
    };
    if (opts.parentId) query.parentId = opts.parentId;
    if (opts.parentType) query.parentType = opts.parentType;

    try {
      const raw = await this.request<QTestTestRun[] | QTestPaginatedResponse<QTestTestRun>>(
        'GET',
        `/projects/${projectId}/test-runs`,
        undefined,
        query,
      );
      if (Array.isArray(raw)) {
        return { items: raw, page: opts.page ?? 1, page_size: opts.size ?? DEFAULT_PAGE_SIZE, total: raw.length };
      }
      return raw;
    } catch (e) {
      if (String(e).includes('404')) return { items: [], page: 1, page_size: DEFAULT_PAGE_SIZE, total: 0 };
      throw e;
    }
  }

  async getTestRun(projectId: number, testRunId: number): Promise<QTestTestRun> {
    return this.request<QTestTestRun>('GET', `/projects/${projectId}/test-runs/${testRunId}`);
  }

  // ─── Test Logs ─────────────────────────────────────────────────

  async getTestLogs(projectId: number, testRunId: number): Promise<QTestTestLog[]> {
    const res = await this.request<QTestTestLog[] | { items: QTestTestLog[] }>(
      'GET',
      `/projects/${projectId}/test-runs/${testRunId}/test-logs`,
    );
    return Array.isArray(res) ? res : (res as { items: QTestTestLog[] }).items ?? [];
  }

  async getLatestTestLog(projectId: number, testRunId: number): Promise<QTestTestLog | null> {
    try {
      return await this.request<QTestTestLog>(
        'GET',
        `/projects/${projectId}/test-runs/${testRunId}/test-logs/last-run`,
      );
    } catch {
      return null;
    }
  }

  // ─── Execution Statuses ────────────────────────────────────────

  async getExecutionStatuses(projectId: number): Promise<QTestExecutionStatus[]> {
    return this.request<QTestExecutionStatus[]>(
      'GET',
      `/projects/${projectId}/test-runs/execution-statuses`,
    );
  }

  // ─── Releases ──────────────────────────────────────────────────

  async getReleases(projectId: number): Promise<QTestRelease[]> {
    return this.request<QTestRelease[]>('GET', `/projects/${projectId}/releases`);
  }

  async getRelease(projectId: number, releaseId: number): Promise<QTestRelease> {
    return this.request<QTestRelease>('GET', `/projects/${projectId}/releases/${releaseId}`);
  }

  // ─── Requirements ──────────────────────────────────────────────

  async getRequirements(
    projectId: number,
    opts: { parentId?: number; page?: number; size?: number } = {},
  ): Promise<QTestPaginatedResponse<QTestRequirement>> {
    const query: Record<string, string | number> = {
      page: opts.page ?? 1,
      size: opts.size ?? DEFAULT_PAGE_SIZE,
    };
    if (opts.parentId) query.parentId = opts.parentId;
    try {
      const raw = await this.request<QTestRequirement[] | QTestPaginatedResponse<QTestRequirement>>(
        'GET',
        `/projects/${projectId}/requirements`,
        undefined,
        query,
      );
      if (Array.isArray(raw)) {
        return { items: raw, page: opts.page ?? 1, page_size: opts.size ?? DEFAULT_PAGE_SIZE, total: raw.length };
      }
      return raw;
    } catch (e) {
      if (String(e).includes('404')) return { items: [], page: 1, page_size: DEFAULT_PAGE_SIZE, total: 0 };
      throw e;
    }
  }

  async getRequirement(projectId: number, requirementId: number): Promise<QTestRequirement> {
    return this.request<QTestRequirement>('GET', `/projects/${projectId}/requirements/${requirementId}`);
  }

  // ─── Defects ───────────────────────────────────────────────────

  async getDefects(projectId: number): Promise<QTestDefect[]> {
    try {
      const res = await this.request<QTestDefect[] | { items: QTestDefect[] }>(
        'GET',
        `/projects/${projectId}/defects/last-change`,
      );
      return Array.isArray(res) ? res : (res as { items: QTestDefect[] }).items ?? [];
    } catch {
      return [];
    }
  }

  async getDefect(projectId: number, defectId: number): Promise<QTestDefect> {
    return this.request<QTestDefect>('GET', `/projects/${projectId}/defects/${defectId}`);
  }

  // ─── Search ────────────────────────────────────────────────────

  async search<T = unknown>(
    projectId: number,
    objectType: 'requirements' | 'test-cases' | 'test-runs' | 'defects',
    query: string,
    page = 1,
    size = DEFAULT_PAGE_SIZE,
  ): Promise<QTestPaginatedResponse<T>> {
    const res = await this.request<T[] | QTestPaginatedResponse<T>>(
      'POST',
      `/projects/${projectId}/search`,
      { object_type: objectType, fields: ['*'], query: query },
      { page, pageSize: size },
    );
    
    // The QTest search API often returns { items: [...] } or just an array
    if (Array.isArray(res)) {
      return { items: res, page, page_size: size, total: res.length };
    }
    
    // If it's not an array, but doesn't have an items array, it might be nested
    if (res && typeof res === 'object' && !('items' in res)) {
       // fallback if the payload is weird, check if there's any array at the root level keys
       const possibleArray = Object.values(res).find(Array.isArray);
       if (possibleArray) {
         return { items: possibleArray as T[], page, page_size: size, total: possibleArray.length };
       }
    }
    
    return res as QTestPaginatedResponse<T>;
  }

  // ─── Test connection ───────────────────────────────────────────

  async testConnection(): Promise<{ success: boolean; message: string; projects?: QTestProject[] }> {
    try {
      const projects = await this.getProjects();
      return { success: true, message: `Connected — ${projects.length} project(s) found.`, projects };
    } catch (e) {
      return { success: false, message: e instanceof Error ? e.message : String(e) };
    }
  }
}

export const qtestService = new QTestService();
export default qtestService;
