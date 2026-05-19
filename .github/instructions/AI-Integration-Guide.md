# Playwright Clarity — AI Integration Guide

> **Purpose**: Complete technical reference for all AI-powered features in Playwright Clarity. Written for future AI agents (Claude, Copilot, etc.) and human developers to understand, maintain, and extend the AI integration.

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Technology Stack](#technology-stack)
3. [File Map](#file-map)
4. [Server-Side API Routes](#server-side-api-routes)
5. [AI Provider — CopilotProvider](#ai-provider--copilotprovider)
6. [AI Types & Interfaces](#ai-types--interfaces)
7. [ObservabilityAIService — Core Analysis Engine](#observabilityaiservice--core-analysis-engine)
8. [useCopilotStatus Hook](#usecopilotstatus-hook)
9. [Shared UI Components](#shared-ui-components)
10. [Page-Level Integrations](#page-level-integrations)
11. [AIHomeInsights — Health & Analysis Panel](#aihomeinsights--health--analysis-panel)
12. [Integration Patterns — How to Add AI to a New Page](#integration-patterns--how-to-add-ai-to-a-new-page)
13. [Environment Setup](#environment-setup)
14. [Extension Points — What to Build Next](#extension-points--what-to-build-next)

---

## Architecture Overview

```
┌────────────────────────────────────────────────────────────────────┐
│                        BROWSER (React 18.3)                        │
│                                                                    │
│  ┌──────────────┐   ┌───────────────────────────────────────────┐  │
│  │  Page (e.g.  │   │            Shared AI Components           │  │
│  │  Dashboard,  │──▶│  AIAnalyzeButton · AIInsightPanel         │  │
│  │  History…)   │   │  AIDashboardSummary · AIHomeInsights      │  │
│  └──────────────┘   └────────────────┬──────────────────────────┘  │
│                                      │                             │
│                     ┌────────────────▼──────────────────┐          │
│                     │   ObservabilityAIService           │          │
│                     │   (6 analysis methods + parseJSON) │          │
│                     └────────────────┬──────────────────┘          │
│                                      │                             │
│                     ┌────────────────▼──────────────────┐          │
│                     │   CopilotProvider                  │          │
│                     │   complete() / completeStream()    │          │
│                     └────────────────┬──────────────────┘          │
│                                      │ fetch()                     │
└──────────────────────────────────────┼─────────────────────────────┘
                                       │
                          ┌────────────▼────────────┐
                          │   Express Server (3000)  │
                          │   server.js              │
                          │                          │
                          │  POST /api/copilot/complete  │
                          │  POST /api/copilot/stream    │
                          │  GET  /api/copilot/status    │
                          │  POST /api/copilot-extension/agent │
                          └────────────┬────────────┘
                                       │ fetch() + Bearer token
                          ┌────────────▼────────────┐
                          │  GitHub Models API       │
                          │  models.inference.ai.azure.com │
                          │  Model: gpt-4o           │
                          └─────────────────────────┘
```

**Data flow**: Page → AI Component → `ObservabilityAIService` method → `CopilotProvider.complete()` → `fetch("/api/copilot/complete")` → Express proxy → GitHub Models API → JSON response parsed back through the chain.

---

## Technology Stack

| Layer          | Technology                                      |
|----------------|------------------------------------------------|
| Frontend       | React 18.3 + TypeScript + Vite                 |
| UI Library     | shadcn/ui (Radix primitives) + Tailwind CSS    |
| State          | React Context (`DataContext`) + local state     |
| Server         | Express.js (ESM) on port 3000                  |
| AI API         | GitHub Models API (`gpt-4o`)                   |
| Auth           | `GITHUB_COPILOT_TOKEN` (Personal Access Token) — server-side only |
| Dev proxy      | Vite dev server on port 8080 proxies `/api` → `localhost:3000` |

---

## File Map

All paths are relative to the project root.

```
server.js                                    # Express server with AI proxy routes
.env                                         # GITHUB_COPILOT_TOKEN=ghp_... (gitignored)

src/
├── services/
│   └── ai/
│       ├── types.ts                         # AIMessage, AIResponse, AIProvider, etc.
│       ├── providers/
│       │   └── copilot.ts                   # CopilotProvider class (complete, stream, validate)
│       └── observabilityAIService.ts        # 6 analysis methods + PROJECT_CONTEXT + singleton
│
├── hooks/
│   └── useCopilotStatus.ts                  # Hook: { configured, loading, error, refresh }
│
├── components/
│   └── ai/
│       ├── index.ts                         # Barrel export
│       ├── AIAnalyzeButton.tsx              # Purple sparkle button with loading state
│       ├── AIInsightPanel.tsx               # Glassmorphism result card
│       ├── AIDashboardSummary.tsx           # Compact Popover executive summary
│       └── AIHomeInsights.tsx               # 4-tab panel (Health/Failures/Performance/AI Actions)
│
├── pages/
│   ├── HomePage/
│   │   └── Home.tsx                         # Integrates AIDashboardSummary + AIHomeInsights
│   └── ObservabilityHub/
│       ├── Dashboard.tsx                    # Integrates AIDashboardSummary
│       ├── FailureClusters.tsx              # Per-pattern AI root-cause analysis
│       ├── FlakyInsights.tsx                # Per-flaky-test AI explanation
│       ├── PerformanceMonitor.tsx           # AI regression analysis
│       ├── History.tsx                      # AI trend narrative
│       └── TestExplorer.tsx                 # AI test diagnosis (failed/broken only)
```

---

## Server-Side API Routes

**File**: `server.js` (Express, ESM, port 3000)

### Helper — `callGitHubModels(messages, options)`

```js
async function callGitHubModels(messages, options = {}) {
  const response = await fetch('https://models.inference.ai.azure.com/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${process.env.GITHUB_COPILOT_TOKEN}`
    },
    body: JSON.stringify({
      model: options.model || 'gpt-4o',
      messages,
      temperature: options.temperature || 0.3,
      max_tokens: options.maxTokens || 2000,
      top_p: options.topP || 1.0,
    })
  });
  return await response.json();
}
```

### `GET /api/copilot/status`

Returns `{ configured: true/false }` based on whether `GITHUB_COPILOT_TOKEN` is set in the environment. Used by `useCopilotStatus` hook to conditionally show/hide all AI UI.

### `POST /api/copilot/complete`

**Request body**:
```json
{
  "messages": [{ "role": "system|user|assistant", "content": "..." }],
  "model": "gpt-4o",
  "temperature": 0.3,
  "maxTokens": 1500
}
```

**Response**: Passes through the GitHub Models API response (OpenAI-compatible chat completion format).

### `POST /api/copilot/stream`

Same request body as `/complete`. Returns **Server-Sent Events** (SSE) stream. Sets headers:
```
Content-Type: text/event-stream
Cache-Control: no-cache
Connection: keep-alive
```

Streams `data: {chunk JSON}\n\n` and ends with `data: [DONE]\n\n`.

### `POST /api/copilot-extension/agent`

GitHub Copilot Extension agent endpoint. Parses user intent from the last message and routes to one of 6 intents:

| Intent               | Keyword triggers                              |
|----------------------|-----------------------------------------------|
| `failure-analysis`   | fail, error, broken, bug                      |
| `flaky-analysis`     | flak, unstable, intermittent                  |
| `performance-analysis` | slow, performance, duration, speed          |
| `dashboard-summary`  | summary, overview, dashboard, status          |
| `trend-analysis`     | trend, history, pattern, time                 |
| `help`               | (default fallback)                            |

Uses in-memory `cachedTestData` for context. Returns SSE stream of assistant response.

---

## AI Provider — CopilotProvider

**File**: `src/services/ai/providers/copilot.ts` (135 lines)

```typescript
export class CopilotProvider implements AIProvider {
  name = 'copilot';
  private baseUrl: string;

  constructor(_apiKey?: string, baseUrl?: string) {
    // apiKey is IGNORED — token lives server-side only
    this.baseUrl = baseUrl || '';
  }

  async complete(messages: AIMessage[], options?: AICompletionOptions): Promise<AIResponse> {
    const response = await fetch(`${this.baseUrl}/api/copilot/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: messages.map(m => ({ role: m.role, content: m.content })),
        model: options?.model || 'gpt-4o',
        temperature: options?.temperature ?? 0.3,
        maxTokens: options?.maxTokens ?? 2000,
      }),
    });
    const data = await response.json();
    return {
      content: data.choices?.[0]?.message?.content || '',
      tokenUsage: data.usage ? { promptTokens: data.usage.prompt_tokens, completionTokens: data.usage.completion_tokens, totalTokens: data.usage.total_tokens } : undefined,
      finishReason: data.choices?.[0]?.finish_reason,
      model: data.model,
    };
  }

  async completeStream(messages, options): AsyncGenerator<string> { /* SSE reader */ }
  async validateApiKey(): Promise<boolean> { /* GET /api/copilot/status → data.configured */ }
  async getModels(): Promise<string[]> { return ['gpt-4o']; }
  estimateCost(tokens, model): number { return 0; /* free via GitHub Models */ }
}
```

**Key design decision**: The `GITHUB_COPILOT_TOKEN` never reaches the browser. The provider calls relative URLs (`/api/copilot/*`) which the Express server proxies to GitHub Models API with the token injected server-side.

---

## AI Types & Interfaces

**File**: `src/services/ai/types.ts` (84 lines)

### Core Types

```typescript
interface AIMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  toolCalls?: any[];
  toolCallId?: string;
}

interface AIResponse {
  content: string;
  tokenUsage?: TokenUsage;
  finishReason?: string;
  model?: string;
  toolCalls?: any[];
}

interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

interface AICompletionOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  topP?: number;
  frequencyPenalty?: number;
  presencePenalty?: number;
  stopSequences?: string[];
  tools?: any[];
  tool_choice?: any;
  [key: string]: any;
}

interface AIProvider {
  name: string;
  complete(messages: AIMessage[], options?: AICompletionOptions): Promise<AIResponse>;
  validateApiKey(): Promise<boolean>;
  getModels(): Promise<string[]>;
  estimateCost(tokens: number, model?: string): number;
}
```

### Response Types (in `observabilityAIService.ts`)

```typescript
interface AIFailureAnalysis {
  rootCause: string;
  category: string;         // "assertion" | "timeout" | "network" | "element" | "setup" | "other"
  suggestedFix: string;
  confidence: "high" | "medium" | "low";
  relatedPatterns: string[];
}

interface AIFlakyInsight {
  explanation: string;
  likelyCause: string;       // "timing" | "state" | "network" | "resource" | "data" | "other"
  stabilityTips: string[];
  confidence: "high" | "medium" | "low";
  estimatedEffort: string;   // "low" | "medium" | "high"
}

interface AIDashboardSummary {
  overallHealth: string;      // "healthy" | "warning" | "critical"
  healthScore: number;        // 0–100
  summary: string;
  keyFindings: string[];
  riskAreas: string[];
  recommendations: string[];
  trend: string;              // "improving" | "stable" | "declining"
}

interface AIPerformanceInsight {
  summary: string;
  bottlenecks: string[];
  optimizations: string[];
  confidence: "high" | "medium" | "low";
  estimatedImpact: string;    // "high" | "medium" | "low"
}

interface AITestDiagnosis {
  diagnosis: string;
  possibleCauses: string[];
  suggestedFixes: string[];
  confidence: "high" | "medium" | "low";
  category: string;           // "assertion" | "timeout" | "network" | "element" | "setup" | "other"
}

interface AITrendNarrative {
  narrative: string;
  highlights: string[];
  concerns: string[];
  prediction: string;
  confidence: "high" | "medium" | "low";
}
```

---

## ObservabilityAIService — Core Analysis Engine

**File**: `src/services/ai/observabilityAIService.ts` (404 lines)

### Singleton

```typescript
let serviceInstance: ObservabilityAIService | null = null;

export function getObservabilityAI(baseUrl?: string): ObservabilityAIService {
  if (!serviceInstance) {
    serviceInstance = new ObservabilityAIService(baseUrl);
  }
  return serviceInstance;
}
```

### PROJECT_CONTEXT

Every system prompt is prepended with this static context string so the model understands the domain:

```
You are analyzing Playwright test results for a TypeScript-based test automation project.
The tests use @playwright/test framework with TypeScript.
Common patterns include:
- Page Object Model (POM) for page interactions
- test.describe() for grouping, test() for individual tests
- expect() assertions from @playwright/test
- Fixtures and hooks (beforeEach, afterEach, beforeAll, afterAll)
- Browser contexts, pages, and selectors
- Network interception and mocking
- Screenshot and trace on failure
```

### 6 Analysis Methods

Each method builds a `messages: AIMessage[]` array with a `system` message (containing `PROJECT_CONTEXT` + a specialized persona + the enforced JSON schema) and a `user` message (containing the data to analyze).

| # | Method | Temperature | Max Tokens | Input | Output Type |
|---|--------|-------------|------------|-------|-------------|
| 1 | `analyzeFailureRootCause(pattern, existingRootCause?)` | 0.3 | 1500 | Failure pattern (error message + test names + count + examples) + optional prior analysis | `AIFailureAnalysis` |
| 2 | `explainFlakiness(testName, passCount, failCount, flakinessScore, recentHistory, errorMessages)` | 0.3 | 1200 | Single flaky test's stats and history | `AIFlakyInsight` |
| 3 | `generateDashboardSummary(data: TestData)` | 0.5 | 1500 | Full test suite stats (total, passed, failed, skipped, flaky, duration, suites, categories) | `AIDashboardSummary` |
| 4 | `analyzePerformanceRegression(regressions, improvements, slowestTests)` | 0.3 | 1500 | Arrays of regression/improvement objects + top-slow tests | `AIPerformanceInsight` |
| 5 | `diagnoseTestFailure(test: TestBehavior)` | 0.2 | 1200 | Single failed/broken test behavior object (name, status, error, duration, suite, tags) | `AITestDiagnosis` |
| 6 | `generateTrendNarrative(dailyData)` | 0.5 | 1500 | Array of daily summary objects (date, total, passed, failed, duration) | `AITrendNarrative` |

**Temperature rationale**: Lower (0.2–0.3) for diagnostic/root-cause tasks where precision matters; higher (0.5) for summary/narrative tasks where natural language variety is desirable.

### parseJSON Helper

```typescript
private parseJSON<T>(raw: string, fallback: T): T {
  try {
    // Strip markdown code fences if present
    const cleaned = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    return JSON.parse(cleaned) as T;
  } catch {
    return fallback;
  }
}
```

### System Prompt Structure (Example — Failure Root Cause)

```
[PROJECT_CONTEXT]

You are an expert test failure analyst for Playwright TypeScript tests.
Analyze the failure pattern and provide a root cause analysis.

IMPORTANT: Respond ONLY with valid JSON matching this schema:
{
  "rootCause": "string - detailed root cause explanation",
  "category": "assertion|timeout|network|element|setup|other",
  "suggestedFix": "string - concrete fix suggestion with code if applicable",
  "confidence": "high|medium|low",
  "relatedPatterns": ["array of related failure pattern descriptions"]
}
```

All 6 methods follow this same pattern: `PROJECT_CONTEXT` → persona → `IMPORTANT: Respond ONLY with valid JSON matching this schema:` → schema definition.

---

## useCopilotStatus Hook

**File**: `src/hooks/useCopilotStatus.ts` (47 lines)

```typescript
export function useCopilotStatus() {
  const [configured, setConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const checkStatus = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/copilot/status');
      const data = await response.json();
      setConfigured(data.configured === true);
      setError(null);
    } catch (err) {
      setConfigured(false);
      setError('Failed to check AI status');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { checkStatus(); }, [checkStatus]);

  return { configured, loading, error, refresh: checkStatus };
}
```

**Used by**: Every AI component — if `configured === false`, the component returns `null` (completely hidden from the UI).

---

## Shared UI Components

### AIAnalyzeButton

**File**: `src/components/ai/AIAnalyzeButton.tsx` (80 lines)

| Prop | Type | Description |
|------|------|-------------|
| `onAnalyze` | `() => Promise<void>` | Async handler triggered on click |
| `label` | `string` | Button text (default: "Analyze with AI") |
| `disabled` | `boolean` | Disable interaction |
| `className` | `string` | Additional Tailwind classes |
| `size` | `"sm" \| "default"` | Button size variant |
| `disabledTooltip` | `string` | Tooltip shown when disabled |

**Styling**: Purple sparkle icon (`Sparkles`), loading spinner (`Loader2`), light/dark adaptive colors (`text-purple-600 dark:text-purple-400`, `border-purple-200 dark:border-purple-800`).

### AIInsightPanel

**File**: `src/components/ai/AIInsightPanel.tsx` (165 lines)

| Prop | Type | Description |
|------|------|-------------|
| `title` | `string` | Panel header text |
| `content` | `string?` | Main text content (rendered as paragraph) |
| `confidence` | `"high" \| "medium" \| "low"?` | Confidence badge |
| `items` | `string[]?` | Primary bullet list |
| `itemsLabel` | `string?` | Label for primary list |
| `secondaryItems` | `string[]?` | Secondary bullet list |
| `secondaryLabel` | `string?` | Label for secondary list |
| `collapsible` | `boolean` | Show collapse/expand toggle |
| `defaultCollapsed` | `boolean` | Initial collapsed state |
| `onDismiss` | `() => void?` | Close handler |
| `className` | `string?` | Additional classes |

**Features**: Glassmorphism card with purple/blue gradient border, copy-to-clipboard button, collapsible sections, confidence badge (green=high, yellow=medium, red=low with dark mode variants).

### AIDashboardSummary

**File**: `src/components/ai/AIDashboardSummary.tsx` (184 lines)

**Props**: `data: TestData | null`, `className?: string`

**Behavior**:
1. Checks `useCopilotStatus()` — returns `null` if not configured
2. Renders a compact **Popover** button (sparkle icon + "AI Summary")
3. On click → calls `getObservabilityAI().generateDashboardSummary(data)`
4. Popover content: 520px wide, 500px max-height, scrollable
5. Sections: overall health badge, trend indicator, summary text, key findings (green items), risk areas (yellow items), recommendations (blue items)

**Health badge mapping**:
- `"healthy"` → green
- `"warning"` → yellow  
- `"critical"` → red

**Trend icons**: `TrendingUp` (green), `Minus` (yellow), `TrendingDown` (red)

---

## Page-Level Integrations

### Summary Table

| Page | Component(s) Used | AI Service Method | Trigger | Scope |
|------|-------------------|-------------------|---------|-------|
| **Home** | `AIDashboardSummary`, `AIHomeInsights` | `generateDashboardSummary()`, `analyzePerformanceRegression()` | Button click | Full suite (filter-synced) |
| **Dashboard** | `AIDashboardSummary` | `generateDashboardSummary()` | Button click | Full suite (filter-synced) |
| **Failure Clusters** | `AIAnalyzeButton` + `AIInsightPanel` | `analyzeFailureRootCause()` | Per-pattern button | Individual failure pattern |
| **Flaky Insights** | `AIAnalyzeButton` + `AIInsightPanel` | `explainFlakiness()` | Per-test button | Individual flaky test |
| **Performance Monitor** | `AIAnalyzeButton` + `AIInsightPanel` | `analyzePerformanceRegression()` | Single button | All regressions/slowest |
| **History** | `AIAnalyzeButton` + `AIInsightPanel` | `generateTrendNarrative()` | Single button | Daily trend data |
| **Test Explorer** | `AIAnalyzeButton` + `AIInsightPanel` | `diagnoseTestFailure()` | Per-test button (failed/broken only) | Individual test |

### Integration Pattern in Each Page

All Observability Hub pages follow this exact pattern:

```tsx
import { useCopilotStatus } from '@/hooks/useCopilotStatus';
import { getObservabilityAI } from '@/services/ai/observabilityAIService';
import { AIAnalyzeButton, AIInsightPanel } from '@/components/ai';

function MyPage() {
  const { configured: copilotReady } = useCopilotStatus();
  const [aiInsight, setAiInsight] = useState<SomeType | null>(null);

  const handleAnalyze = async () => {
    const ai = getObservabilityAI();
    const result = await ai.someMethod(data);
    setAiInsight(result);
  };

  return (
    <>
      {/* Guard: only render AI UI when GITHUB_COPILOT_TOKEN is configured */}
      {copilotReady && (
        <AIAnalyzeButton onAnalyze={handleAnalyze} label="Analyze" />
      )}

      {aiInsight && (
        <AIInsightPanel
          title="AI Analysis"
          content={aiInsight.summary}
          confidence={aiInsight.confidence}
          items={aiInsight.items}
          onDismiss={() => setAiInsight(null)}
        />
      )}
    </>
  );
}
```

---

## AIHomeInsights — Health & Analysis Panel

**File**: `src/components/ai/AIHomeInsights.tsx` (741 lines)

This is the most complex AI component, providing a comprehensive 4-tab analysis panel on the Home page.

### Props

| Prop | Type | Description |
|------|------|-------------|
| `testData` | `TestData \| null` | Raw test data from DataContext |
| `filteredTests` | `TestBehavior[]` | Currently filtered test list |
| `className` | `string?` | Additional classes |

### Health Score Algorithm

```typescript
function computeHealthScore(data: TestData): { score: number; grade: string } {
  const passRate = data.summary.passed / data.summary.total;       // 0–1
  const failRate = data.summary.failed / data.summary.total;       // 0–1
  const retryHealth = 1 - (data.summary.flaky / data.summary.total); // 0–1
  const coverage = Math.min(data.summary.total / 100, 1);          // 0–1, capped at 100 tests

  const score = Math.round(
    passRate * 40 +          // 40% weight
    (1 - failRate) * 25 +   // 25% weight (inverted)
    retryHealth * 20 +       // 20% weight
    coverage * 15            // 15% weight
  );

  // Grade mapping
  if (score >= 90) return { score, grade: 'A' };
  if (score >= 80) return { score, grade: 'B' };
  if (score >= 70) return { score, grade: 'C' };
  if (score >= 60) return { score, grade: 'D' };
  return { score, grade: 'F' };
}
```

Rendered as an **SVG donut chart** with color-coded stroke (green A/B, yellow C/D, red F).

### Failure Clusters

```typescript
function buildFailureClusters(tests: TestBehavior[]): FailureCluster[] {
  // 1. Filter to failed/broken tests
  // 2. Group by first line of error message (or "Unknown Error")
  // 3. Assign severity: critical (≥10 tests), high (≥5), medium (≥2), low (1)
  // 4. Sort by count descending
}
```

### 4 Tabs

| Tab | Content | AI Call |
|-----|---------|---------|
| **Health** | Donut score chart + grade + AI overall assessment | `generateDashboardSummary()` |
| **Failures** | Failure clusters table + severity badges + AI risk areas | Same call (cached) |
| **Performance** | Top 10 slowest tests table + AI bottleneck analysis | `analyzePerformanceRegression()` |
| **AI Actions** | Aggregated findings, recommendations, concerns from both AI calls | Both calls (cached) |

### Data Enrichment

The component builds a **derived `TestData`** object from `filteredTests` to stay in sync with page filters:

```typescript
const enrichedData: TestData = {
  summary: {
    total: filteredTests.length,
    passed: filteredTests.filter(t => t.status === 'passed').length,
    failed: filteredTests.filter(t => t.status === 'failed').length,
    // ... etc
  },
  behaviors: filteredTests,
  suites: /* grouped by suite */,
  // ...
};
```

---

## Integration Patterns — How to Add AI to a New Page

### Step 1: Choose or Create an Analysis Method

If an existing method in `ObservabilityAIService` fits your use case, reuse it. Otherwise, add a new method following this template:

```typescript
// In observabilityAIService.ts

interface AINewAnalysis {
  summary: string;
  items: string[];
  confidence: 'high' | 'medium' | 'low';
}

async analyzeNewThing(inputData: SomeType): Promise<AINewAnalysis> {
  const messages: AIMessage[] = [
    {
      role: 'system',
      content: `${ObservabilityAIService.PROJECT_CONTEXT}

You are an expert at analyzing [domain].
[Describe the persona and task.]

IMPORTANT: Respond ONLY with valid JSON matching this schema:
{
  "summary": "string",
  "items": ["string array"],
  "confidence": "high|medium|low"
}`
    },
    {
      role: 'user',
      content: `Analyze the following data:\n${JSON.stringify(inputData, null, 2)}`
    }
  ];

  const response = await this.provider.complete(messages, {
    temperature: 0.3,  // Lower = more precise; higher = more creative
    maxTokens: 1500,
  });

  return this.parseJSON<AINewAnalysis>(response.content, {
    summary: 'Analysis unavailable',
    items: [],
    confidence: 'low',
  });
}
```

### Step 2: Add UI to Your Page

```tsx
import { useCopilotStatus } from '@/hooks/useCopilotStatus';
import { getObservabilityAI } from '@/services/ai/observabilityAIService';
import { AIAnalyzeButton, AIInsightPanel } from '@/components/ai';

export function NewPage() {
  const { configured: copilotReady } = useCopilotStatus();
  const [insight, setInsight] = useState<AINewAnalysis | null>(null);

  const handleAnalyze = async () => {
    const ai = getObservabilityAI();
    const result = await ai.analyzeNewThing(myData);
    setInsight(result);
  };

  return (
    <div>
      {/* Existing page content */}

      {copilotReady && (
        <AIAnalyzeButton
          onAnalyze={handleAnalyze}
          label="Analyze with AI"
          size="sm"
        />
      )}

      {insight && (
        <AIInsightPanel
          title="AI Analysis"
          content={insight.summary}
          confidence={insight.confidence}
          items={insight.items}
          itemsLabel="Key Findings"
          onDismiss={() => setInsight(null)}
        />
      )}
    </div>
  );
}
```

### Step 3: Export (if creating new components)

Add exports to `src/components/ai/index.ts`:

```typescript
export { NewComponent } from './NewComponent';
```

---

## Environment Setup

### Requirements

1. **Node.js** ≥ 18 (for native fetch in Express)
2. **GitHub Personal Access Token** with Models API access

### Configuration

Create `.env` in the project root:

```env
GITHUB_COPILOT_TOKEN=ghp_your_token_here
```

### Running

```bash
# Terminal 1: Start Express server (port 3000)
node server.js

# Terminal 2: Start Vite dev server (port 8080, proxies /api → :3000)
npm run dev
```

For production:
```bash
npm run build
node server-production.js
```

### Verifying AI is Working

1. Visit the app in browser
2. Look for purple "AI Summary" button on Dashboard or Home page
3. If the button is **not visible**, check:
   - Express server is running
   - `.env` has `GITHUB_COPILOT_TOKEN` set
   - Browser console for fetch errors to `/api/copilot/status`

---

## Extension Points — What to Build Next

### High-Value Features

1. **AI-Powered Test Generation**: Use `diagnoseTestFailure()` output to suggest new test cases that cover the identified failure scenarios.

2. **Comparative Analysis**: Add a method to compare two test runs and narrate what changed — useful for the Compare page (`src/pages/Compare/`).

3. **qTest Integration AI**: Extend AI to analyze qTest data from `src/services/qtest/` — map test failures to qTest requirements.

4. **Real-time Streaming UI**: The `completeStream()` method exists in `CopilotProvider` but is not yet used in any UI component. Build a streaming `AIInsightPanel` variant that shows tokens as they arrive.

5. **Caching Layer**: Add client-side caching (sessionStorage or React Query) to avoid redundant API calls when switching tabs or re-opening popovers.

6. **Batch Analysis**: Add a "Analyze All Failures" button that processes multiple patterns in parallel with `Promise.allSettled()`.

### Adding a New AI Provider

To swap or add a provider (e.g., direct OpenAI, Anthropic Claude):

1. Create `src/services/ai/providers/newProvider.ts` implementing `AIProvider`
2. Add a corresponding server route in `server.js` (if the provider needs server-side auth)
3. Update `ObservabilityAIService` constructor to accept different providers
4. The `AIProvider` interface (`complete`, `validateApiKey`, `getModels`, `estimateCost`) ensures all providers are interchangeable

### Adding New Server Routes

Follow the existing pattern in `server.js`:

```javascript
app.post('/api/copilot/new-endpoint', async (req, res) => {
  try {
    if (!process.env.GITHUB_COPILOT_TOKEN) {
      return res.status(503).json({ error: 'AI not configured' });
    }
    const { messages, ...options } = req.body;
    const result = await callGitHubModels(messages, options);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: 'AI request failed', details: error.message });
  }
});
```

---

## Quick Reference — Import Paths

```typescript
// Provider
import { CopilotProvider } from '@/services/ai/providers/copilot';

// Types
import type { AIMessage, AIResponse, AICompletionOptions, AIProvider } from '@/services/ai/types';

// Service (use singleton getter)
import { getObservabilityAI } from '@/services/ai/observabilityAIService';

// Hook
import { useCopilotStatus } from '@/hooks/useCopilotStatus';

// UI Components (barrel export)
import { AIAnalyzeButton, AIInsightPanel, AIDashboardSummary } from '@/components/ai';

// Or individual imports
import { AIHomeInsights } from '@/components/ai/AIHomeInsights';
```

---

## Troubleshooting

| Symptom | Cause | Fix |
|---------|-------|-----|
| No AI buttons visible | `GITHUB_COPILOT_TOKEN` not set or server not running | Check `.env` and restart `node server.js` |
| 502 Bad Gateway | Server proxy error | Ensure Express server is running on port 3000 |
| "Analysis unavailable" fallback text | JSON parse failure from AI response | Check server logs; the model may have returned non-JSON |
| Buttons visible but click does nothing | Network error to `/api/copilot/complete` | Check browser DevTools Network tab |
| Stale results after filter change | Component not receiving updated `filteredTests` | Ensure parent passes filter-synced data as props |

---

*Last updated: 2025 — Playwright Clarity AI Integration v1.0*
