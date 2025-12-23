import express from 'express';
import fs from 'fs';
import path from 'path';
import cors from 'cors';
import compression from 'compression';
import { fileURLToPath } from 'url';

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

// Import the Allure reports scanner from the external module
let scanAllureReports;
try {
  const scannerPath = './src/ReportScanner/api/scan-allure-reports.js';
  console.log('Attempting to import scanAllureReports from:', path.resolve(__dirname, scannerPath));
  const module = await import(scannerPath);
  scanAllureReports = module.scanAllureReports;
  console.log('✅ Successfully imported scanAllureReports');
} catch (importError) {
  console.error('⚠️  Failed to import scanAllureReports:', importError.message);
  console.error('Import error stack:', importError.stack);
  scanAllureReports = (req, res) => {
    res.status(503).json({
      success: false,
      error: 'Allure report scanner module not available',
      details: importError.message,
      attemptedPath: path.resolve(__dirname, './src/ReportScanner/api/scan-allure-reports.js')
    });
  };
}


// API endpoint to scan Allure reports with detailed parsing - using the imported function
app.get('/api/scan-allure-reports', (req, res) => {
  // Pass the scan directory information to the imported function
  req.scanDirectory = SCAN_DIRECTORY;
  req.basePath = __dirname;
  scanAllureReports(req, res);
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
