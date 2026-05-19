// ─── QTest Manager API Types ───────────────────────────────────────

export interface QTestSettings {
  baseUrl: string;   // e.g. "apttus.qtestnet.com"
  token: string;     // bearer token (never-expiring resource token)
  projectId: number | null;
}

// ─── Generic ───────────────────────────────────────────────────────

export interface QTestLink {
  rel: string;
  href: string;
}

export interface QTestPaginatedResponse<T> {
  page: number;
  page_size: number;
  total: number;
  items: T[];
  links?: QTestLink[];
}

export interface QTestFieldValue {
  field_id: number;
  field_name: string;
  field_value: string | number | boolean | null;
  field_value_name?: string;
}

// ─── Projects ──────────────────────────────────────────────────────

export interface QTestProject {
  id: number;
  name: string;
  description: string;
  status_id: number;
  start_date: string | null;
  end_date: string | null;
  sample: boolean;
  links?: QTestLink[];
}

// ─── Modules (Test Case Folders) ───────────────────────────────────

export interface QTestModule {
  id: number;
  name: string;
  pid: number | null;         // parent module id
  order: number;
  children: QTestModule[];
  test_case_count?: number;
  links?: QTestLink[];
}

// ─── Test Cases ────────────────────────────────────────────────────

export interface QTestTestCase {
  id: number;
  name: string;
  description: string;
  precondition: string;
  order: number;
  pid: string;                // formatted id like "TC-11264"
  parent_id: number;          // parent module id
  test_case_version_id: number;
  automation: string;
  properties: QTestFieldValue[];
  creator_id: number;
  created_date: string;
  last_modified_date: string;
  web_url?: string;
  links?: QTestLink[];
  test_steps?: QTestTestStep[];
}

export interface QTestTestStep {
  id: number;
  description: string;
  expected: string;
  order: number;
  group: number;
  attachments?: QTestAttachment[];
}

export interface QTestAttachment {
  id: number;
  name: string;
  content_type: string;
  web_url: string;
}

// ─── Test Cycles ───────────────────────────────────────────────────

export interface QTestTestCycle {
  id: number;
  name: string;
  description: string;
  pid: number | null;         // parent cycle
  order: number;
  created_date: string;
  last_modified_date: string;
  properties?: QTestFieldValue[];
  links?: QTestLink[];
}

// ─── Test Suites ───────────────────────────────────────────────────

export interface QTestTestSuite {
  id: number;
  name: string;
  description: string;
  pid: number | null;
  order: number;
  test_cycle?: { id: number; name: string };
  created_date: string;
  last_modified_date: string;
  properties?: QTestFieldValue[];
  links?: QTestLink[];
}

// ─── Test Runs ─────────────────────────────────────────────────────

export interface QTestTestRun {
  id: number;
  name: string;
  order: number;
  pid: number;
  test_case: { id: number; name: string } | null;
  test_case_version_id: number;
  properties: QTestFieldValue[];
  status: string;
  creator_id: number;
  created_date: string;
  last_modified_date: string;
  execution_date?: string;
  assigned_to?: string;
  links?: QTestLink[];
}

// ─── Test Logs (Execution Results) ─────────────────────────────────

export interface QTestTestLog {
  id: number;
  status: { id: number; name: string };
  exe_start_date: string;
  exe_end_date: string;
  note: string;
  attachments: QTestAttachment[];
  test_step_logs: QTestTestStepLog[];
  submitter_id: number;
  links?: QTestLink[];
}

export interface QTestTestStepLog {
  test_step_id: number;
  description: string;
  expected_result: string;
  actual_result: string;
  status: { id: number; name: string };
  order: number;
}

// ─── Execution Statuses ────────────────────────────────────────────

export interface QTestExecutionStatus {
  id: number;
  name: string;
  color: string;
  is_default: boolean;
}

// ─── Releases ──────────────────────────────────────────────────────

export interface QTestRelease {
  id: number;
  name: string;
  description: string;
  pid: number | null;
  order: number;
  start_date: string | null;
  end_date: string | null;
  properties?: QTestFieldValue[];
  links?: QTestLink[];
}

// ─── Requirements ──────────────────────────────────────────────────

export interface QTestRequirement {
  id: number;
  name: string;
  description: string;
  pid: number | null;
  order: number;
  properties: QTestFieldValue[];
  creator_id: number;
  created_date: string;
  last_modified_date: string;
  linked_test_cases?: number[];
  links?: QTestLink[];
}

// ─── Defects ───────────────────────────────────────────────────────

export interface QTestDefect {
  id: number;
  summary: string;
  description: string;
  status: string;
  severity: string;
  priority: string;
  properties: QTestFieldValue[];
  creator_id: number;
  created_date: string;
  last_modified_date: string;
  linked_test_runs?: number[];
  links?: QTestLink[];
  web_url?: string;
}

// ─── Builds ────────────────────────────────────────────────────────

export interface QTestBuild {
  id: number;
  name: string;
  description: string;
  release: { id: number; name: string };
  properties?: QTestFieldValue[];
  created_date: string;
  links?: QTestLink[];
}
