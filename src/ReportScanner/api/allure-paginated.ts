import { Request, Response } from 'express';
import { cacheManager } from '../cache/CacheManager';
import { scanAllureReports } from './scan-allure-reports';

interface PaginationParams {
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  filter?: {
    status?: string;
    project?: string;
    dateFrom?: string;
    dateTo?: string;
  };
}

// Get summary of all reports (lightweight endpoint)
export async function getAllureReportsSummary(req: Request, res: Response) {
  try {
    const forceRefresh = req.query.refresh === 'true';
    const cacheKey = 'allure-reports-summary';
    
    // Check cache first
    if (!forceRefresh) {
      const cached = cacheManager.get(cacheKey);
      if (cached) {
        return res.json(Object.assign({}, cached, { cached: true }));
      }
    }
    
    // Get full data (will use cache if available)
    const fullDataReq = { query: {} } as Request;
    const fullDataRes = {
      json: (data: any) => data,
      status: () => ({ json: (data: any) => data })
    } as any;
    
    await scanAllureReports(fullDataReq, fullDataRes);
    const fullData = fullDataRes.json.mock?.calls?.[0]?.[0] || await getFullData();
    
    if (!fullData || !fullData.success) {
      return res.status(500).json({ success: false, error: 'Failed to get reports' });
    }
    
    // Create summary without test details
    const summary = {
      success: true,
      totalReports: fullData.reports.length,
      reports: fullData.reports.map((report: any) => ({
        projectName: report.projectName,
        folderName: report.folderName,
        date: report.date,
        runIndex: report.runIndex,
        summary: report.summary,
        testCount: report.tests?.length || 0
      })),
      aggregatedSummary: fullData.summary,
      timestamp: new Date().toISOString()
    };
    
    // Cache for 10 minutes
    cacheManager.set(cacheKey, summary, 10 * 60 * 1000);
    
    res.json(summary);
  } catch (error: any) {
    console.error('Error getting reports summary:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

// Get paginated tests for a specific report
export async function getAllureReportTests(req: Request, res: Response) {
  try {
    const { reportId } = req.params;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const status = req.query.status as string;
    const search = req.query.search as string;
    
    const cacheKey = `allure-report-${reportId}-page-${page}-limit-${limit}-status-${status || 'all'}-search-${search || ''}`;
    
    // Check cache
    const cached = cacheManager.get(cacheKey);
    if (cached) {
      return res.json(Object.assign({}, cached, { cached: true }));
    }
    
    // Get full data
    const fullData = await getFullData();
    if (!fullData || !fullData.success) {
      return res.status(500).json({ success: false, error: 'Failed to get report data' });
    }
    
    // Find the specific report
    const report = fullData.reports.find((r: any) => r.folderName === reportId);
    if (!report) {
      return res.status(404).json({ success: false, error: 'Report not found' });
    }
    
    // Filter tests
    let filteredTests = report.tests || [];
    
    if (status && status !== 'all') {
      filteredTests = filteredTests.filter((test: any) => test.status === status);
    }
    
    if (search) {
      const searchLower = search.toLowerCase();
      filteredTests = filteredTests.filter((test: any) => 
        test.name?.toLowerCase().includes(searchLower) ||
        test.fullName?.toLowerCase().includes(searchLower) ||
        test.suite?.toLowerCase().includes(searchLower)
      );
    }
    
    // Paginate
    const totalTests = filteredTests.length;
    const totalPages = Math.ceil(totalTests / limit);
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginatedTests = filteredTests.slice(startIndex, endIndex);
    
    const response = {
      success: true,
      reportId,
      page,
      limit,
      totalTests,
      totalPages,
      tests: paginatedTests,
      summary: report.summary,
      filters: {
        status: status || 'all',
        search: search || ''
      }
    };
    
    // Cache for 5 minutes
    cacheManager.set(cacheKey, response, 5 * 60 * 1000);
    
    res.json(response);
  } catch (error: any) {
    console.error('Error getting report tests:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

// Get aggregated metrics only
export async function getAllureMetrics(req: Request, res: Response) {
  try {
    const forceRefresh = req.query.refresh === 'true';
    const cacheKey = 'allure-metrics';
    
    if (!forceRefresh) {
      const cached = cacheManager.get(cacheKey);
      if (cached) {
        return res.json(Object.assign({}, cached, { cached: true }));
      }
    }
    
    const fullData = await getFullData();
    if (!fullData || !fullData.success) {
      return res.status(500).json({ success: false, error: 'Failed to get metrics' });
    }
    
    // Calculate detailed metrics
    const allTests = fullData.reports.flatMap((r: any) => r.tests || []);
    const avgDuration = allTests.length > 0 
      ? allTests.reduce((sum: number, t: any) => sum + (t.duration || 0), 0) / allTests.length 
      : 0;
    
    const slowestTests = [...allTests]
      .sort((a: any, b: any) => (b.duration || 0) - (a.duration || 0))
      .slice(0, 10);
    
    const failuresByProject = fullData.reports.reduce((acc: any, report: any) => {
      if (!acc[report.projectName]) {
        acc[report.projectName] = { passed: 0, failed: 0, broken: 0, skipped: 0 };
      }
      acc[report.projectName].passed += report.summary.passed;
      acc[report.projectName].failed += report.summary.failed;
      acc[report.projectName].broken += report.summary.broken;
      acc[report.projectName].skipped += report.summary.skipped;
      return acc;
    }, {});
    
    const metrics = {
      success: true,
      summary: fullData.summary,
      avgTestDuration: avgDuration,
      slowestTests: slowestTests.map((t: any) => ({
        name: t.name,
        duration: t.duration,
        project: t.packageName || 'Unknown'
      })),
      failuresByProject,
      reportCount: fullData.reports.length,
      dateRange: {
        earliest: fullData.summary.dateRange?.earliest,
        latest: fullData.summary.dateRange?.latest
      },
      timestamp: new Date().toISOString()
    };
    
    // Cache for 10 minutes
    cacheManager.set(cacheKey, metrics, 10 * 60 * 1000);
    
    res.json(metrics);
  } catch (error: any) {
    console.error('Error getting metrics:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

// Helper function to get full data
async function getFullData(): Promise<any> {
  const cacheKey = 'allure-reports-all';
  const cached = cacheManager.get(cacheKey);
  
  if (cached) {
    return cached;
  }
  
  // If not cached, trigger a scan
  const req = { query: {} } as Request;
  const res = {
    json: (data: any) => data,
    status: () => ({ json: (data: any) => data })
  } as any;
  
  await scanAllureReports(req, res);
  
  // Get from cache after scan
  return cacheManager.get(cacheKey);
}