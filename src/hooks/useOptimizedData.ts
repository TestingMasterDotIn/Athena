import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import debounce from 'lodash.debounce';
import { TestData, TestBehavior } from '@/types/behaviors';
import { indexedDBService } from '@/services/storage/IndexedDBService';
import { allureObserveService } from '@/services/allureObserveService';

interface UseOptimizedDataOptions {
  enableCache?: boolean;
  cacheKey?: string;
  debounceMs?: number;
  pageSize?: number;
  preloadPages?: number;
}

interface OptimizedDataState {
  data: TestData | null;
  loading: boolean;
  error: string | null;
  isFromCache: boolean;
  cacheAge?: number;
}

interface FilterState {
  search: string;
  status: string;
  project: string;
  dateRange: { start: Date | null; end: Date | null };
}

export function useOptimizedData(options: UseOptimizedDataOptions = {}) {
  const {
    enableCache = true,
    cacheKey = 'allure-data',
    debounceMs = 300,
    pageSize = 50,
    preloadPages = 2
  } = options;

  const [state, setState] = useState<OptimizedDataState>({
    data: null,
    loading: false,
    error: null,
    isFromCache: false
  });

  const [filters, setFilters] = useState<FilterState>({
    search: '',
    status: 'all',
    project: 'all',
    dateRange: { start: null, end: null }
  });

  const [currentPage, setCurrentPage] = useState(1);
  const [loadedTests, setLoadedTests] = useState<TestBehavior[]>([]);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Initialize IndexedDB
  useEffect(() => {
    if (enableCache) {
      indexedDBService.initialize();
    }
  }, [enableCache]);

  // Load data from cache or fetch
  const loadData = useCallback(async (forceRefresh = false) => {
    // Cancel any ongoing request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    abortControllerRef.current = new AbortController();
    
    setState(prev => ({ ...prev, loading: true, error: null }));

    try {
      let data: TestData | null = null;
      let isFromCache = false;

      // Try to load from IndexedDB first
      if (enableCache && !forceRefresh) {
        const cachedData = await indexedDBService.getTestData(cacheKey);
        if (cachedData) {
          data = cachedData;
          isFromCache = true;
          console.log('Loaded data from IndexedDB');
        }
      }

      // If no cached data or force refresh, fetch from server
      if (!data || forceRefresh) {
        data = await allureObserveService.refreshAllureData();
        
        // Save to IndexedDB
        if (enableCache && data) {
          await indexedDBService.saveTestData(cacheKey, data);
        }
      }

      if (abortControllerRef.current.signal.aborted) {
        return;
      }

      setState({
        data,
        loading: false,
        error: null,
        isFromCache
      });

      // Load initial page of tests
      if (data && data.tests.length > 0) {
        setLoadedTests(data.tests.slice(0, pageSize));
      }

    } catch (error: any) {
      if (error.name === 'AbortError') {
        return;
      }
      
      setState(prev => ({
        ...prev,
        loading: false,
        error: error.message || 'Failed to load data'
      }));
    }
  }, [enableCache, cacheKey, pageSize]);

  // Debounced filter function
  const debouncedFilter = useMemo(
    () => debounce((filterState: FilterState, allTests: TestBehavior[]) => {
      let filtered = [...allTests];

      // Apply search filter
      if (filterState.search) {
        const query = filterState.search.toLowerCase();
        filtered = filtered.filter(test =>
          test.name?.toLowerCase().includes(query) ||
          test.fullName?.toLowerCase().includes(query) ||
          test.suiteName?.toLowerCase().includes(query) ||
          test.packageName?.toLowerCase().includes(query)
        );
      }

      // Apply status filter
      if (filterState.status !== 'all') {
        filtered = filtered.filter(test => test.status === filterState.status);
      }

      // Apply project filter
      if (filterState.project !== 'all') {
        filtered = filtered.filter(test => test.packageName === filterState.project);
      }

      // Apply date range filter
      if (filterState.dateRange.start || filterState.dateRange.end) {
        filtered = filtered.filter(test => {
          if (!test.time) return false;
          const testDate = new Date(test.time.start);
          
          if (filterState.dateRange.start && testDate < filterState.dateRange.start) {
            return false;
          }
          if (filterState.dateRange.end && testDate > filterState.dateRange.end) {
            return false;
          }
          return true;
        });
      }

      return filtered;
    }, debounceMs),
    [debounceMs]
  );

  // Filtered tests with memoization
  const filteredTests = useMemo(() => {
    if (!state.data?.tests) return [];
    return debouncedFilter(filters, state.data.tests) || [];
  }, [state.data?.tests, filters, debouncedFilter]);

  // Paginated tests
  const paginatedTests = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    const end = start + pageSize;
    return filteredTests.slice(start, end);
  }, [filteredTests, currentPage, pageSize]);

  // Preload next pages
  useEffect(() => {
    if (!state.data || !preloadPages) return;

    const preloadNextPages = async () => {
      for (let i = 1; i <= preloadPages; i++) {
        const nextPage = currentPage + i;
        const start = (nextPage - 1) * pageSize;
        const end = start + pageSize;
        
        if (start < filteredTests.length) {
          // Preload tests for next pages
          const nextTests = filteredTests.slice(start, end);
          // In a real implementation, you might cache these separately
          console.log(`Preloaded page ${nextPage} with ${nextTests.length} tests`);
        }
      }
    };

    preloadNextPages();
  }, [currentPage, pageSize, preloadPages, filteredTests, state.data]);

  // Aggregated metrics with memoization
  const metrics = useMemo(() => {
    if (!filteredTests.length) return null;

    const total = filteredTests.length;
    const passed = filteredTests.filter(t => t.status === 'passed').length;
    const failed = filteredTests.filter(t => t.status === 'failed').length;
    const broken = filteredTests.filter(t => t.status === 'broken').length;
    const skipped = filteredTests.filter(t => t.status === 'skipped').length;
    
    const totalDuration = filteredTests.reduce((sum, test) => sum + (test.duration || 0), 0);
    const avgDuration = total > 0 ? totalDuration / total : 0;

    const passRate = total > 0 ? (passed / total) * 100 : 0;

    return {
      total,
      passed,
      failed,
      broken,
      skipped,
      totalDuration,
      avgDuration,
      passRate
    };
  }, [filteredTests]);

  // Filter update functions
  const updateSearch = useCallback((search: string) => {
    setFilters(prev => ({ ...prev, search }));
    setCurrentPage(1); // Reset to first page
  }, []);

  const updateStatus = useCallback((status: string) => {
    setFilters(prev => ({ ...prev, status }));
    setCurrentPage(1);
  }, []);

  const updateProject = useCallback((project: string) => {
    setFilters(prev => ({ ...prev, project }));
    setCurrentPage(1);
  }, []);

  const updateDateRange = useCallback((dateRange: { start: Date | null; end: Date | null }) => {
    setFilters(prev => ({ ...prev, dateRange }));
    setCurrentPage(1);
  }, []);

  // Refresh data
  const refresh = useCallback(() => {
    return loadData(true);
  }, [loadData]);

  // Clear cache
  const clearCache = useCallback(async () => {
    if (enableCache) {
      await indexedDBService.clearAll();
      allureObserveService.clearCache();
      console.log('Cache cleared');
    }
  }, [enableCache]);

  // Load data on mount
  useEffect(() => {
    loadData();

    return () => {
      // Cleanup: cancel any ongoing requests
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      debouncedFilter.cancel();
    };
  }, []);

  return {
    // Data
    data: state.data,
    loading: state.loading,
    error: state.error,
    isFromCache: state.isFromCache,
    
    // Filtered and paginated data
    filteredTests,
    paginatedTests,
    totalPages: Math.ceil(filteredTests.length / pageSize),
    currentPage,
    setCurrentPage,
    
    // Metrics
    metrics,
    
    // Filters
    filters,
    updateSearch,
    updateStatus,
    updateProject,
    updateDateRange,
    
    // Actions
    refresh,
    clearCache
  };
}

// Hook for lazy loading report details
export function useLazyReportDetails(reportId: string | null) {
  const [details, setDetails] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!reportId) {
      setDetails(null);
      return;
    }

    const loadDetails = async () => {
      setLoading(true);
      setError(null);

      try {
        // Check IndexedDB first
        let report = await indexedDBService.getReport(reportId);
        
        if (!report) {
          // Load from server
          report = await allureObserveService.loadTestsForReport(reportId);
          
          // Save to IndexedDB
          if (report) {
            await indexedDBService.saveReport(report);
          }
        }

        setDetails(report);
      } catch (err: any) {
        setError(err.message || 'Failed to load report details');
      } finally {
        setLoading(false);
      }
    };

    loadDetails();
  }, [reportId]);

  return { details, loading, error };
}