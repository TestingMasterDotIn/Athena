import React, { memo, useMemo, useCallback, useState, useRef, useEffect } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { TestBehavior } from '@/types/behaviors';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Clock, CheckCircle, XCircle, AlertCircle, SkipForward } from 'lucide-react';
import { cn } from '@/lib/utils';

interface VirtualTestListProps {
  tests: TestBehavior[];
  height?: number;
  itemHeight?: number;
  onTestClick?: (test: TestBehavior) => void;
  searchQuery?: string;
  statusFilter?: string;
}

// Memoized test row component
const TestRow = memo<{ 
  test: TestBehavior; 
  onClick?: (test: TestBehavior) => void;
  isHighlighted?: boolean;
}>(({ test, onClick, isHighlighted }) => {
  const statusIcon = useMemo(() => {
    switch (test.status) {
      case 'passed':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case 'failed':
        return <XCircle className="h-4 w-4 text-red-500" />;
      case 'broken':
        return <AlertCircle className="h-4 w-4 text-orange-500" />;
      case 'skipped':
        return <SkipForward className="h-4 w-4 text-gray-400" />;
      default:
        return null;
    }
  }, [test.status]);

  const duration = useMemo(() => {
    if (!test.duration) return 'N/A';
    if (test.duration < 1000) return `${test.duration}ms`;
    if (test.duration < 60000) return `${(test.duration / 1000).toFixed(2)}s`;
    return `${(test.duration / 60000).toFixed(2)}m`;
  }, [test.duration]);

  const handleClick = useCallback(() => {
    if (onClick) onClick(test);
  }, [onClick, test]);

  return (
    <div
      className={cn(
        "flex items-center justify-between p-3 border-b hover:bg-muted/50 cursor-pointer transition-colors",
        isHighlighted && "bg-yellow-50 dark:bg-yellow-900/20"
      )}
      onClick={handleClick}
    >
      <div className="flex items-center gap-3 flex-1 min-w-0">
        {statusIcon}
        <div className="flex-1 min-w-0">
          <p className="font-medium text-sm truncate">{test.name}</p>
          <p className="text-xs text-muted-foreground truncate">{test.suiteName || test.packageName}</p>
        </div>
      </div>
      
      <div className="flex items-center gap-2">
        <Badge variant={test.status === 'passed' ? 'default' : test.status === 'failed' ? 'destructive' : 'secondary'}>
          {test.status}
        </Badge>
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <Clock className="h-3 w-3" />
          {duration}
        </div>
      </div>
    </div>
  );
}, (prevProps, nextProps) => {
  // Custom comparison for better performance
  return (
    prevProps.test.uid === nextProps.test.uid &&
    prevProps.test.status === nextProps.test.status &&
    prevProps.isHighlighted === nextProps.isHighlighted
  );
});

TestRow.displayName = 'TestRow';

export const VirtualTestList: React.FC<VirtualTestListProps> = memo(({
  tests,
  height = 600,
  itemHeight = 72,
  onTestClick,
  searchQuery,
  statusFilter
}) => {
  const parentRef = useRef<HTMLDivElement>(null);
  const [highlightedIndices, setHighlightedIndices] = useState<Set<number>>(new Set());

  // Filter tests based on search and status
  const filteredTests = useMemo(() => {
    let filtered = [...tests];

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      const indices = new Set<number>();
      
      filtered = filtered.filter((test, index) => {
        const matches = 
          test.name?.toLowerCase().includes(query) ||
          test.fullName?.toLowerCase().includes(query) ||
          test.suiteName?.toLowerCase().includes(query) ||
          test.packageName?.toLowerCase().includes(query);
        
        if (matches && searchQuery.length > 2) {
          indices.add(index);
        }
        return matches;
      });
      
      setHighlightedIndices(indices);
    }

    if (statusFilter && statusFilter !== 'all') {
      filtered = filtered.filter(test => test.status === statusFilter);
    }

    return filtered;
  }, [tests, searchQuery, statusFilter]);

  // Virtual list configuration
  const virtualizer = useVirtualizer({
    count: filteredTests.length,
    getScrollElement: () => parentRef.current,
    estimateSize: useCallback(() => itemHeight, [itemHeight]),
    overscan: 5, // Render 5 items outside of view for smoother scrolling
    getItemKey: useCallback((index: number) => filteredTests[index]?.uid || `test-${index}`, [filteredTests])
  });

  const items = virtualizer.getVirtualItems();

  // Scroll to top when filters change
  useEffect(() => {
    virtualizer.scrollToIndex(0, { align: 'start' });
  }, [searchQuery, statusFilter]);

  return (
    <Card className="overflow-hidden">
      <div className="p-4 border-b">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Test Results</h3>
          <Badge variant="outline">
            {filteredTests.length} tests
          </Badge>
        </div>
      </div>

      <div
        ref={parentRef}
        className="overflow-auto"
        style={{ height }}
      >
        <div
          style={{
            height: `${virtualizer.getTotalSize()}px`,
            width: '100%',
            position: 'relative'
          }}
        >
          {items.map((virtualRow) => {
            const test = filteredTests[virtualRow.index];
            if (!test) return null;

            return (
              <div
                key={virtualRow.key}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: `${virtualRow.size}px`,
                  transform: `translateY(${virtualRow.start}px)`
                }}
              >
                <TestRow
                  test={test}
                  onClick={onTestClick}
                  isHighlighted={highlightedIndices.has(virtualRow.index)}
                />
              </div>
            );
          })}
        </div>
      </div>

      {filteredTests.length === 0 && (
        <div className="p-8 text-center text-muted-foreground">
          <p>No tests found matching your filters</p>
        </div>
      )}
    </Card>
  );
});

VirtualTestList.displayName = 'VirtualTestList';

// Export a lazy-loaded version for code splitting
export const LazyVirtualTestList = React.lazy(() => 
  Promise.resolve({ default: VirtualTestList })
);