# Playwright History API Dependencies Analysis

## 🎯 Executive Summary

The **Observability Hub** module has been migrated to use a **Playwright-native History Architecture**. It now pulls data from the `/api/pw-history` endpoint, which aggregates `test-results.json` files directly from the file system.

While **ReportHub** focuses on high-level run summaries, **Observability Hub** (now powered by `pwHistoryService`) provides deep, historical test-level analytics using a **Service Layer + Context API** architecture.

### Key Architecture

| Aspect | Implementation |
|--------|----------------|
| **API Endpoint** | `/api/pw-history` |
| **Service Layer** | `src/services/pwHistoryService.ts` |
| **Data Parser** | `src/utils/playwrightParser.ts` |
| **State Management** | Global `DataContext` (Context API) |
| **Data Source** | `test-results.json` files (Live Disk Scan) |
| **Persistence** | In-Memory (Server scans on restart) |

---

## 🔌 API Endpoints Used

### Primary Endpoint: `/api/pw-history`

**Location:** `src/services/pwHistoryService.ts`

```typescript
const API_BASE_URL = process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3000';
const response = await fetch(`${API_BASE_URL}/api/pw-history`);
```

### Response Schema

The endpoint returns an array of history entries, where each entry represents a scanned `test-results.json` file.

```typescript
// Type Definition: src/services/pwHistoryService.ts
interface PWHistoryEntry {
  id: string;           // Unique ID for this run (e.g., UUID)
  sourcePath: string;   // Absolute path to the source JSON file
  importedAt: string;   // ISO Date string when scanned
  data: PlaywrightReport; // Raw JSON content defined in src/types/playwright.ts
}
```

---

## 🏗️ Architecture: Service Layer Pattern

### Service Layer: `pwHistoryService.ts`

**Purpose:** Abstracts API calls and transforms raw Playwright JSON into UI-ready `TestBehavior` objects.

#### Transformation Flow

```
File System (test-results.json)
        ↓
Server API (/api/pw-history)
        ↓
pwHistoryService.refreshAllureData()
        ↓
playwrightParser.parsePlaywrightData()
(Transforms PlaywrightReport → TestBehavior[])
        ↓
Aggregate statistics (Pass/Fail/Flaky/Duration)
        ↓
Calculate date ranges & analytics
        ↓
DataContext.setTestData()
        ↓
Components (Dashboard, Graphs, etc.)
```

### Data Types

1.  **Raw Input Schema**: `src/types/playwright.ts` via `PlaywrightReport` interface. This matches the structure of the `test-results.json` file.
2.  **UI Data Model**: `src/types/behaviors.ts` via `TestBehavior` interface. This is the flattened, normalized format used by Dashboard components.

---

## 🌐 Global State Management

**Location:** `src/context/DataContext.tsx`

The `DataContext` remains the single source of truth for the frontend. It uses `pwHistoryService` to fetch data and distributes it to all 10+ modular components.

```typescript
// DataContext.tsx
const refreshAllureData = async () => {
    setIsLoading(true);
    try {
        const data = await pwHistoryService.refreshAllureData();
        setTestData(data);
    } catch (error) {
        console.error("Failed to refresh data", error);
    } finally {
        setIsLoading(false);
    }
};
```

---

## 📊 Component Architecture

The dashboard is built on modular components that consume the transformed data from `DataContext`.

| Component | Purpose | Data Source |
|-----------|---------|-------------|
| **Dashboard.tsx** | Main analytics overview | `TestBehavior[]` transformed from history |
| **History.tsx** | Historical trends over time | Aggregated stats from `pwHistoryService` |
| **Failures.tsx** | Failure clustering & analysis | Filtered `TestBehavior[]` |
| **TestExplorer.tsx** | Searchable test list | Flattened test list |

---

## 🚀 Performance & Persistence

### Server-Side Persistence
*   **Mechanism**: The server scans `test-results.json` files from the configured `Report` directory.
*   **Storage**: In-Memory. The server re-scans files upon restart. There is no `pw-history.json` persistence file anymore.
*   **Updates**: Explicit re-scans can be triggered by the API.

### Client-Side Optimizations
*   **Preloading**: Data is fetched once via `DataContext` on app load.
*   **Memoization**: Heavy filtering calculations in `Home.tsx` and `Dashboard.tsx` are memoized using `useMemo`.
*   **Pagination**: Lists in `TestExplorer` are paginated to handle large datasets.

---

## 📝 Key Changes in Migration (Dec 2025)

1.  **Renamed Service**: `allureObserveService` -> `pwHistoryService`.
2.  **Unified Source**: Switched from generic Allure scanning to specific `test-results.json` Playwright parsing.
3.  **Removed Legacy**: Deleted `pw-history.json` file-based persistence in favor of live directory scanning.
4.  **Strict Typing**: Enforced `src/types/playwright.ts` for raw data validation.
