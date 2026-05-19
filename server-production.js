import express from 'express';
import fs from 'fs';
import path from 'path';
import cors from 'cors';
import compression from 'compression';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import pwTestResults from './src/Schema/PWTestResults.js';
import { CopilotClient, approveAll } from '@github/copilot-sdk';

// Load .env file so GITHUB_COPILOT_TOKEN and other vars are available
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let copilotClient = null;
const activeSessions = new Map();

async function getCopilotClient() {
  if (!copilotClient) {
    const token = process.env.GITHUB_COPILOT_TOKEN || process.env.GITHUB_TOKEN;
    copilotClient = new CopilotClient({ token });
    await copilotClient.start();
  }
  return copilotClient;
}

function buildProviderConfig() {
  const type = process.env.VITE_BYOK_PROVIDER;
  const baseUrl = process.env.VITE_BYOK_BASE_URL;
  if (!type) return undefined;
  return {
    type,
    baseUrl,
    apiKey: process.env.VITE_BYOK_API_KEY,
    wireApi: process.env.VITE_BYOK_WIRE_API || 'completions',
  };
}

async function getSession(sessionId, options = {}) {
  const client = await getCopilotClient();
  const provider = buildProviderConfig();
  const config = { ...options, provider, onPermissionRequest: approveAll };

  if (sessionId) {
    if (activeSessions.has(sessionId)) {
      return activeSessions.get(sessionId);
    }
    const session = await client.createSession(config);
    activeSessions.set(sessionId, session);
    return session;
  }
  return await client.createSession(config);
}

const app = express();
const PORT = process.env.PORT || 3000;
const SCAN_DIRECTORY = 'AutomationReports'; // Directory name to scan for reports

// Startup diagnostics
console.log('=== SERVER STARTUP DIAGNOSTICS ===');
console.log('Current directory:', process.cwd());
console.log('__dirname:', __dirname);
console.log('Port:', PORT);
console.log('Scan directory:', SCAN_DIRECTORY);
console.log('Node version:', process.version);
console.log('Environment:', process.env.NODE_ENV || 'development');

// Check for critical directories
const criticalPaths = [
  { name: 'src/ReportScanner', path: path.join(__dirname, 'src', 'ReportScanner') },
  { name: 'Reports', path: path.join(__dirname, 'Reports') }
];

criticalPaths.forEach(({ name, path: checkPath }) => {
  const exists = fs.existsSync(checkPath);
  console.log(`  ${name}: ${exists ? '✅ EXISTS' : '❌ MISSING'} (${checkPath})`);
});
console.log('==================================\n');

app.use(cors());
app.use(compression()); // Enable gzip compression for better performance
app.use(express.json({ limit: '10mb' }));

// Log incoming requests
app.use((req, res, next) => {
  const now = new Date().toLocaleTimeString();
  console.log(`[${now}] ${req.method} ${req.path}`);
  next();
});

// Recursive function to find test-results.json files
const findPlaywrightReports = (dir, fileList = []) => {
  const files = fs.readdirSync(dir);

  files.forEach(file => {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);

    if (stat.isDirectory()) {
      if (file !== 'node_modules' && file !== '.git') { // basic ignore
        findPlaywrightReports(filePath, fileList);
      }
    } else {
      if (file === 'test-results.json') {
        fileList.push(filePath);
      }
    }
  });

  return fileList;
};

// API endpoint to fetch test source code
app.get('/api/test-source', (req, res) => {
  try {
    const { fileName } = req.query;

    if (!fileName) {
      return res.status(400).json({ success: false, error: 'fileName parameter is required' });
    }

    const TEST_SOURCE_ROOT = process.env.TEST_SOURCE_ROOT || './tests';
    const filePath = path.resolve(process.cwd(), TEST_SOURCE_ROOT, fileName);

    const resolvedRoot = path.resolve(process.cwd(), TEST_SOURCE_ROOT);
    if (!filePath.startsWith(resolvedRoot)) {
      return res.status(403).json({ success: false, error: 'Access denied: Invalid file path' });
    }

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, error: 'File not found' });
    }

    const content = fs.readFileSync(filePath, 'utf8');
    res.json({ success: true, content });

  } catch (error) {
    console.error('Error fetching source code:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// API endpoint to get Playwright History
app.get('/api/pw-history', (req, res) => {
  try {
    const scanDir = path.resolve(process.cwd(), SCAN_DIRECTORY);

    if (fs.existsSync(scanDir)) {
      const reportFiles = findPlaywrightReports(scanDir);
      console.log(`[PW Scanner] Found ${reportFiles.length} Playwright reports.`);

      reportFiles.forEach(subPath => {
        try {
          const rawData = fs.readFileSync(subPath, 'utf8');
          const json = JSON.parse(rawData);
          pwTestResults.addResult(json, subPath);
        } catch (e) {
          console.error(`[PW Scanner] Error reading ${subPath}:`, e);
        }
      });

      pwTestResults.sync(reportFiles);
    } else {
      console.warn(`[PW Scanner] Directory not found: ${scanDir}`);
    }

    res.json(pwTestResults.getHistory());
  } catch (error) {
    console.error('Error fetching/scanning PW history:', error);
    res.status(500).json({ error: error.message });
  }
});

// ─── QTest API Proxy ───────────────────────────────────────────────
app.all('/api/qtest/{*path}', async (req, res) => {
  try {
    const qtestHost = req.headers['x-qtest-host'] || 'apttus.qtestnet.com';
    const targetPath = Array.isArray(req.params.path) ? req.params.path.join('/') : req.params.path;
    const targetUrl = new URL(`https://${qtestHost}/${targetPath}`);
    Object.entries(req.query).forEach(([k, v]) => targetUrl.searchParams.set(k, String(v)));

    const headers = { 'Content-Type': 'application/json' };
    if (req.headers.authorization) headers['Authorization'] = req.headers.authorization;

    const fetchOpts = { method: req.method, headers };
    if (['POST', 'PUT', 'PATCH'].includes(req.method) && req.body) {
      fetchOpts.body = JSON.stringify(req.body);
    }

    const upstream = await fetch(targetUrl.toString(), fetchOpts);
    const contentType = upstream.headers.get('content-type') || '';

    ['x-ratelimit-remaining-minute', 'x-ratelimit-remaining-month', 'retry-after'].forEach(h => {
      const v = upstream.headers.get(h);
      if (v) res.set(h, v);
    });

    res.status(upstream.status);
    if (contentType.includes('application/json')) {
      const data = await upstream.json();
      res.json(data);
    } else {
      const text = await upstream.text();
      res.send(text);
    }
  } catch (err) {
    console.error('[QTest Proxy] Error:', err.message);
    res.status(502).json({ error: 'QTest proxy error', message: err.message });
  }
});

// ─── Jira API Proxy ───────────────────────────────────────────────

app.all('/api/jira-agile/{*path}', async (req, res) => {
  try {
    const jiraUrl = process.env.VITE_JIRA_URL;
    const jiraEmail = process.env.VITE_JIRA_EMAIL;
    const jiraToken = process.env.VITE_JIRA_TOKEN;

    if (!jiraUrl || !jiraEmail || !jiraToken) {
      return res.status(503).json({ error: 'Jira is not configured on the server. Set VITE_JIRA_URL, VITE_JIRA_EMAIL, VITE_JIRA_TOKEN in .env.' });
    }

    const targetPath = Array.isArray(req.params.path) ? req.params.path.join('/') : req.params.path;
    const targetUrl = new URL(`${jiraUrl}/rest/agile/1.0/${targetPath}`);
    Object.entries(req.query).forEach(([k, v]) => targetUrl.searchParams.set(k, String(v)));

    const credentials = Buffer.from(`${jiraEmail}:${jiraToken}`).toString('base64');
    const headers = {
      'Authorization': `Basic ${credentials}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };

    const upstream = await fetch(targetUrl.toString(), { method: req.method, headers });
    const contentType = upstream.headers.get('content-type') || '';
    res.status(upstream.status);
    if (contentType.includes('application/json')) {
      const data = await upstream.json();
      res.json(data);
    } else {
      res.send(await upstream.text());
    }
  } catch (err) {
    console.error('[Jira Agile Proxy] Error:', err.message);
    res.status(502).json({ error: 'Jira agile proxy error', message: err.message });
  }
});


app.all('/api/jira/{*path}', async (req, res) => {
  try {
    const jiraUrl = process.env.VITE_JIRA_URL;
    const jiraEmail = process.env.VITE_JIRA_EMAIL;
    const jiraToken = process.env.VITE_JIRA_TOKEN;

    if (!jiraUrl || !jiraEmail || !jiraToken) {
      return res.status(503).json({ error: 'Jira is not configured on the server. Set VITE_JIRA_URL, VITE_JIRA_EMAIL, VITE_JIRA_TOKEN in .env.' });
    }

    const targetPath = Array.isArray(req.params.path) ? req.params.path.join('/') : req.params.path;
    const targetUrl = new URL(`${jiraUrl}/rest/api/3/${targetPath}`);
    Object.entries(req.query).forEach(([k, v]) => targetUrl.searchParams.set(k, String(v)));

    const credentials = Buffer.from(`${jiraEmail}:${jiraToken}`).toString('base64');
    const headers = {
      'Authorization': `Basic ${credentials}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Accept-Language': 'en-US,en;q=0.9',
    };

    const fetchOpts = { method: req.method, headers };
    if (['POST', 'PUT', 'PATCH'].includes(req.method) && req.body) {
      fetchOpts.body = JSON.stringify(req.body);
    }

    const upstream = await fetch(targetUrl.toString(), fetchOpts);
    const contentType = upstream.headers.get('content-type') || '';
    res.status(upstream.status);
    if (contentType.includes('application/json')) {
      const data = await upstream.json();
      res.json(data);
    } else {
      const text = await upstream.text();
      res.send(text);
    }
  } catch (err) {
    console.error('[Jira Proxy] Error:', err.message);
    res.status(502).json({ error: 'Jira proxy error', message: err.message });
  }
});

// ─── GitHub Copilot Proxy ──────────────────────────────────────────
app.get('/api/copilot/status', async (_req, res) => {
  try {
    const client = await getCopilotClient();
    res.json({ configured: true, provider: 'copilot' });
  } catch (err) {
    res.json({ configured: false, error: err.message });
  }
});

app.post('/api/copilot/complete', async (req, res) => {
  try {
    const { messages, model, temperature, maxTokens, sessionId } = req.body;
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'messages array is required.' });
    }

    const sessionModel = process.env.VITE_COPILOT_MODEL || model || 'gpt-4.1';
    const session = await getSession(sessionId, { model: sessionModel });

    const prompt = messages.map(m => m.role === 'system' ? `System Instructions:\n${m.content}\n` : m.content).join('\n\n');

    const response = await session.sendAndWait({
      prompt
    });

    if (!sessionId) {
      await session.destroy();
    }

    res.json({
      content: response.data?.content || '',
      model: response.data?.model || sessionModel,
      finishReason: 'stop',
      usage: { prompt_tokens: 0, completion_tokens: response.data?.outputTokens || 0, total_tokens: response.data?.outputTokens || 0 },
    });
  } catch (err) {
    console.error('[Copilot Complete] Error:', err.message);
    res.status(502).json({ error: `Copilot complete error: ${err.message}` });
  }
});

app.post('/api/copilot/stream', async (req, res) => {
  let session = null;
  const { sessionId } = req.body;
  try {
    const { messages, model } = req.body;
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'messages array is required.' });
    }

    const sessionModel = process.env.VITE_COPILOT_MODEL || model || 'gpt-4o';
    session = await getSession(sessionId, {
      model: sessionModel,
      streaming: true,
    });

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    session.on('assistant.message_delta', (data) => {
      const chunk = `data: ${JSON.stringify({ choices: [{ delta: { content: data.content } }] })}\n\n`;
      res.write(chunk);
    });

    session.on('assistant.message', () => {
      res.write('data: [DONE]\n\n');
      res.end();
    });

    session.on('error', (err) => {
      console.error('[Copilot Stream] Session error:', err.message);
      res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
      res.end();
    });

    await session.send({ 
      prompt: messages.map(m => m.role === 'system' ? `System Instructions:\n${m.content}\n` : m.content).join('\n\n')
    });

  } catch (err) {
    console.error('[Copilot Stream] Error:', err.message);
    if (!res.headersSent) {
      res.status(502).json({ error: `Copilot stream error: ${err.message}` });
    } else {
      res.end();
    }
  } finally {
    if (session && !sessionId) {
      setTimeout(() => session.destroy().catch(console.error), 100);
    }
  }
});

let cachedTestData = null;

app.post('/api/copilot-extension/test-data', (req, res) => {
  cachedTestData = req.body;
  res.json({ ok: true });
});

app.post('/api/copilot-extension/agent', async (req, res) => {
  let session = null;
  try {
    const { messages } = req.body;
    const userMessage = messages?.filter(m => m.role === 'user')?.pop()?.content || '';

    const lower = userMessage.toLowerCase();
    let intent = 'general';
    if (lower.includes('fail') || lower.includes('error') || lower.includes('broken')) intent = 'failure-analysis';
    else if (lower.includes('flak') || lower.includes('unstable')) intent = 'flaky-analysis';
    else if (lower.includes('slow') || lower.includes('perf') || lower.includes('regress')) intent = 'performance-analysis';
    else if (lower.includes('summary') || lower.includes('overview') || lower.includes('health')) intent = 'dashboard-summary';
    else if (lower.includes('trend') || lower.includes('history') || lower.includes('predict')) intent = 'trend-analysis';
    else if (lower.includes('help') || lower.includes('what can')) intent = 'help';

    let contextStr = 'No test data loaded. Open Playwright Clarity and load a report first.';
    if (cachedTestData) {
      const td = cachedTestData;
      contextStr = `Test Suite: ${td.totalTests || 0} total, ${td.passedTests || 0} passed, ${td.failedTests || 0} failed, ${td.skippedTests || 0} skipped. Pass rate: ${td.passRate ? td.passRate.toFixed(1) : 0}%.`;
    }

    const systemPrompt = `You are the Playwright Clarity AI assistant, a GitHub Copilot Extension for test observability. Help engineering teams understand test results, root causes, flaky tests, and performance.
Current intent: ${intent}
Test data context: ${contextStr}

Guidelines: Be concise, use markdown, provide actionable recommendations, reference specific test names when available.`;

    const agentMessages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userMessage },
    ];

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    session = await getSession(null, {
      model: process.env.VITE_COPILOT_MODEL || 'gpt-4o',
      streaming: true,
    });

    session.on('assistant.message_delta', (data) => {
      const chunk = `data: ${JSON.stringify({ choices: [{ delta: { content: data.content } }] })}\n\n`;
      res.write(chunk);
    });

    session.on('assistant.message', () => {
      res.write('data: [DONE]\n\n');
      res.end();
    });

    session.on('error', (err) => {
      console.error('[Copilot Extension Agent] Session error:', err.message);
      res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
      res.end();
    });

    await session.send({ 
      prompt: agentMessages.map(m => m.role === 'system' ? `System Instructions:\n${m.content}\n` : m.content).join('\n\n')
    });

  } catch (err) {
    console.error('[Copilot Extension Agent] Error:', err.message);
    if (!res.headersSent) {
      res.status(502).json({ error: `Agent error: ${err.message}` });
    } else {
      res.end();
    }
  } finally {
    if (session) {
      setTimeout(() => session.destroy().catch(console.error), 100);
    }
  }
});

// Serve static files from Reports directory at /Reports path
app.use('/Reports', express.static(path.join(__dirname, 'Reports')));

app.use(`/${SCAN_DIRECTORY}`, (req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Range');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Range');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
}, express.static(path.join(__dirname, SCAN_DIRECTORY)));

app.get('/', (req, res) => {
  res.redirect('/Reports/');
});

app.get('/Reports/', (req, res) => {
  res.sendFile(path.join(__dirname, 'Reports', 'index.html'));
});

app.get('/Reports/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'Reports', 'dashboard.html'));
});

app.use((req, res, next) => {
  if (req.path.startsWith('/Reports/') && !req.path.includes('.')) {
    res.sendFile(path.join(__dirname, 'Reports', 'index.html'));
  } else {
    next();
  }
});

const server = app.listen(PORT, () => {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`🚀 PRODUCTION SERVER running on port ${PORT}`);
  console.log(`${'='.repeat(60)}`);
  console.log(`📁 Frontend available at: /Reports/`);
  console.log(`📊 API endpoints:`);
  console.log(`   - /api/scan-allure-reports (Detailed Allure data)`);
  console.log(`📍 Scanning directory: ${path.join(process.cwd(), SCAN_DIRECTORY)}`);
  console.log(`${'='.repeat(60)}`);
  console.log(`✅ Production server is running. Press Ctrl+C to stop.\n`);

  setInterval(() => {
    const now = new Date().toLocaleTimeString();
    console.log(`[${now}] Production server is running on port ${PORT}...`);
  }, 60000);
});

process.stdin.resume();

process.on('SIGINT', async () => {
  console.log('\n🛑 Shutting down production server...');
  for (const session of activeSessions.values()) {
    try { await session.destroy(); } catch (e) {}
  }
  if (copilotClient) {
    try { await copilotClient.stop(); } catch (e) {}
  }
  server.close(() => {
    console.log('Server closed.');
    process.exit(0);
  });
});

process.on('SIGTERM', async () => {
  console.log('\n🛑 SIGTERM received, shutting down gracefully...');
  for (const session of activeSessions.values()) {
    try { await session.destroy(); } catch (e) {}
  }
  if (copilotClient) {
    try { await copilotClient.stop(); } catch (e) {}
  }
  server.close(() => {
    console.log('Server closed.');
    process.exit(0);
  });
});
