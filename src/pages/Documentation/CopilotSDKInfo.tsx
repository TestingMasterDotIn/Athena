
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Shield, Lock, CheckCircle2, ArrowRight, Cpu, Server, Globe,
  RefreshCw, Zap, MessageSquare, Bot, Brain, Activity,
  Code, FileCode, Database, Layers, GitBranch, Settings,
  AlertTriangle, Clock, Key, Eye, Terminal, Workflow
} from 'lucide-react';

/* ─── Section helper ─── */
const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="space-y-4">
    <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">{title}</h2>
    {children}
  </div>
);

const CopilotSDKInfo = () => (
  <div className="space-y-10">

    {/* ──────── Hero ──────── */}
    <div>
      <div className="flex items-center gap-2 mb-2 flex-wrap">
        <Badge variant="outline" className="text-violet-600 border-violet-200 bg-violet-50 dark:bg-violet-950 dark:border-violet-800">SDK Integration</Badge>
        <Badge variant="outline">Version 2.0</Badge>
        <Badge variant="outline" className="text-emerald-600 border-emerald-200 bg-emerald-50 dark:bg-emerald-950 dark:border-emerald-800">Production</Badge>
      </div>
      <h1 className="text-4xl font-bold tracking-tight text-slate-900 dark:text-white mb-4">
        GitHub Copilot SDK Integration
      </h1>
      <p className="text-xl text-slate-600 dark:text-slate-400 leading-relaxed max-w-3xl">
        End-to-end architecture for integrating GitHub Copilot with PlaywrightClarity's test observability platform — covering the
        server-side proxy, client-side provider, streaming, retry logic, agent orchestration, and secure token management.
      </p>
    </div>

    {/* ──────── Architecture Flow ──────── */}
    <Card className="bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Workflow className="h-5 w-5 text-violet-500" /> Architecture Overview</CardTitle>
        <CardDescription>Server-side proxy pattern — the browser never sees the GitHub token</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col lg:flex-row items-center justify-between gap-4 p-4">
          {[
            { icon: Globe, label: 'React UI', sub: 'AIHub Pages', color: 'text-blue-500' },
            { icon: Layers, label: 'AIHubService', sub: 'Singleton Orchestrator', color: 'text-violet-500' },
            { icon: Cpu, label: 'CopilotProvider', sub: 'Retry · Stream · Complete', color: 'text-fuchsia-500' },
            { icon: Server, label: 'Express Proxy', sub: 'server.js :3000', color: 'text-amber-500' },
            { icon: Database, label: 'GitHub Models API', sub: 'models.inference.ai.azure.com', color: 'text-emerald-500' },
          ].map((step, i, arr) => (
            <React.Fragment key={i}>
              <div className="flex-1 p-4 bg-white dark:bg-slate-800 rounded-lg border shadow-sm text-center min-w-[140px]">
                <step.icon className={`h-8 w-8 mx-auto mb-2 ${step.color}`} />
                <div className="font-semibold text-slate-900 dark:text-white text-sm">{step.label}</div>
                <div className="text-xs text-slate-500">{step.sub}</div>
              </div>
              {i < arr.length - 1 && <ArrowRight className="h-5 w-5 text-slate-400 rotate-90 lg:rotate-0 flex-shrink-0" />}
            </React.Fragment>
          ))}
        </div>

        {/* Endpoints table */}
        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700">
                <th className="text-left font-semibold py-2 px-3 text-slate-700 dark:text-slate-300">Method</th>
                <th className="text-left font-semibold py-2 px-3 text-slate-700 dark:text-slate-300">Endpoint</th>
                <th className="text-left font-semibold py-2 px-3 text-slate-700 dark:text-slate-300">Purpose</th>
              </tr>
            </thead>
            <tbody className="text-slate-600 dark:text-slate-400">
              {[
                ['GET', '/api/copilot/status', 'Health check — returns { configured, provider }'],
                ['POST', '/api/copilot/complete', 'Non-streaming JSON completion'],
                ['POST', '/api/copilot/stream', 'SSE streaming completion'],
                ['POST', '/api/copilot-extension/test-data', 'Cache test data for Copilot Extension agent'],
                ['POST', '/api/copilot-extension/agent', '@Playwright-clarity Copilot Chat handler'],
              ].map(([method, path, desc], i) => (
                <tr key={i} className="border-b border-slate-100 dark:border-slate-800">
                  <td className="py-2 px-3"><Badge variant="outline" className="font-mono text-xs">{method}</Badge></td>
                  <td className="py-2 px-3 font-mono text-xs">{path}</td>
                  <td className="py-2 px-3">{desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>

    {/* ──────── Security Model ──────── */}
    <Section title="Security Model">
      <div className="grid md:grid-cols-2 gap-6">
        <Card className="border-emerald-100 dark:border-emerald-900/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
              <Shield className="h-5 w-5" /> Token Isolation
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-4 bg-emerald-50 dark:bg-emerald-900/20 rounded-lg border border-emerald-200 dark:border-emerald-800">
              <p className="text-sm text-emerald-700 dark:text-emerald-300 mb-3">
                The <code className="bg-emerald-100 dark:bg-emerald-900/40 px-1.5 py-0.5 rounded font-mono text-xs">GITHUB_COPILOT_TOKEN</code> environment variable
                lives exclusively on the Express server. The browser has <strong>zero access</strong> to the token.
              </p>
              <div className="space-y-2">
                {[
                  'Token loaded from process.env on server startup',
                  'CopilotProvider constructor ignores apiKey parameter',
                  'All requests route through /api/copilot/* proxy',
                  'Server injects Authorization: Bearer header',
                ].map((item, i) => (
                  <div key={i} className="flex items-start gap-2 text-sm">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500 mt-0.5 flex-shrink-0" />
                    <span className="text-emerald-600 dark:text-emerald-400">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-amber-100 dark:border-amber-900/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
              <Lock className="h-5 w-5" /> Server-Side Safeguards
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {[
              { title: 'Input Validation', desc: 'Messages array and token existence verified before every API call', icon: Eye },
              { title: 'Error Masking', desc: 'Upstream errors are caught and returned as generic 502 — no token leakage', icon: AlertTriangle },
              { title: 'Directory Traversal Protection', desc: 'Test source file endpoint validates paths against base directory', icon: Shield },
              { title: 'CORS via Vite Proxy', desc: 'Vite dev server proxies /api/* to Express, no open CORS headers needed', icon: Globe },
            ].map((item, i) => (
              <div key={i} className="flex items-start gap-3 p-2">
                <item.icon className="h-4 w-4 text-amber-500 mt-0.5 flex-shrink-0" />
                <div>
                  <div className="font-medium text-slate-900 dark:text-white text-sm">{item.title}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">{item.desc}</div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </Section>

    {/* ──────── CopilotProvider Deep Dive ──────── */}
    <Section title="CopilotProvider — Client-Side Provider">
      <Card className="bg-slate-50 dark:bg-slate-900/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><FileCode className="h-5 w-5 text-fuchsia-500" /> src/services/ai/providers/copilot.ts</CardTitle>
          <CardDescription>Implements <code className="font-mono text-xs">AIProvider</code> interface — the strategy pattern enables future provider swaps without touching the service layer</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Methods table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700">
                  <th className="text-left font-semibold py-2 px-3 text-slate-700 dark:text-slate-300">Method</th>
                  <th className="text-left font-semibold py-2 px-3 text-slate-700 dark:text-slate-300">Signature</th>
                  <th className="text-left font-semibold py-2 px-3 text-slate-700 dark:text-slate-300">Description</th>
                </tr>
              </thead>
              <tbody className="text-slate-600 dark:text-slate-400">
                {[
                  ['complete()', 'messages, options? → AIResponse', 'Non-streaming completion with 3-retry exponential backoff'],
                  ['completeStream()', 'messages, options?, onChunk? → AIResponse', 'SSE streaming — calls onChunk(delta) for live UI typing effect'],
                  ['validateApiKey()', '() → boolean', 'Calls GET /api/copilot/status to check server configuration'],
                  ['getModels()', '() → string[]', 'Returns gpt-4o, gpt-4o-mini, gpt-4, gpt-3.5-turbo'],
                  ['estimateCost()', 'tokens → number', 'Always returns 0 (subscription-based pricing)'],
                ].map(([method, sig, desc], i) => (
                  <tr key={i} className="border-b border-slate-100 dark:border-slate-800">
                    <td className="py-2 px-3 font-mono text-xs font-medium text-violet-600 dark:text-violet-400">{method}</td>
                    <td className="py-2 px-3 font-mono text-xs">{sig}</td>
                    <td className="py-2 px-3">{desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Retry Logic */}
          <div className="p-4 bg-violet-50 dark:bg-violet-900/20 rounded-lg border border-violet-200 dark:border-violet-800">
            <div className="flex items-center gap-2 font-semibold text-violet-700 dark:text-violet-300 mb-3">
              <RefreshCw className="h-4 w-4" /> Rate Limit Retry Logic
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <h4 className="text-xs font-semibold text-violet-600 dark:text-violet-400 uppercase tracking-wider mb-2">Detection</h4>
                <ul className="text-sm space-y-1.5 text-violet-600 dark:text-violet-400">
                  <li className="flex items-start gap-2"><span className="text-violet-400">•</span>HTTP 429 (direct rate limit)</li>
                  <li className="flex items-start gap-2"><span className="text-violet-400">•</span>HTTP 502 with body containing "429" (proxy-wrapped)</li>
                  <li className="flex items-start gap-2"><span className="text-violet-400">•</span>parseRetryAfter() extracts server hint via regex</li>
                </ul>
              </div>
              <div>
                <h4 className="text-xs font-semibold text-violet-600 dark:text-violet-400 uppercase tracking-wider mb-2">Backoff Strategy</h4>
                <ul className="text-sm space-y-1.5 text-violet-600 dark:text-violet-400">
                  <li className="flex items-start gap-2"><span className="text-violet-400">•</span>MAX_RETRIES = 3 attempts</li>
                  <li className="flex items-start gap-2"><span className="text-violet-400">•</span>Server hint: (N + 2) × 1000 ms buffer</li>
                  <li className="flex items-start gap-2"><span className="text-violet-400">•</span>Exponential: 5s → 10s → 20s (cap 60s)</li>
                </ul>
              </div>
            </div>
            <div className="mt-3 p-3 bg-white dark:bg-slate-950 rounded border border-violet-200 dark:border-violet-800 font-mono text-xs text-slate-600 dark:text-slate-400 overflow-x-auto">
              <pre className="whitespace-pre">{`for (attempt = 0; attempt <= MAX_RETRIES; attempt++) {
  const response = await fetch(\`/api/copilot/complete\`, { ... });
  if (response.ok) return this.parseResponse(response, options);

  const isRateLimit = status === 429 || (status === 502 && body.includes('429'));
  if (isRateLimit && attempt < MAX_RETRIES) {
    const backoff = retryAfterHint > 0
      ? (retryAfterHint + 2) * 1000
      : Math.min(5000 * Math.pow(2, attempt), 60000);
    await new Promise(r => setTimeout(r, backoff));
    continue;
  }
  break;
}`}</pre>
            </div>
          </div>

          {/* SSE Streaming */}
          <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
            <div className="flex items-center gap-2 font-semibold text-blue-700 dark:text-blue-300 mb-3">
              <Zap className="h-4 w-4" /> SSE Streaming Design
            </div>
            <p className="text-sm text-blue-600 dark:text-blue-400 mb-3">
              The <code className="font-mono text-xs bg-blue-100 dark:bg-blue-900/40 px-1 py-0.5 rounded">completeStream()</code> method
              enables real-time typing effects in the Chat UI by parsing Server-Sent Events manually:
            </p>
            <div className="grid sm:grid-cols-3 gap-3">
              {[
                { step: '1', title: 'Request', desc: 'POST /api/copilot/stream → Express pipes upstream SSE body' },
                { step: '2', title: 'Parse', desc: 'TextDecoder splits chunks on \\n, buffers partials, skips : comments and [DONE]' },
                { step: '3', title: 'Deliver', desc: 'Extract delta.content from each SSE data JSON → call onChunk(delta) for live UI' },
              ].map((s, i) => (
                <div key={i} className="p-3 bg-white dark:bg-slate-800 rounded border border-blue-100 dark:border-blue-800">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="h-5 w-5 rounded-full bg-blue-500 text-white text-xs flex items-center justify-center font-bold">{s.step}</span>
                    <span className="font-medium text-sm text-slate-900 dark:text-white">{s.title}</span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </Section>

    {/* ──────── Express Proxy Server ──────── */}
    <Section title="Express Proxy Server">
      <Card className="bg-slate-50 dark:bg-slate-900/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Terminal className="h-5 w-5 text-amber-500" /> server.js — Port 3000</CardTitle>
          <CardDescription>Lightweight Express server that injects the GITHUB_COPILOT_TOKEN and proxies to the GitHub Models inference API</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Core function */}
          <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
            <div className="flex items-center gap-2 font-semibold text-amber-700 dark:text-amber-300 mb-2">
              <Code className="h-4 w-4" /> callGitHubModels()
            </div>
            <p className="text-sm text-amber-600 dark:text-amber-400 mb-3">
              Central function that all routes delegate to. Calls the Azure-hosted GitHub Models endpoint.
            </p>
            <div className="p-3 bg-white dark:bg-slate-950 rounded border border-amber-200 dark:border-amber-800 font-mono text-xs text-slate-600 dark:text-slate-400 overflow-x-auto">
              <pre className="whitespace-pre">{`async function callGitHubModels(messages, options) {
  const response = await fetch(
    'https://models.inference.ai.azure.com/chat/completions',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': \`Bearer \${options.token}\`  // GITHUB_COPILOT_TOKEN
      },
      body: JSON.stringify({
        messages, model, temperature, max_tokens, stream
      })
    }
  );
  return response;  // JSON or SSE stream
}`}</pre>
            </div>
          </div>

          {/* Route cards */}
          <div className="grid md:grid-cols-2 gap-4">
            {[
              {
                title: '/api/copilot/complete', color: 'text-blue-600 dark:text-blue-400', border: 'border-blue-100 dark:border-blue-900/50',
                points: [
                  'Validates GITHUB_COPILOT_TOKEN and messages array',
                  'Calls callGitHubModels() with stream: false',
                  'Extracts choices[0].message.content',
                  'Returns normalized { content, usage, finishReason, model }',
                ]
              },
              {
                title: '/api/copilot/stream', color: 'text-violet-600 dark:text-violet-400', border: 'border-violet-100 dark:border-violet-900/50',
                points: [
                  'Calls callGitHubModels() with stream: true',
                  'Sets headers: text/event-stream, no-cache, keep-alive',
                  'Pipes upstream response body directly to client',
                  'Handles both async iterator and ReadableStream.getReader()',
                ]
              },
              {
                title: '/api/copilot-extension/agent', color: 'text-emerald-600 dark:text-emerald-400', border: 'border-emerald-100 dark:border-emerald-900/50',
                points: [
                  'Handles @Playwright-clarity Copilot Chat requests',
                  'Keyword-based intent: fail→failure-analysis, flak→flaky, slow→perf',
                  'Builds system prompt with intent + cached test context',
                  'Streams SSE response back to Copilot Chat',
                ]
              },
              {
                title: 'Other API Routes', color: 'text-slate-600 dark:text-slate-400', border: 'border-slate-200 dark:border-slate-800',
                points: [
                  'GET /api/test-source — serves test file source code',
                  'GET /api/pw-history — scans for test-results.json files',
                  'ALL /api/qtest/* — reverse proxy to qTest API',
                  'GET /api/copilot/status — health/config check',
                ]
              },
            ].map((route, i) => (
              <Card key={i} className={route.border}>
                <CardHeader className="pb-2">
                  <CardTitle className={`flex items-center gap-2 text-sm ${route.color}`}>
                    <Server className="h-4 w-4" /> {route.title}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="text-xs space-y-1.5 text-slate-600 dark:text-slate-400">
                    {route.points.map((p, j) => (
                      <li key={j} className="flex items-start gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 text-slate-400 flex-shrink-0" />
                        {p}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>
    </Section>

    {/* ──────── AIHubService Orchestrator ──────── */}
    <Section title="AIHubService — Orchestrator Layer">
      <Card className="bg-slate-50 dark:bg-slate-900/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Brain className="h-5 w-5 text-violet-500" /> src/services/ai/aiHubService.ts</CardTitle>
          <CardDescription>Singleton service wrapping CopilotProvider with domain-specific methods for each AI Hub feature</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Pattern */}
          <div className="p-4 bg-violet-50 dark:bg-violet-900/20 rounded-lg border border-violet-200 dark:border-violet-800">
            <div className="flex items-center gap-2 font-semibold text-violet-700 dark:text-violet-300 mb-2">
              <Layers className="h-4 w-4" /> Singleton + Facade Pattern
            </div>
            <p className="text-sm text-violet-600 dark:text-violet-400">
              <code className="font-mono text-xs bg-violet-100 dark:bg-violet-900/40 px-1 py-0.5 rounded">getAIHubService()</code> returns the single instance.
              All UI pages call domain methods — the service handles prompt engineering, context assembly, and usage tracking internally.
            </p>
          </div>

          {/* Core call flow */}
          <div>
            <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">Core Call Pipeline</h4>
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 text-sm">
              {[
                { label: 'Build Context', desc: 'buildTestDataContext() → markdown with stats + top failures' },
                { label: 'Assemble Messages', desc: 'System prompt + context + user message + history' },
                { label: 'Call Provider', desc: 'copilot.complete() or completeStream()' },
                { label: 'Record Usage', desc: 'Feature, model, tokens, duration → localStorage' },
              ].map((step, i, arr) => (
                <React.Fragment key={i}>
                  <div className="flex-1 p-3 bg-white dark:bg-slate-800 rounded-lg border shadow-sm min-w-[160px]">
                    <div className="font-medium text-xs text-violet-600 dark:text-violet-400 mb-1">Step {i + 1}</div>
                    <div className="font-semibold text-sm text-slate-900 dark:text-white">{step.label}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{step.desc}</div>
                  </div>
                  {i < arr.length - 1 && <ArrowRight className="h-4 w-4 text-slate-400 rotate-90 sm:rotate-0 flex-shrink-0" />}
                </React.Fragment>
              ))}
            </div>
          </div>

          {/* Feature methods */}
          <div>
            <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">Domain Methods</h4>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[
                { icon: MessageSquare, title: 'chatWithContext()', desc: 'Chat with 10-message history, optional streaming, custom persona', color: 'text-blue-500' },
                { icon: Bot, title: 'runFailureDoctorAgent()', desc: 'Failure analysis agent — structured markdown: summary, categories, critical, recommendations', color: 'text-red-500' },
                { icon: Bot, title: 'runFlakyHunterAgent()', desc: 'Flaky test detection agent — identifies instability patterns and root causes', color: 'text-amber-500' },
                { icon: Bot, title: 'runPerformanceTunerAgent()', desc: 'Performance analysis — slow tests, bottleneck detection, optimization hints', color: 'text-emerald-500' },
                { icon: Bot, title: 'runReleaseGatekeeperAgent()', desc: 'Release readiness assessment — risk scoring, coverage gaps, go/no-go verdict', color: 'text-violet-500' },
                { icon: Brain, title: 'naturalLanguageQuery()', desc: 'NL query → structured answer with confidence, follow-ups, visualizations', color: 'text-indigo-500' },
                { icon: GitBranch, title: 'buildRootCauseChain()', desc: 'Multi-level causal chain: root → intermediate → effect with fix suggestions', color: 'text-pink-500' },
                { icon: Shield, title: 'generateReleaseReadiness()', desc: 'Release assessment — score 0-100, verdict (ship/caution/hold), breakdowns', color: 'text-teal-500' },
                { icon: Activity, title: 'generateDailyDigest()', desc: 'Daily health summary — headline, sections with metrics, action items', color: 'text-orange-500' },
                { icon: Code, title: 'suggestTestImprovement()', desc: 'Per-test code suggestion — improvement diffs, explanation, confidence', color: 'text-cyan-500' },
              ].map((m, i) => (
                <div key={i} className="p-3 bg-white dark:bg-slate-800 rounded-lg border shadow-sm">
                  <div className="flex items-center gap-2 mb-1">
                    <m.icon className={`h-4 w-4 ${m.color}`} />
                    <span className="font-mono text-xs font-medium text-slate-900 dark:text-white">{m.title}</span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{m.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </Section>

    {/* ──────── Type System ──────── */}
    <Section title="Type System & Interfaces">
      <div className="grid md:grid-cols-2 gap-6">
        <Card className="border-slate-200 dark:border-slate-800">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm"><Code className="h-4 w-4 text-blue-500" /> Core Types <Badge variant="outline" className="text-xs">types.ts</Badge></CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {[
                { name: 'AIProvider', desc: 'Strategy interface — complete(), validateApiKey(), getModels(), estimateCost()' },
                { name: 'AIMessage', desc: 'role: system | user | assistant | tool, content, toolCalls?, toolCallId?' },
                { name: 'AIResponse', desc: 'content, tokenUsage?, finishReason?, model?, toolCalls?' },
                { name: 'AICompletionOptions', desc: 'model, temperature, maxTokens, topP, penalties, stopSequences, tools' },
                { name: 'TokenUsage', desc: 'promptTokens, completionTokens, totalTokens, estimatedCost' },
                { name: 'AIServiceConfig', desc: 'Full config: provider, cacheEnabled, rateLimiting, security, retryConfig' },
              ].map((t, i) => (
                <div key={i} className="flex items-start gap-2 text-sm">
                  <div className="font-mono text-xs font-medium text-blue-600 dark:text-blue-400 min-w-[140px] flex-shrink-0">{t.name}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">{t.desc}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200 dark:border-slate-800">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm"><Code className="h-4 w-4 text-violet-500" /> Domain Types <Badge variant="outline" className="text-xs">aiHubTypes.ts</Badge></CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {[
                { name: 'AIAgentReport', desc: 'agentId, status, findings[], recommendations, severity, confidence, rawMarkdown' },
                { name: 'AIFinding', desc: 'title, severity (info/warning/critical), category, affectedTests, suggestion' },
                { name: 'AIReleaseReadiness', desc: 'score 0-100, verdict (ship-it/caution/hold), breakdown[], blockers, risks' },
                { name: 'AIDailyDigest', desc: 'headline, sections[] with icons/metrics, actionItems[] with priority' },
                { name: 'AIRootCauseChain', desc: 'chain[] — level, type (root/intermediate/effect), probability, suggestedFix' },
                { name: 'AIQueryResult', desc: 'query, answer, confidence, followUpQuestions, visualizations[]' },
                { name: 'AIHubSettings', desc: 'model (gpt-4o), temperature (0.4), maxTokens (2000), streamResponses, cacheEnabled' },
                { name: 'AIUsageRecord', desc: 'feature, model, tokens, duration — per-call telemetry for Usage page' },
              ].map((t, i) => (
                <div key={i} className="flex items-start gap-2 text-sm">
                  <div className="font-mono text-xs font-medium text-violet-600 dark:text-violet-400 min-w-[140px] flex-shrink-0">{t.name}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">{t.desc}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </Section>

    {/* ──────── Settings & Configuration ──────── */}
    <Section title="Settings & Configuration">
      <Card className="bg-slate-50 dark:bg-slate-900/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Settings className="h-5 w-5 text-slate-500" /> AIHubSettings</CardTitle>
          <CardDescription>User-configurable settings stored in localStorage — merged with DEFAULT_AI_HUB_SETTINGS on load</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { group: 'Connection', items: ['useCopilotStatus() hook for status checks', 'GET /api/copilot/status endpoint', 'Test Connection button on Settings page'] },
              { group: 'Generation', items: ['model: gpt-4o (default)', 'temperature: 0.4', 'maxTokens: 2000', 'streamResponses: true'] },
              { group: 'Limits & Cache', items: ['autoRetryOnError: true', 'maxRetries: 2', 'cacheEnabled: true', 'cacheTTLMinutes: 60', 'dailyTokenLimit: 100,000'] },
            ].map((g, i) => (
              <div key={i} className="p-4 bg-white dark:bg-slate-800 rounded-lg border">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white mb-2">{g.group}</h4>
                <ul className="text-xs space-y-1.5 text-slate-600 dark:text-slate-400">
                  {g.items.map((item, j) => (
                    <li key={j} className="flex items-start gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 text-slate-400 flex-shrink-0" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
            <div className="flex items-start gap-2">
              <Key className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />
              <div>
                <span className="text-sm font-medium text-blue-700 dark:text-blue-300">Storage Keys: </span>
                <span className="text-xs text-blue-600 dark:text-blue-400 font-mono">
                  Playwright-ai-hub-settings · Playwright-ai-chat-sessions · Playwright-ai-usage-records · Playwright-ai-analysis-history
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </Section>

    {/* ──────── Design Patterns ──────── */}
    <Section title="Design Patterns & Decisions">
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[
          {
            title: 'Strategy Pattern',
            desc: 'AIProvider interface enables swapping providers (Copilot, OpenAI, Anthropic) without changing the service layer.',
            icon: Layers,
            color: 'text-violet-500',
          },
          {
            title: 'Singleton + Facade',
            desc: 'AIHubService as a singleton facade — one instance, clean API surface for all 7 AI Hub pages.',
            icon: Database,
            color: 'text-blue-500',
          },
          {
            title: 'Proxy Pattern',
            desc: 'Express server acts as a security proxy — injects credentials, validates inputs, masks errors.',
            icon: Shield,
            color: 'text-emerald-500',
          },
          {
            title: 'Observer via onChunk',
            desc: 'Streaming uses callback-based observer pattern — onChunk(delta) pushes events to React state for live UI.',
            icon: Zap,
            color: 'text-amber-500',
          },
          {
            title: 'Prompt Engineering',
            desc: 'Each agent has a specialized system prompt with output structure constraints (markdown headings, JSON, etc.).',
            icon: Brain,
            color: 'text-pink-500',
          },
          {
            title: 'Local-First Persistence',
            desc: 'Settings, chat sessions, usage records stored in localStorage — no backend database needed for AI features.',
            icon: Database,
            color: 'text-teal-500',
          },
        ].map((pattern, i) => (
          <Card key={i} className="hover:shadow-md transition-shadow">
            <CardContent className="pt-5">
              <div className="flex items-center gap-2 mb-2">
                <pattern.icon className={`h-5 w-5 ${pattern.color}`} />
                <h4 className="font-semibold text-sm text-slate-900 dark:text-white">{pattern.title}</h4>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">{pattern.desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </Section>

    {/* ──────── Models & Pricing ──────── */}
    <Section title="Supported Models">
      <Card className="bg-slate-50 dark:bg-slate-900/50">
        <CardContent className="pt-6">
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700">
                  <th className="text-left font-semibold py-2 px-3 text-slate-700 dark:text-slate-300">Model</th>
                  <th className="text-left font-semibold py-2 px-3 text-slate-700 dark:text-slate-300">Usage</th>
                  <th className="text-left font-semibold py-2 px-3 text-slate-700 dark:text-slate-300">Context</th>
                  <th className="text-left font-semibold py-2 px-3 text-slate-700 dark:text-slate-300">Notes</th>
                </tr>
              </thead>
              <tbody className="text-slate-600 dark:text-slate-400">
                {[
                  ['gpt-4o', 'Default for all features', '128K', 'Best quality/speed balance'],
                  ['gpt-4o-mini', 'Lightweight queries', '128K', 'Faster, lower token cost'],
                  ['gpt-4', 'Complex analysis', '8K–32K', 'Highest reasoning quality'],
                  ['gpt-3.5-turbo', 'Simple tasks', '4K–16K', 'Fastest, most economical'],
                ].map(([model, usage, ctx, notes], i) => (
                  <tr key={i} className="border-b border-slate-100 dark:border-slate-800">
                    <td className="py-2.5 px-3 font-mono text-xs font-medium">{model}</td>
                    <td className="py-2.5 px-3">{usage}</td>
                    <td className="py-2.5 px-3">{ctx}</td>
                    <td className="py-2.5 px-3 text-xs">{notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
            All models accessed via GitHub Copilot subscription — estimateCost() returns 0.
          </div>
        </CardContent>
      </Card>
    </Section>

    {/* ──────── File Map ──────── */}
    <Section title="File Map">
      <Card>
        <CardContent className="pt-6">
          <div className="grid sm:grid-cols-2 gap-4">
            {[
              { group: 'Server', files: ['server.js — Express proxy, all /api routes', 'server-production.js — Production build server'] },
              { group: 'Provider Layer', files: ['src/services/ai/providers/copilot.ts — CopilotProvider class', 'src/services/ai/types.ts — AIProvider interface, core types'] },
              { group: 'Service Layer', files: ['src/services/ai/aiHubService.ts — Singleton orchestrator', 'src/services/ai/aiHubTypes.ts — Domain-specific types'] },
              { group: 'UI Pages', files: ['src/pages/AIHub/Layout.tsx — Horizontal tab navigation', 'src/pages/AIHub/Dashboard.tsx — Command center + filters', 'src/pages/AIHub/Chat.tsx — AI chat with streaming', 'src/pages/AIHub/Agents.tsx — 4 specialized analysis bots', 'src/pages/AIHub/Insights.tsx — NL query + root cause explorer', 'src/pages/AIHub/Settings.tsx — Connection & model config'] },
              { group: 'Hooks & Utils', files: ['src/hooks/useCopilotStatus.ts — Connection status hook', 'src/components/MarkdownRenderer.tsx — Shared markdown rendering'] },
            ].map((g, i) => (
              <div key={i} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/50 border">
                <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">{g.group}</h4>
                <ul className="text-xs space-y-1.5 text-slate-600 dark:text-slate-400">
                  {g.files.map((f, j) => (
                    <li key={j} className="flex items-start gap-1.5">
                      <FileCode className="h-3.5 w-3.5 mt-0.5 text-slate-400 flex-shrink-0" />
                      <span className="font-mono">{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </Section>

  </div>
);

export default CopilotSDKInfo;
