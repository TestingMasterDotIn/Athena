import express from 'express';
import fs from 'fs';
import path from 'path';
import cors from 'cors';
import compression from 'compression';
import { fileURLToPath } from 'url';
import { scanAllureReports } from './src/ReportScanner/api/scan-allure-reports.js';


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const SCAN_DIRECTORY = process.env.SCAN_DIRECTORY || '../AutomationReports'; // Directory name to scan for reports (can be relative path like ../AutomationReports)

app.use(cors());
app.use(compression()); // Enable gzip compression
app.use(express.json());

// Log incoming requests
app.use((req, res, next) => {
  const now = new Date().toLocaleTimeString();
  console.log(`[${now}] ${req.method} ${req.path}`);
  next();
});

// Import the new Allure reports scanner and optimized endpoints



// API endpoint to fetch test source code
app.get('/api/test-source', (req, res) => {
  try {
    const { fileName } = req.query;

    if (!fileName) {
      return res.status(400).json({ success: false, error: 'fileName parameter is required' });
    }

    // For demo purposes, we default to the local 'tests' directory
    // In production, this should be configurable or mapped from the project name
    const TEST_SOURCE_ROOT = process.env.TEST_SOURCE_ROOT || './tests';
    const filePath = path.resolve(process.cwd(), TEST_SOURCE_ROOT, fileName);

    // Security check: Ensure we don't traverse out of the allowed directory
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

// API endpoint to scan Allure reports with detailed parsing
app.get('/api/scan-allure-reports', scanAllureReports);

const server = app.listen(PORT, () => {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`🚀 Report scanner server running on http://localhost:${PORT}`);
  console.log(`${'='.repeat(60)}`);
  console.log(`📁 Default scan directory: ${SCAN_DIRECTORY}`);
  console.log(`📍 Resolved scan path: ${path.resolve(process.cwd(), SCAN_DIRECTORY)}`);
  console.log('');
  console.log('📚 Usage examples:');
  console.log(`  Default:           GET /api/scan-reports`);
  console.log(`  Parent directory:  GET /api/scan-reports?scanDirectory=../AutomationReports`);
  console.log(`  Custom path:       GET /api/scan-reports?scanDirectory=../../Reports`);
  console.log(`  Absolute path:     GET /api/scan-reports?scanDirectory=C:/Reports`);
  console.log('');
  console.log('⚠️  Note: Advanced features require TypeScript compilation');
  console.log('   Run: npx tsc -p tsconfig.server.json');
  console.log(`${'='.repeat(60)}`);
  console.log('✅ Server is running. Press Ctrl+C to stop.\n');

  // Log activity periodically to show server is alive
  setInterval(() => {
    const now = new Date().toLocaleTimeString();
    console.log(`[${now}] Server is running on port ${PORT}...`);
  }, 30000); // Log every 30 seconds
});

// Keep the process alive
process.stdin.resume();

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\nShutting down server...');
  process.exit(0);
});
