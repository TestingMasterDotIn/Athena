/**
 * ReportScanner Module
 * Centralized module for all Allure report scanning and processing functionality
 */

// Main API endpoints
export { scanAllureReports } from './api/scan-allure-reports';
export {
  getAllureReportsSummary,
  getAllureReportTests,
  getAllureMetrics
} from './api/allure-paginated';

// Cache management
export { cacheManager } from './cache/CacheManager';

// Background services
export { backgroundProcessor } from './services/BackgroundProcessor';
export { fileWatcherService } from './services/FileWatcherService';
export { parallelProcessor } from './services/ParallelProcessorService';

// Streaming APIs
export {
  streamAllureTests,
  streamReportUpdates,
  streamReportFile
} from './streaming/streamingAPI';

// Middleware
export {
  etagMiddleware,
  conditionalGetMiddleware,
  cacheControlMiddleware
} from './middleware/etagMiddleware';

// Monitoring
export {
  apiMonitoringMiddleware,
  getPerformanceMetrics,
  getAPIMetrics,
  getSystemStatus,
  getHealthCheck
} from './monitoring/performanceMonitor';

// WebSocket
// export { WebSocketServer } from './websocket/websocketServer';