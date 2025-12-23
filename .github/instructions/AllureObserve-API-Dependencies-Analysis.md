# AllureObserve API Dependencies Analysis
## Comparative Analysis vs ReportHub

---

## 🎯 Executive Summary

**AllureObserve** and **ReportHub** now both use the **SAME backend API** (`/api/scan-allure-reports`). However, they implement **dramatically different architectural patterns**. While ReportHub is monolithic with component-level state, AllureObserve uses a **service layer + Context API architecture** with global state management and sophisticated data transformation.

### Key Architectural Differences

| Aspect | ReportHub | AllureObserve |
|--------|-----------|---------------|
| **API Endpoint** | `/api/scan-allure-reports` | `/api/scan-allure-reports` |
| **State Management** | Component useState | Context API (global) |
| **Service Layer** | ❌ None | ✅ `allureObserveService.ts` |
| **Data Caching** | ❌ None | ✅ Context-level caching |
| **Component Count** | 1 (monolithic) | 10 (modular) |
| **Data Preloading** | ❌ Load on demand | ✅ Background preload |
| **Component Size** | 1,069 lines | 150-600 lines each |
| **Data Transformation** | Minimal | Extensive |

---

## 🔌 API Endpoints Used

### Primary Endpoint: `/api/scan-allure-reports`

**Location:** `src/services/allureObserveService.ts:106`

```typescript
const API_BASE_URL = process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3000';
const response = await fetch(`${API_BASE_URL}/api/scan-allure-reports`);
```

### Endpoint Comparison

Both hubs now utilize the same endpoint, but process the data differently.

| Feature | ReportHub Usage | AllureObserve Usage |
|---------|-----------------|---------------------|
| **Data Usage** | Summary & Suites | Full Test Details |
| **Processing** | Maps to simple Report interface | Transforms to TestBehavior objects |
| **Performance** | Fetches on mount | Preloads in background |

### Response Schema

#### Unified Response (`/api/scan-allure-reports`)
```typescript
{
  success: boolean;
  reports: Array<{
    projectName: string;
    folderName: string;
    date: string;
    runIndex: number;
    tests: AllureTestResult[];  // ← Full test details!
    summary: {
      total: number;
      passed: number;
      failed: number;
      broken: number;
      skipped: number;
      duration: number;
    };
    categories?: Array<{ name: string; total: number }>;
    packages?: Array<{ name: string; total: number }>;
    suites?: Array<{ name: string; total: number }>;
    timeline?: Array<{ timestamp: number; passed: number; failed: number }>;
  }>;
  summary: {
    totalReports: number;
    totalTests: number;
    totalPassed: number;
    totalFailed: number;
    totalBroken: number;
    totalSkipped: number;
    totalDuration: number;
    projects: string[];
    dateRange: { earliest: number; latest: number };
  };
  scannedDirectory: string;
  timestamp: string;
  cached: boolean;
}

// AllureTestResult includes:
interface AllureTestResult {
  name: string;
  fullName: string;
  status: 'passed' | 'failed' | 'broken' | 'skipped';
  start: number;
  stop: number;
  duration: number;
  suite: string;
  thread: string;
  labels: AllureLabel[];
  statusMessage?: string;
  statusTrace?: string;
  parameters?: AllureParameter[];
  steps?: AllureStep[];  // ← Test execution steps!
}
```

**Key Difference:** AllureObserve receives **individual test case data**, not just folder summaries.

---

## 🏗️ Architecture: Service Layer Pattern

### Service Layer: `allureObserveService.ts`

**Location:** `src/services/allureObserveService.ts`  
**Purpose:** Abstract API calls and transform data

#### Methods Exposed

```typescript
export const allureObserveService = {
  // Primary method - fetches and transforms all Allure data
  async refreshAllureData(): Promise<TestData | null>
  
  // Secondary method - gets report summaries only
  async getReportsList(): Promise<ReportSummary[]>
}
```

#### Data Transformation Flow

```
Backend API Response
        ↓
allureObserveService.refreshAllureData()
        ↓
Transform AllureTestResult[] → TestBehavior[]
        ↓
Aggregate statistics
        ↓
Calculate date ranges
        ↓
Format for UI consumption
        ↓
TestData (standardized format)
        ↓
DataContext (global state)
        ↓
All components consume via useData() hook
```

#### Key Transformation Logic

**File:** `src/services/allureObserveService.ts:118-159`

```typescript
// Transforms each Allure report's tests into TestBehavior objects
data.reports.forEach((report: AllureReportData) => {
  report.tests.forEach((test: AllureTestResult) => {
    const testBehavior: TestBehavior = {
      name: test.name,
      fullName: test.fullName,
      historyId: test.historyId,
      status: test.status,
      time: {
        start: test.start,
        stop: test.stop,
        duration: test.duration
      },
      duration: test.duration,
      threadId: test.thread,
      suiteName: test.suite,
      statusDetails: {
        message: test.statusMessage,
        trace: test.statusTrace
      },
      parameters: test.parameters?.map(p => ({ name: p.name, value: p.value })),
      tags: test.labels?.map(l => l.value),
      uid: `${report.projectName}-${report.folderName}-${test.name}-${test.start}`,
      packageName: report.projectName,
      retryCount: test.retryCount || 0,
      flaky: test.flaky || false,
      retryAttempts: test.retryAttempts || [],
      runId: report.folderName  // Maps folder name to identify specific run
    };
    allTests.push(testBehavior);
  });
});
```

---

## 🌐 Global State Management: DataContext

### Context API Implementation

**Location:** `src/context/DataContext.tsx`

#### Context Provider Structure

```typescript
interface DataContextType {
  testData: TestData | null;              // Global test data
  setTestData: (data: TestData | null) => void;
  dataSource: DataSource;                 // Data source config
  setDataSource: (source: DataSource) => void;
  filteredTests: TestBehavior[];          // Filtered view
  setFilteredTests: (tests: TestBehavior[]) => void;
  dateRange: { start: Date | null; end: Date | null };  // Global filter
  setDateRange: (range) => void;
  projectFilter: string;                  // Global filter
  setProjectFilter: (project: string) => void;
  isLoading: boolean;                     // Loading state
  setIsLoading: (loading: boolean) => void;
  preloadAllureData: () => Promise<void>; // Manual refresh
}
```

#### Background Preloading Strategy

**File:** `src/context/DataContext.tsx:78-99`

```typescript
// ONE-TIME background loading when app starts
useEffect(() => {
  if (!hasPreloadedRef.current) {
    hasPreloadedRef.current = true;
    
    const timer = setTimeout(async () => {
      const data = await allureObserveService.refreshAllureData();
      if (data) {
        setTestData(data);
        console.log('✅ ONE-TIME Allure data preloaded in background');
      }
    }, 1500); // 1.5 second delay after app initialization
    
    return () => clearTimeout(timer);
  }
}, []); // Runs only once on mount
```

**Key Difference from ReportHub:** Data is preloaded **before user navigates** to AllureObserve, making the hub feel instant.

---

## 📊 Component Architecture Breakdown

### 10 Modular Components (vs ReportHub's 1)

| Component | Lines | API Calls | State Source | Purpose |
|-----------|-------|-----------|--------------|---------|
| **Home.tsx** | 1,146 | ❌ None (uses service) | Context | Main dashboard with filters |
| **Dashboard.tsx** | 368 | ❌ None | Context | Analytics overview |
| **TestExplorer.tsx** | 508 | ❌ None | Context | Searchable test list |
| **Failures.tsx** | 610 | ❌ None | Context | Failure analysis |
| **FlakyInsights.tsx** | ~400 | ❌ None | Context | Flaky test detection |
| **Timeline.tsx** | ~400 | ❌ None | Context | Gantt chart view |
| **History.tsx** | 599 | ❌ None | Context | Historical trends |
| **Layout.tsx** | 134 | ✅ Refresh only | Context | Navigation wrapper |
| **Index.tsx** | 14 | ❌ None | N/A | Route entry |
| **NotFound.tsx** | ~50 | ❌ None | N/A | 404 page |

### Data Flow Pattern

```
API Call Trigger:
  1. Layout.tsx (manual refresh button)
  2. Home.tsx (component mount if no data)
  3. DataContext (background preload)
           ↓
  allureObserveService.refreshAllureData()
           ↓
  DataContext.setTestData()
           ↓
  All 10 components consume via useData() / useTestData()
           ↓
  Components apply local filters/transformations
           ↓
  Render UI
```

---

## 🔄 State Management Comparison

### ReportHub (Component State)

```typescript
// All in Dashboard.tsx
const [reports, setReports] = useState<Report[]>([]);
const [selectedDate, setSelectedDate] = useState<Date | undefined>();
const [selectedProject, setSelectedProject] = useState<string>('all');
// ... 15 more useState declarations

const refreshReports = async () => {
  const response = await fetch('/api/scan-reports');
  setReports(data.reports);
};
```

**Characteristics:**
- ✅ Simple and direct
- ❌ No data sharing between routes
- ❌ Re-fetches on navigation
- ❌ No preloading

### AllureObserve (Context + Service)

```typescript
// DataContext provides global state
const { testData, loading } = useTestData();
const { projectFilter, setProjectFilter } = useData();

// Service handles API logic
const data = await allureObserveService.refreshAllureData();
```

**Characteristics:**
- ✅ Data shared across all components
- ✅ Preloaded in background
- ✅ Single source of truth
- ✅ Service abstraction
- ⚠️ More complex setup

---

## 🎣 Custom Hooks Usage

### AllureObserve Custom Hooks

| Hook | Location | Purpose |
|------|----------|---------|
| `useData()` | DataContext.tsx | Access full context |
| `useTestData()` | DataContext.tsx | Access test data only |
| `useFilterPersistence()` | hooks/useFilterPersistence.ts | Persist filters to localStorage |
| `useKeyboardShortcuts()` | hooks/useKeyboardShortcuts.ts | Keyboard navigation |
| `useDebounce()` | TestExplorer.tsx | Debounce search input |

### Example: Filter Persistence

**File:** `src/pages/AllureObeserve/Home.tsx:97-109`

```typescript
const { loadFilters, saveFilters } = useFilterPersistence();

// Load persisted filters on mount
useEffect(() => {
  const savedFilters = loadFilters();
  if (savedFilters) {
    if (savedFilters.projectFilter) setProjectFilter(savedFilters.projectFilter);
    if (savedFilters.dateRange) setDateRange(savedFilters.dateRange);
    if (savedFilters.searchQuery) setSearchQuery(savedFilters.searchQuery);
  }
}, []);

// Save filters when they change
useEffect(() => {
  saveFilters({ projectFilter, dateRange, searchQuery, statusFilter });
}, [projectFilter, dateRange, searchQuery, statusFilter]);
```

**ReportHub:** ❌ No filter persistence

---

## 🚀 Performance Optimizations

### AllureObserve Performance Features

#### 1. Background Preloading
```typescript
// DataContext.tsx:78
setTimeout(async () => {
  await allureObserveService.refreshAllureData();
}, 1500); // Non-blocking initial load
```

#### 2. useMemo for Expensive Calculations
```typescript
// Home.tsx:263-282
const dateFilteredStats = useMemo(() => {
  // Heavy calculations cached
  return {
    totalTests: filteredTests.length,
    passedTests: filteredTests.filter(t => t.status === 'passed').length,
    // ... more stats
  };
}, [filteredTests]); // Recalculates only when filteredTests changes
```

#### 3. Debounced Search
```typescript
// TestExplorer.tsx:30-43
function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);
  
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);
    return () => clearTimeout(handler);
  }, [value, delay]);
  
  return debouncedValue;
}

const debouncedSearchTerm = useDebounce(searchTerm, 300);
```

#### 4. Pagination
```typescript
// TestExplorer.tsx:73-77
const paginatedTests = useMemo(() => {
  const startIndex = (currentPage - 1) * itemsPerPage;
  return sortedTests.slice(startIndex, startIndex + itemsPerPage);
}, [sortedTests, currentPage, itemsPerPage]);
```

#### 5. Conditional Rendering
```typescript
// Multiple components use loading states
if (loading) {
  return <StatsCardSkeleton />;
}
```

### ReportHub Performance Features

- ✅ useMemo for filtering
- ❌ No debouncing
- ❌ No pagination
- ❌ No preloading
- ❌ No lazy loading

---

## 📦 Data Models & Types

### Shared Type: `TestBehavior`

**Location:** `src/types/behaviors.ts`

```typescript
export interface TestBehavior {
  name: string;
  fullName: string;
  historyId?: string;  // Added for retry grouping
  status: 'passed' | 'failed' | 'broken' | 'skipped';
  time?: {
    start: number;
    stop: number;
    duration: number;
  };
  duration: number;
  threadId?: string;
  suiteName?: string;
  statusDetails?: {
    message?: string;
    trace?: string;
  };
  parameters?: Array<{ name: string; value: string }>;
  tags?: string[];
  uid: string;
  packageName?: string;
  retryCount?: number;
  flaky?: boolean;
  retryAttempts?: Array<{ status: string; time: { start: number; stop: number; duration: number } }>;  // Added for retry tracking
  runId?: string;  // Added to identify specific test execution run (folder name)
}

export interface TestData {
  tests: TestBehavior[];  // Now includes runId for each test
  totalTests: number;  // Deduplicated count (retries not counted)
  passedTests: number;
  failedTests: number;
  brokenTests: number;
  skippedTests: number;
  totalDuration: number;
  flakyTests: number;  // Tests that passed after failing in retries
  retriedTests: number;  // Count of tests that were retried
  threadCount: number;
  performanceMetrics: {
    averageDuration: number;
  };
  dateRange: {
    earliest: Date;
    latest: Date;
  };
  reportDates: string[];  // Array of dates with available reports
}
```

**ReportHub Type:** Simple `Report` interface (7 fields)  
**AllureObserve Type:** Complex `TestBehavior` (15+ fields) + aggregated `TestData`

---

## 🔄 Data Refresh Patterns

### ReportHub Refresh

```typescript
// Dashboard.tsx:203
const refreshReports = async () => {
  setIsRefreshing(true);
  const response = await fetch('/api/scan-reports');
  const data = await response.json();
  setReports(data.reports); // Direct state update
  setIsRefreshing(false);
};

// Triggered by:
// 1. Component mount (useEffect)
// 2. Manual refresh button
```

### AllureObserve Refresh

```typescript
// Layout.tsx:28-42
const handleRefresh = async () => {
  setIsRefreshing(true);
  setIsLoading(true); // Global loading state
  
  const allureData = await allureObserveService.refreshAllureData();
  if (allureData) {
    setTestData(allureData); // Updates global context
  }
  
  setIsRefreshing(false);
  setIsLoading(false);
};

// Triggered by:
// 1. Background preload (DataContext mount)
// 2. Component mount if no data (Home.tsx)
// 3. Manual refresh (Layout refresh button)
```

**Key Differences:**
- ReportHub: Component-scoped refresh
- AllureObserve: Global context refresh (all components update)

---

## 🎨 UI/UX Enhancements in AllureObserve

### Features Not in ReportHub

1. **Keyboard Shortcuts**
   ```typescript
   // Home.tsx:111-133
   useKeyboardShortcuts([
     { key: 'r', ctrl: true, handler: handleRefreshData },
     { key: '/', handler: () => searchInputRef.current?.focus() },
     { key: 'c', ctrl: true, shift: true, handler: clearAllFilters }
   ]);
   ```

2. **Filter Persistence**
   - Saves to localStorage
   - Restores on page reload

3. **Loading Skeletons**
   ```typescript
   import { StatsCardSkeleton, ChartSkeleton, TableSkeleton } from '@/components/ObservabilityUX/LoadingStates';
   ```

4. **Empty States**
   ```typescript
   import { EmptyState } from '@/components/ObservabilityUX/EmptyStates';
   ```

5. **Advanced Search**
   - Debounced input
   - Multiple field search (name, suite, package)
   - Real-time filtering

6. **Pagination**
   - TestExplorer: 10 items per page
   - Failures: 5 clusters per page
   - Configurable page size

7. **Multiple Views**
   - 7 different pages with unique insights
   - Timeline/Gantt charts
   - Flaky test detection
   - Historical trend analysis

---

## 📊 Summary Comparison Table

| Feature | ReportHub | AllureObserve |
|---------|-----------|---------------|
| **API Endpoint** | `/api/scan-reports` | `/api/scan-allure-reports` |
| **API Calls per Session** | 1-5 (manual refresh) | 1 (preloaded) + manual refreshes |
| **Service Layer** | ❌ None | ✅ `allureObserveService.ts` |
| **State Management** | Component (useState) | Global (Context API) |
| **Component Count** | 1 monolithic | 10 modular |
| **Lines of Code (avg)** | 1,069 (single file) | 150-600 per component |
| **Data Preloading** | ❌ No | ✅ Yes (1.5s delay) |
| **Filter Persistence** | ❌ No | ✅ Yes (localStorage) |
| **Keyboard Shortcuts** | ❌ No | ✅ Yes |
| **Pagination** | ❌ No | ✅ Yes |
| **Debounced Search** | ❌ No | ✅ Yes |
| **Loading Skeletons** | ❌ No | ✅ Yes |
| **Empty States** | ✅ Basic | ✅ Advanced |
| **Custom Hooks** | 2 (toast, navigate) | 5+ (data, filters, keyboard, etc.) |
| **Performance Optimizations** | useMemo only | useMemo + debounce + pagination + preload |
| **Data Depth** | Summary only | Full test details |
| **Response Size** | 5-50 KB | 500 KB - 5 MB |
| **Test-Level Data** | ❌ No | ✅ Yes (steps, parameters, traces) |
| **Historical Analysis** | ❌ No | ✅ Yes |
| **Failure Clustering** | ❌ No | ✅ Yes |
| **Flaky Detection** | ❌ No | ✅ Yes |
| **Timeline View** | ❌ No | ✅ Yes (Gantt) |

---

## 🏆 Architectural Advantages of AllureObserve

### Scalability
- ✅ Modular components easy to extend
- ✅ Service layer abstracts API complexity
- ✅ Global state prevents prop drilling
- ✅ Custom hooks promote reusability

### Maintainability
- ✅ Separation of concerns (UI/Service/State)
- ✅ Smaller, focused components
- ✅ Type safety throughout
- ✅ Centralized data transformations

### User Experience
- ✅ Instant navigation (preloaded data)
- ✅ Persistent filters
- ✅ Keyboard shortcuts
- ✅ Advanced analytics
- ✅ Multiple specialized views

### Performance
- ✅ Background loading
- ✅ Debounced inputs
- ✅ Pagination
- ✅ Memoized calculations
- ✅ Lazy rendering

---

## 🚨 Trade-offs

### AllureObserve Disadvantages

1. **Higher Complexity**
   - More files to maintain
   - Context setup overhead
   - Service layer abstraction

2. **Larger Bundle Size**
   - More components = more code
   - Context provider overhead
   - Additional libraries/hooks

3. **Initial Load Time**
   - Larger API response (MB vs KB)
   - Background preload delays first interaction
   - More data transformation

4. **Memory Usage**
   - Keeps all test data in memory
   - Global context never garbage collected
   - Larger data structures

### ReportHub Advantages

1. **Simplicity**
   - One file, easy to understand
   - Direct API calls
   - No abstraction layers

2. **Smaller Bundle**
   - Fewer dependencies
   - Less code overall

3. **Lower Memory**
   - Only summary data
   - Garbage collected when unmounted

---

## 🎯 Key Takeaways for Hub Comparison

### When Analyzing Other Hubs, Check For:

#### ✅ Service Layer Pattern (like AllureObserve)
- [ ] Dedicated service files in `src/services/`
- [ ] Methods that abstract API calls
- [ ] Data transformation logic
- [ ] Error handling centralized

#### ✅ Context API Usage (like AllureObserve)
- [ ] Context providers in app root
- [ ] Custom hooks for context access
- [ ] Global state management
- [ ] Shared filters/settings

#### ✅ Component Modularity (like AllureObserve)
- [ ] Multiple route components
- [ ] Shared layout/navigation
- [ ] Specialized views
- [ ] Smaller component sizes

#### ✅ Performance Optimizations (like AllureObserve)
- [ ] useMemo/useCallback usage
- [ ] Pagination implementation
- [ ] Debounced inputs
- [ ] Lazy loading
- [ ] Background preloading

#### ✅ Data Depth (vs ReportHub)
- [ ] Summary-only vs full details
- [ ] Response payload size
- [ ] Test-level vs report-level data
- [ ] Transformation complexity

---

## 📝 API Dependency Summary

### AllureObserve API Footprint

| Category | Implementation |
|----------|---------------|
| **Primary API** | `/api/scan-allure-reports` |
| **API Calls** | 1 preload + manual refreshes |
| **Service Layer** | `allureObserveService.ts` |
| **Data Source** | File System (via advanced scanner) |
| **Caching** | Context-level + 5-min server cache |
| **State Management** | Context API (DataContext) |
| **Database** | None |
| **External APIs** | None |
| **Authentication** | None |
| **Real-time Updates** | Manual refresh only |

### Comparison Verdict

**AllureObserve** is architecturally superior to ReportHub in terms of:
- Modularity
- State management
- User experience
- Performance optimizations
- Code organization

However, it comes at the cost of:
- Higher complexity
- Larger payload size
- More setup overhead

The choice depends on project requirements:
- **Simple report viewing** → ReportHub pattern
- **Advanced analytics platform** → AllureObserve pattern

---

## 🔥 Recent Improvements (November 2025)

### 1. Retry Handling & Test Deduplication

**Problem Solved:** Tests were being overcounted because every retry was treated as a separate test.

**Implementation:**
- Added `historyId`, `retryCount`, `flaky`, and `retryAttempts` fields to `TestBehavior`
- Modified `allureParser.worker.ts` to group tests by `historyId` and identify final vs retry runs
- Updated `allureObserveService.ts` to map these fields and calculate accurate statistics

**Files Modified:**
- `src/types/behaviors.ts` - Updated `TestBehavior` interface
- `src/ReportScanner/workers/allureParser.worker.ts` - Grouping logic
- `src/services/allureObserveService.ts` - Field mapping

**Result:** Total test count is now accurate (e.g., 81 instead of 92 with retries)

### 2. Timeline Chart Enhancements

#### a. Execution Trends - Stacked Bar Chart
**Change:** Converted from Line Chart (pass rate & duration) to Stacked Bar Chart (pass/fail counts)

**Implementation:**
- Modified `src/components/charts/TestTimeSeriesChart.tsx`
- Changed from `Line` component to `Bar` component (Chart.js)
- Updated data processing to count passed/failed tests per run
- Configured stacked bar options with green (passed) and red (failed) colors

**Data Flow:**
```typescript
// Home.tsx passes FULL historical data
<TestTimeSeriesChart tests={testData?.tests || []} />  // Not filtered!
```

#### b. Run-Based Grouping (Multiple Runs Per Day)
**Problem Solved:** Multiple test runs on the same day were collapsed into one bar.

**Solution:** Added `runId` field to group tests by execution run instead of just by date.

**Implementation:**
```typescript
// allureObserveService.ts:161
runId: report.folderName  // Maps folder name to each test

// TestTimeSeriesChart.tsx:128-168
const groupedData = tests.reduce((acc, test) => {
  // Use runId as primary key if available, otherwise fallback to date
  let key = test.runId || date.toISOString().split('T')[0];
  // ... grouping logic
}, {});
```

**Result:** Each test run (identified by folder name) appears as a separate bar, even if multiple runs occurred on the same day.

#### c. Parallel Execution Timeline (Gantt Chart)
**Fix:** Re-implemented data grouping for `TimelineGanttChart` component

**Implementation:**
```typescript
// Home.tsx: Dynamic data transformation
const timelineData = filteredTests.reduce((acc, test) => {
  const thread = test.threadId || 'main';
  if (!acc[thread]) acc[thread] = { name: thread, data: [] };
  acc[thread].data.push(test);
  return acc;
}, {});

<TimelineGanttChart 
  data={Object.values(timelineData)} 
  groupBy="thread" 
  showConcurrency={true} 
/>
```

### 3. Error Details Display

**Problem Solved:** Failed tests weren't showing error messages and stack traces.

**Implementation:**
- Enhanced `allureParser.worker.js` to extract `statusMessage` and `statusTrace` from both:
  - `allure-results` format (raw JSON)
  - `allure-report` format (processed with `testStage.steps`)
- Updated `allureObserveService.ts` to map these fields to `statusDetails`

**Result:** Error details now display correctly in the Test Results tab.

### 4. Server Performance Fixes

**Issues Resolved:**
- Fixed `ReferenceError: __dirname is not defined` in ESM mode
- Fixed worker thread communication (`taskId` not being returned)
- Added extensive debug logging for worker lifecycle

**Files Modified:**
- `src/ReportScanner/services/ParallelProcessorService.js`
- `src/ReportScanner/workers/allureParser.worker.js`
- `tsconfig.server.json`

---

**Document Version:** 1.1  
**Last Updated:** November 21, 2025  
**Comparison Base:** ReportHub API Dependencies Guide v1.0
**Recent Updates:** Added retry handling, timeline chart improvements, and runId grouping
