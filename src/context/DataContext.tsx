
import React, { createContext, useContext, useState, ReactNode, useEffect, useRef } from 'react';
import { TestData, DataSource, TestBehavior } from '../types/behaviors';
import { pwHistoryService } from '@/services/pwHistoryService';

interface DataContextType {
  testData: TestData | null;
  setTestData: (data: TestData | null) => void;
  dataSource: DataSource;
  setDataSource: (source: DataSource) => void;
  filteredTests: TestBehavior[];
  setFilteredTests: (tests: TestBehavior[]) => void;
  dateRange: { start: Date | null; end: Date | null };
  setDateRange: (range: { start: Date | null; end: Date | null }) => void;
  projectFilter: string;
  setProjectFilter: (project: string) => void;
  selectedCategories: string[];
  setSelectedCategories: (categories: string[]) => void;
  isLoading: boolean;
  setIsLoading: (loading: boolean) => void;
  preloadAllureData: () => Promise<void>;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export const useData = () => {
  const context = useContext(DataContext);
  if (context === undefined) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
};

export const useTestData = () => {
  const context = useContext(DataContext);
  if (context === undefined) {
    throw new Error('useTestData must be used within a DataProvider');
  }
  return {
    testData: context.testData,
    loading: context.isLoading,
    setTestData: context.setTestData,
    dataSource: context.dataSource,
    setDataSource: context.setDataSource,
    setIsLoading: context.setIsLoading
  };
};

export const DataProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [testData, setTestData] = useState<TestData | null>(null);
  const [dataSource, setDataSource] = useState<DataSource>({ type: 'local' });
  const [filteredTests, setFilteredTests] = useState<TestBehavior[]>([]);
  const [dateRange, setDateRange] = useState<{ start: Date | null; end: Date | null }>({
    start: null,
    end: null,
  });
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const hasPreloadedRef = useRef(false); // Use ref to track preload status without causing re-renders

  // Function to preload Allure data in background (only for manual calls)
  const preloadAllureData = async () => {
    try {
      console.log('🔄 Manual refresh of Playwright History data...');

      // Don't set loading state for background preload
      const data = await pwHistoryService.refreshAllureData();
      if (data) {
        setTestData(data);
        console.log('✅ Playwright History data refreshed successfully');
      }
    } catch (error) {
      console.warn('⚠️ Manual refresh of Playwright data failed:', error);
      // Don't throw error - this is background loading, user shouldn't be interrupted
    }
  };

  // One-time background loading when DataProvider mounts (app starts)
  useEffect(() => {
    // Only run once using ref to prevent loops
    if (!hasPreloadedRef.current) {
      console.log('🎯 DataProvider mounted - initiating ONE-TIME background data preload');
      hasPreloadedRef.current = true;

      // Delay the preload slightly to allow app to finish initial render
      const timer = setTimeout(async () => {
        try {
          console.log('🚀 Starting ONE-TIME background preload of Playwright History data...');

          const data = await pwHistoryService.refreshAllureData();
          if (data) {
            setTestData(data);
            console.log('✅ ONE-TIME Playwright History data preloaded successfully in background');
          }
        } catch (error) {
          console.warn('⚠️ ONE-TIME background preload of Playwright data failed (non-critical):', error);
        }
      }, 1500); // 1.5 second delay to let the app finish initial loading

      return () => clearTimeout(timer);
    }
  }, []); // Empty dependency array ensures this runs only once

  return (
    <DataContext.Provider
      value={{
        testData,
        setTestData,
        dataSource,
        setDataSource,
        filteredTests,
        setFilteredTests,
        dateRange,
        setDateRange,
        projectFilter,
        setProjectFilter,
        selectedCategories,
        setSelectedCategories,
        isLoading,
        setIsLoading,
        preloadAllureData,
      }}
    >
      {children}
    </DataContext.Provider>
  );
};
