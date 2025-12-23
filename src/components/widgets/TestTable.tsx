
import React, { useState, useMemo } from 'react';
import { TestBehavior, CategoriesData } from '../../types/behaviors';
import { formatDuration } from '../../utils/parseBehaviors';
import { ChevronDown, ChevronUp, AlertTriangle, Clock, Calendar } from 'lucide-react';
import ErrorDetailsModal from './ErrorDetailsModal';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface TestTableProps {
  tests: TestBehavior[];
  categories?: CategoriesData;
}

type SortField = 'name' | 'status' | 'duration' | 'start';
type SortDirection = 'asc' | 'desc';

const TestTable: React.FC<TestTableProps> = ({ tests, categories }) => {
  const [sortField, setSortField] = useState<SortField>('start');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [selectedTest, setSelectedTest] = useState<TestBehavior | null>(null);

  const sortedTests = useMemo(() => {
    const sorted = [...tests];
    sorted.sort((a, b) => {
      let aValue: string | number;
      let bValue: string | number;

      switch (sortField) {
        case 'name':
          aValue = a.name.toLowerCase();
          bValue = b.name.toLowerCase();
          break;
        case 'status':
          aValue = a.status;
          bValue = b.status;
          break;
        case 'duration':
          aValue = a.duration || 0;
          bValue = b.duration || 0;
          break;
        case 'start':
          aValue = a.time?.start || 0;
          bValue = b.time?.start || 0;
          break;
        default:
          return 0;
      }

      if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });

    return sorted;
  }, [tests, sortField, sortDirection]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const handleTestClick = (test: TestBehavior) => {
    if (test.status === 'failed' || test.status === 'broken') {
      setSelectedTest(test);
    }
  };

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case 'passed': return 'default'; // We'll override color with className
      case 'failed': return 'destructive';
      case 'broken': return 'destructive'; // Or warning if available
      case 'skipped': return 'secondary';
      default: return 'outline';
    }
  };

  const getStatusColorClass = (status: string) => {
    switch (status) {
      case 'passed': return 'bg-emerald-500 hover:bg-emerald-600 border-transparent text-white';
      case 'failed': return 'bg-rose-500 hover:bg-rose-600 border-transparent text-white';
      case 'broken': return 'bg-amber-500 hover:bg-amber-600 border-transparent text-white';
      case 'skipped': return 'bg-slate-200 hover:bg-slate-300 text-slate-700 dark:bg-slate-800 dark:text-slate-300';
      default: return '';
    }
  };

  const SortIcon: React.FC<{ field: SortField }> = ({ field }) => {
    if (sortField !== field) return <ChevronDown className="h-3 w-3 opacity-0" />;
    return sortDirection === 'asc' ?
      <ChevronUp className="h-3 w-3" /> :
      <ChevronDown className="h-3 w-3" />;
  };

  return (
    <div className="space-y-4">
      <div className="rounded-md border border-slate-200 dark:border-slate-800 overflow-hidden">
        <Table>
          <TableHeader className="bg-slate-50 dark:bg-slate-900/50">
            <TableRow>
              <TableHead
                onClick={() => handleSort('name')}
                className="cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors w-[40%]"
              >
                <div className="flex items-center gap-2">
                  Test Name
                  <SortIcon field="name" />
                </div>
              </TableHead>
              <TableHead
                onClick={() => handleSort('status')}
                className="cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors w-[15%]"
              >
                <div className="flex items-center gap-2">
                  Status
                  <SortIcon field="status" />
                </div>
              </TableHead>
              <TableHead
                onClick={() => handleSort('duration')}
                className="cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors w-[15%]"
              >
                <div className="flex items-center gap-2">
                  Duration
                  <SortIcon field="duration" />
                </div>
              </TableHead>
              <TableHead
                onClick={() => handleSort('start')}
                className="cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors w-[15%]"
              >
                <div className="flex items-center gap-2">
                  Time
                  <SortIcon field="start" />
                </div>
              </TableHead>
              <TableHead className="w-[15%]">
                Parameters
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedTests.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                  No tests found.
                </TableCell>
              </TableRow>
            ) : (
              sortedTests.map((test, index) => (
                <TableRow
                  key={index}
                  className={cn(
                    "group transition-colors",
                    (test.status === 'failed' || test.status === 'broken') && "cursor-pointer hover:bg-rose-50/50 dark:hover:bg-rose-900/10"
                  )}
                  onClick={() => handleTestClick(test)}
                >
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2 max-w-[400px]">
                      <span className="truncate" title={test.name}>{test.name}</span>
                      {(test.status === 'failed' || test.status === 'broken') && (
                        <AlertTriangle className="h-4 w-4 text-rose-500 flex-shrink-0 animate-pulse" />
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={cn("capitalize font-medium shadow-sm", getStatusColorClass(test.status))}
                    >
                      {test.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                      <Clock className="h-3.5 w-3.5" />
                      <span className="font-mono text-xs">{formatDuration(test.duration || 0)}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                      <Calendar className="h-3.5 w-3.5" />
                      <span className="text-xs whitespace-nowrap">
                        {test.time?.start ? new Date(test.time.start).toLocaleString(undefined, {
                          month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
                        }) : 'N/A'}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    {test.parameters && test.parameters.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {test.parameters.slice(0, 2).map((param, i) => (
                          <Badge
                            key={i}
                            variant="secondary"
                            className="text-[10px] px-1.5 py-0 h-5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700"
                            title={`${param.name}: ${param.value}`}
                          >
                            {param.name}: {param.value}
                          </Badge>
                        ))}
                        {test.parameters.length > 2 && (
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5">
                            +{test.parameters.length - 2}
                          </Badge>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-muted-foreground italic">None</span>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Error Details Modal */}
      {selectedTest && (
        <ErrorDetailsModal
          test={selectedTest}
          categories={categories}
          onClose={() => setSelectedTest(null)}
        />
      )}
    </div>
  );
};

export default TestTable;
