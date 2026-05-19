import { CopilotProvider } from './providers/copilot';

// ─── Types ─────────────────────────────────────────────────────────

export type ScenarioType = 'happy-path' | 'negative' | 'edge-case';

export interface GherkinStep {
  keyword: 'Given' | 'When' | 'Then' | 'And' | 'But';
  text: string;
}

export interface GherkinScenario {
  id: string;
  title: string;
  isOutline: boolean;
  tags: string[];
  type: ScenarioType;
  steps: GherkinStep[];
  examples?: { headers: string[]; rows: string[][] };
}

export interface GherkinFeature {
  jiraKey: string;
  title: string;
  description: string;
  background: string[];
  scenarios: GherkinScenario[];
  rawGherkin: string;
}

// ─── Public API ─────────────────────────────────────────────────────

export async function generateBDDTestCases(params: {
  jiraKey: string;
  summary: string;
  description: string;
  priority?: string;
  labels?: string[];
  issueType?: string;
}): Promise<GherkinFeature> {
  const provider = new CopilotProvider();

  const systemPrompt = `You are a senior QA engineer and BDD specialist embedded in a Liberty Mutual insurance QA automation platform (Playwright + TypeScript).

TASK: Write thorough, production-ready BDD test cases in valid Gherkin format for the provided Jira story.

═══ OUTPUT FORMAT ═══
• Output ONLY a single \`\`\`gherkin code block — absolutely no prose outside the block
• Structure:
    Feature: <concise business title>
      <1-2 sentence description of the feature's business value>

      Background:
        Given <shared precondition — authentication / navigation>
        And   <any other shared setup>

      @tag1 @tag2
      Scenario: <title>
        Given ...
        When  ...
        Then  ...
        And   ...

═══ TAGGING RULES ═══
• Every scenario must have @regression
• Exactly one category tag: @happy-path  |  @negative  |  @edge-case
• Add @smoke to the single most critical happy-path scenario
• Add @critical for P1/P2 priority items

═══ STEP WRITING RULES ═══
• Given  → system / data state before the action ("the user has a D&O policy with a $1M limit")
• When   → single business action by the actor ("the underwriter applies a fiduciary modifier")
• Then   → observable, verifiable business outcome ("the premium reflects a 12% surcharge")
• And/But → extend Given/When/Then — never repeat the primary keyword
• Use BUSINESS language — never mention buttons, URLs, selectors, or DOM elements
• Be specific: include realistic field values, dollar amounts, percentages, policy numbers
• Prefer active voice; keep each step to one logical assertion or action

═══ SCENARIO OUTLINE ═══
Use "Scenario Outline:" + "Examples:" table whenever 2+ data permutations exist for the same flow.
Format:
    Scenario Outline: <parameterised title with <variable>>
      Given ...  <variable> ...
      When  ...
      Then  ...
      Examples:
        | variable | other_col |
        | value1   | val_a     |
        | value2   | val_b     |

═══ COVERAGE REQUIRED ═══
• 3–5 @happy-path scenarios — primary success flows with realistic data
• 2–3 @negative scenarios — validation failures, unauthorised access, missing/invalid data
• 1–2 @edge-case scenarios — boundary values, maximum limits, concurrent operations`;

  const userPrompt = `Generate BDD Gherkin test cases for this Jira story.

Ticket  : ${params.jiraKey}
Type    : ${params.issueType ?? 'Story'}
Summary : ${params.summary}
Priority: ${params.priority ?? 'Medium'}${params.labels?.length ? `\nLabels  : ${params.labels.join(', ')}` : ''}

Description / Acceptance Criteria:
${params.description?.trim() || '(No description provided — derive thorough scenarios from the story summary and common insurance domain patterns.)'}

Write all scenarios now. Remember: output ONLY the \`\`\`gherkin block.`;

  const response = await provider.complete(
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    { temperature: 0.3, maxTokens: 4000 },
  );

  const rawGherkin = extractGherkinBlock(response.content);
  return parseGherkin(rawGherkin, params.jiraKey);
}

// ─── Gherkin extraction ─────────────────────────────────────────────

function extractGherkinBlock(text: string): string {
  const match = text.match(/```gherkin\n([\s\S]*?)```/);
  if (match) return match[1].trim();
  const featureMatch = text.match(/Feature:[\s\S]*/);
  return featureMatch ? featureMatch[0].trim() : text.trim();
}

// ─── Gherkin parser ─────────────────────────────────────────────────

function parseGherkin(text: string, jiraKey: string): GherkinFeature {
  const lines = text.split('\n');
  const feature: GherkinFeature = {
    jiraKey,
    title: '',
    description: '',
    background: [],
    scenarios: [],
    rawGherkin: text,
  };

  let pendingTags: string[] = [];
  let currentScenario: GherkinScenario | null = null;
  let section: 'feature' | 'background' | 'scenario' | 'examples' = 'feature';
  let inExamples = false;
  let exampleHeaders: string[] = [];
  let exampleRows: string[][] = [];
  let scenarioId = 0;

  const flushScenario = () => {
    if (!currentScenario) return;
    if (inExamples && exampleHeaders.length) {
      currentScenario.examples = { headers: exampleHeaders, rows: exampleRows };
    }
    feature.scenarios.push(currentScenario);
    currentScenario = null;
    inExamples = false;
    exampleHeaders = [];
    exampleRows = [];
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    if (trimmed.startsWith('Feature:')) {
      feature.title = trimmed.replace('Feature:', '').trim();
      section = 'feature';
    } else if (trimmed.startsWith('@')) {
      const tags = (trimmed.match(/@[\w-]+/g) ?? []).map(t => t.slice(1));
      pendingTags.push(...tags);
    } else if (trimmed.startsWith('Background:')) {
      flushScenario();
      section = 'background';
    } else if (trimmed.startsWith('Scenario Outline:') || trimmed.startsWith('Scenario:')) {
      flushScenario();
      const isOutline = trimmed.startsWith('Scenario Outline:');
      const title = trimmed.replace(/^Scenario( Outline)?:\s*/, '');
      currentScenario = {
        id: `tc-${++scenarioId}`,
        title,
        isOutline,
        tags: [...pendingTags],
        type: classifyScenario(title, pendingTags),
        steps: [],
      };
      pendingTags = [];
      section = 'scenario';
    } else if (trimmed.startsWith('Examples:')) {
      inExamples = true;
      exampleHeaders = [];
      exampleRows = [];
    } else if (inExamples && trimmed.startsWith('|')) {
      const cells = trimmed.split('|').map(c => c.trim()).filter(Boolean);
      if (!exampleHeaders.length) exampleHeaders = cells;
      else exampleRows.push(cells);
    } else if (section === 'background') {
      const m = trimmed.match(/^(Given|When|Then|And|But)\s+(.*)/);
      if (m) feature.background.push(trimmed);
    } else if (section === 'scenario' && currentScenario && !inExamples) {
      const m = trimmed.match(/^(Given|When|Then|And|But)\s+(.*)/);
      if (m) {
        currentScenario.steps.push({
          keyword: m[1] as GherkinStep['keyword'],
          text: m[2],
        });
      }
    } else if (section === 'feature' && !trimmed.startsWith('#')) {
      feature.description = feature.description
        ? `${feature.description} ${trimmed}`
        : trimmed;
    }
  }

  flushScenario();
  return feature;
}

function classifyScenario(title: string, tags: string[]): ScenarioType {
  const flatTags = tags.join(' ').toLowerCase();
  if (flatTags.includes('negative') || flatTags.includes('error')) return 'negative';
  if (flatTags.includes('edge')) return 'edge-case';

  const lc = title.toLowerCase();
  if (
    lc.includes('invalid') || lc.includes('fail') || lc.includes('error') ||
    lc.includes('negative') || lc.includes('unauthorized') || lc.includes('missing') ||
    lc.includes('exceed') || lc.includes('reject') || lc.includes('denied')
  ) return 'negative';
  if (
    lc.includes('edge') || lc.includes('boundary') || lc.includes('maximum') ||
    lc.includes('minimum') || lc.includes('empty') || lc.includes('limit') ||
    lc.includes('concurrent') || lc.includes('large')
  ) return 'edge-case';
  return 'happy-path';
}

// ─── Regular (step-action) TC types ────────────────────────────────

export interface RegularStep {
  step: number;
  action: string;
  expected: string;
}

export interface RegularTestCase {
  id: string;
  title: string;
  type: ScenarioType;
  priority: 'High' | 'Medium' | 'Low';
  preconditions: string[];
  steps: RegularStep[];
}

export interface RegularTestSuite {
  jiraKey: string;
  featureTitle: string;
  testCases: RegularTestCase[];
}

// ─── Regular TC generator ───────────────────────────────────────────

export async function generateRegularTestCases(params: {
  jiraKey: string;
  summary: string;
  description: string;
  priority?: string;
  labels?: string[];
  issueType?: string;
}): Promise<RegularTestSuite> {
  const provider = new CopilotProvider();

  const systemPrompt = `You are a senior QA engineer embedded in a Liberty Mutual QA platform.

TASK: Generate comprehensive test cases in structured step-by-step format for the provided Jira story.

STRICT OUTPUT RULES:
1. Output ONLY a \`\`\`json code block — no prose, no explanations outside the block
2. Output a JSON array of test case objects matching this exact schema:
[
  {
    "id": "TC-01",
    "title": "Concise test case title",
    "type": "happy-path",
    "priority": "High",
    "preconditions": ["User is logged in", "Feature flag X is enabled"],
    "steps": [
      { "step": 1, "action": "Navigate to the feature page", "expected": "Feature page is displayed" }
    ]
  }
]
3. "type" must be one of: "happy-path", "negative", "edge-case"
4. "priority" must be one of: "High", "Medium", "Low"
5. "preconditions" is an array of strings (can be empty array)
6. Each "steps" entry must have "step" (number), "action" (string), "expected" (string)

COVERAGE REQUIRED:
- 3–5 happy-path test cases covering main success flows
- 2–3 negative test cases covering validation errors, auth failures, missing data
- 1–2 edge-case test cases covering boundary values or limits`;

  const userPrompt = `Generate regular step-by-step test cases for this Jira story:

**Ticket:** ${params.jiraKey}
**Type:** ${params.issueType ?? 'Story'}
**Summary:** ${params.summary}
**Priority:** ${params.priority ?? 'Medium'}
${params.labels?.length ? `**Labels:** ${params.labels.join(', ')}` : ''}

**Description / Acceptance Criteria:**
${params.description?.trim() || 'No description provided — generate comprehensive test cases based on the story summary alone.'}`;

  const response = await provider.complete(
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    { temperature: 0.3, maxTokens: 4000 },
  );

  const testCases = parseRegularTestCases(response.content, params.jiraKey);
  return {
    jiraKey: params.jiraKey,
    featureTitle: params.summary,
    testCases,
  };
}

function parseRegularTestCases(raw: string, jiraKey: string): RegularTestCase[] {
  // Try to extract ```json block first
  const blockMatch = raw.match(/```json\n([\s\S]*?)```/);
  const jsonStr = blockMatch ? blockMatch[1] : raw;

  // Try direct parse
  try {
    const parsed = JSON.parse(jsonStr.trim()) as RegularTestCase[];
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // fall through to regex extraction
  }

  // Fallback: find the first [...] array in the text
  const arrayMatch = raw.match(/\[[\s\S]*\]/);
  if (arrayMatch) {
    try {
      const parsed = JSON.parse(arrayMatch[0]) as RegularTestCase[];
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // ignore
    }
  }

  // Final fallback: return a single placeholder so the UI doesn't crash
  console.warn(`[jiraAIService] Could not parse regular TCs for ${jiraKey}`, raw);
  return [];
}