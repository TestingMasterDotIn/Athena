import express from 'express';
import fs from 'fs';
import path from 'path';
import cors from 'cors';
import compression from 'compression';
import { fileURLToPath } from 'url';
import pwTestResults from './src/Schema/PWTestResults.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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
app.use(express.json());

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
          // Use relative path from SCAN_DIRECTORY as ID part if reasonable, or absolute path
          // Using absolute path for robustness in schema logic
          pwTestResults.addResult(json, subPath);
        } catch (e) {
          console.error(`[PW Scanner] Error reading ${subPath}:`, e);
        }
      });

      // Prune stale entries that are no longer in reportFiles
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

// Serve static files from Reports directory at /Reports path
app.use('/Reports', express.static(path.join(__dirname, 'Reports')));

// Serve static files from scan directory (report folders)
app.use(`/${SCAN_DIRECTORY}`, express.static(path.join(__dirname, SCAN_DIRECTORY)));

// Handle specific routes
app.get('/', (req, res) => {
  res.redirect('/Reports/');
});

app.get('/Reports/', (req, res) => {
  res.sendFile(path.join(__dirname, 'Reports', 'index.html'));
});

app.get('/Reports/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, 'Reports', 'dashboard.html'));
});

// Catch all for other /Reports routes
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

  // Log activity periodically to show server is alive
  setInterval(() => {
    const now = new Date().toLocaleTimeString();
    console.log(`[${now}] Production server is running on port ${PORT}...`);
  }, 60000); // Log every 60 seconds in production
});

// Keep the process alive
process.stdin.resume();

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Shutting down production server...');
  server.close(() => {
    console.log('Server closed.');
    process.exit(0);
  });
});

process.on('SIGTERM', () => {
  console.log('\n🛑 SIGTERM received, shutting down gracefully...');
  server.close(() => {
    console.log('Server closed.');
    process.exit(0);
  });
});
