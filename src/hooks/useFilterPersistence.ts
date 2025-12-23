import { useEffect, useCallback } from 'react';

interface FilterState {
  projectFilter?: string;
  dateRange?: {
    start: Date | null;
    end: Date | null;
  };
  searchQuery?: string;
  statusFilter?: string;
  [key: string]: any;
}

const STORAGE_KEY = 'observability-hub-filters';
const STORAGE_VERSION = '1.0';

export const useFilterPersistence = () => {
  // Load filters from localStorage
  const loadFilters = useCallback((): FilterState | null => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (!stored) return null;
      
      const parsed = JSON.parse(stored);
      
      // Check version compatibility
      if (parsed.version !== STORAGE_VERSION) {
        localStorage.removeItem(STORAGE_KEY);
        return null;
      }
      
      // Convert date strings back to Date objects
      if (parsed.filters?.dateRange) {
        if (parsed.filters.dateRange.start) {
          parsed.filters.dateRange.start = new Date(parsed.filters.dateRange.start);
        }
        if (parsed.filters.dateRange.end) {
          parsed.filters.dateRange.end = new Date(parsed.filters.dateRange.end);
        }
      }
      
      return parsed.filters;
    } catch (error) {
      console.error('Failed to load filters from localStorage:', error);
      return null;
    }
  }, []);

  // Save filters to localStorage
  const saveFilters = useCallback((filters: FilterState) => {
    try {
      const toStore = {
        version: STORAGE_VERSION,
        timestamp: new Date().toISOString(),
        filters: {
          ...filters,
          // Convert Date objects to strings for storage
          dateRange: filters.dateRange ? {
            start: filters.dateRange.start?.toISOString() || null,
            end: filters.dateRange.end?.toISOString() || null
          } : undefined
        }
      };
      
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toStore));
    } catch (error) {
      console.error('Failed to save filters to localStorage:', error);
    }
  }, []);

  // Clear persisted filters
  const clearPersistedFilters = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      console.error('Failed to clear persisted filters:', error);
    }
  }, []);

  // Auto-save on page unload
  useEffect(() => {
    const handleBeforeUnload = () => {
      // This will be called with current filter state
      // Implementation depends on how you pass the current state
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  return {
    loadFilters,
    saveFilters,
    clearPersistedFilters
  };
};

// Session storage for temporary state (survives page refresh but not tab close)
export const useSessionPersistence = (key: string) => {
  const load = useCallback(() => {
    try {
      const item = sessionStorage.getItem(key);
      return item ? JSON.parse(item) : null;
    } catch {
      return null;
    }
  }, [key]);

  const save = useCallback((value: any) => {
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.error(`Failed to save to session storage:`, error);
    }
  }, [key]);

  const clear = useCallback(() => {
    try {
      sessionStorage.removeItem(key);
    } catch (error) {
      console.error(`Failed to clear session storage:`, error);
    }
  }, [key]);

  return { load, save, clear };
};