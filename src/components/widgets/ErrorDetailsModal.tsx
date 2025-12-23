import React, { useState } from 'react';
import { TestBehavior, CategoriesData } from '../../types/behaviors';
import { getErrorInfoFromCategories, extractErrorInfo } from '../../utils/parseBehaviors';
import { AlertTriangle, X, Clock, Calendar, Hash, Activity, Terminal, ChevronRight, ChevronDown } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

interface ErrorDetailsModalProps {
  test: TestBehavior;
  categories?: CategoriesData;
  onClose: () => void;
}

const ErrorDetailsModal: React.FC<ErrorDetailsModalProps> = ({ test, categories, onClose }) => {
  const errorInfo = getErrorInfoFromCategories(test, categories);
  const rawErrorInfo = extractErrorInfo(test);

  const [isErrorExpanded, setIsErrorExpanded] = useState(true);
  const [isStackExpanded, setIsStackExpanded] = useState(true);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'passed': return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800';
      case 'failed': return 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400 border-rose-200 dark:border-rose-800';
      case 'broken': return 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 border-amber-200 dark:border-amber-800';
      case 'skipped': return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400 border-slate-200 dark:border-slate-700';
      default: return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400 border-slate-200 dark:border-slate-700';
    }
  };

  return (
    <Dialog open={true} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl h-[85vh] overflow-hidden flex flex-col p-0 gap-0 bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800">
        <DialogHeader className="p-6 pb-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-start gap-4 pr-8">
            <div className={cn("p-2 rounded-lg shrink-0",
              test.status === 'failed' ? "bg-rose-100 dark:bg-rose-900/20" :
                test.status === 'broken' ? "bg-amber-100 dark:bg-amber-900/20" : "bg-slate-100 dark:bg-slate-800"
            )}>
              <AlertTriangle className={cn("h-6 w-6",
                test.status === 'failed' ? "text-rose-600 dark:text-rose-400" :
                  test.status === 'broken' ? "text-amber-600 dark:text-amber-400" : "text-slate-600 dark:text-slate-400"
              )} />
            </div>
            <div className="space-y-1.5">
              <DialogTitle className="text-xl font-semibold leading-none tracking-tight text-slate-900 dark:text-slate-100">
                Test Execution Details
              </DialogTitle>
              <DialogDescription className="text-sm text-slate-500 dark:text-slate-400 font-mono break-all">
                {test.name}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <ScrollArea className="flex-1 p-6">
          <div className="space-y-6">
            {/* Metadata Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="space-y-1">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Status</span>
                <div>
                  <Badge variant="outline" className={cn("capitalize font-medium border", getStatusColor(test.status))}>
                    {test.status}
                  </Badge>
                </div>
              </div>
              <div className="space-y-1">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <Clock className="h-3 w-3" /> Duration
                </span>
                <div className="font-mono text-sm text-slate-900 dark:text-slate-200">
                  {Math.round((test.duration || 0) / 1000)}s
                </div>
              </div>
              <div className="space-y-1">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <Calendar className="h-3 w-3" /> Start Time
                </span>
                <div className="font-mono text-sm text-slate-900 dark:text-slate-200">
                  {test.time?.start ? new Date(test.time.start).toLocaleTimeString() : 'N/A'}
                </div>
              </div>
              <div className="space-y-1">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <Hash className="h-3 w-3" /> UID
                </span>
                <div className="font-mono text-sm text-slate-900 dark:text-slate-200 truncate" title={test.uid}>
                  {test.uid || 'N/A'}
                </div>
              </div>
            </div>

            {/* Parameters */}
            {test.parameters && test.parameters.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-medium text-slate-900 dark:text-slate-200 flex items-center gap-2">
                  <Activity className="h-4 w-4 text-slate-500" />
                  Parameters
                </h4>
                <div className="flex flex-wrap gap-2">
                  {test.parameters.map((param, index) => (
                    <Badge key={index} variant="secondary" className="font-mono text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700">
                      {param.name}: {param.value}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Error Information */}
            {errorInfo && (
              <Card className="border-rose-200 dark:border-rose-900/50 bg-rose-50/50 dark:bg-rose-900/10 shadow-none overflow-hidden transition-all duration-200">
                <div
                  className="flex items-center justify-between p-4 cursor-pointer hover:bg-rose-100/50 dark:hover:bg-rose-900/20 transition-colors"
                  onClick={() => setIsErrorExpanded(!isErrorExpanded)}
                >
                  <CardTitle className="text-sm font-medium text-rose-900 dark:text-rose-200 flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4" />
                    Error Category
                  </CardTitle>
                  {isErrorExpanded ?
                    <ChevronDown className="h-4 w-4 text-rose-500" /> :
                    <ChevronRight className="h-4 w-4 text-rose-500" />
                  }
                </div>

                {isErrorExpanded && (
                  <CardContent className="px-4 pb-4 pt-0 animate-in slide-in-from-top-2 fade-in duration-200">
                    <p className="text-sm text-rose-800 dark:text-rose-300 font-medium">
                      {errorInfo}
                    </p>
                  </CardContent>
                )}
              </Card>
            )}

            {/* Stack Trace */}
            {test.statusDetails?.trace && (
              <div className="space-y-2 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden bg-white dark:bg-slate-950">
                <div
                  className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-900/50 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
                  onClick={() => setIsStackExpanded(!isStackExpanded)}
                >
                  <h4 className="text-sm font-medium text-slate-900 dark:text-slate-200 flex items-center gap-2">
                    <Terminal className="h-4 w-4 text-slate-500" />
                    Stack Trace
                  </h4>
                  {isStackExpanded ?
                    <ChevronDown className="h-4 w-4 text-slate-500" /> :
                    <ChevronRight className="h-4 w-4 text-slate-500" />
                  }
                </div>

                {isStackExpanded && (
                  <div className="p-0 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 animate-in slide-in-from-top-2 fade-in duration-200">
                    <div className="p-4 overflow-x-auto">
                      <pre className="text-xs font-mono text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                        {test.statusDetails.trace}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Empty State */}
            {!errorInfo && !rawErrorInfo && !test.statusDetails?.message && !test.statusDetails?.trace && (
              <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No detailed error information available for this test.
                </p>
                {test.status === 'failed' && (
                  <p className="text-xs text-rose-500 dark:text-rose-400 mt-1">
                    This test failed but no error message or stack trace was captured.
                  </p>
                )}
              </div>
            )}

            {/* Debug Info */}
            <details className="group">
              <summary className="cursor-pointer text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors select-none flex items-center gap-2">
                <span>Debug: Raw Test Data</span>
                <div className="h-px flex-1 bg-slate-100 dark:bg-slate-800 group-open:bg-slate-200 dark:group-open:bg-slate-700 transition-colors" />
              </summary>
              <div className="mt-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 overflow-x-auto">
                <pre className="text-xs font-mono text-slate-600 dark:text-slate-400 whitespace-pre-wrap">
                  {JSON.stringify({
                    uid: test.uid,
                    name: test.name,
                    status: test.status,
                    statusDetails: test.statusDetails,
                    hasCategories: !!categories,
                    categoriesCount: categories?.children?.length || 0,
                    allProperties: Object.keys(test).filter(key =>
                      key.includes('error') ||
                      key.includes('message') ||
                      key.includes('trace') ||
                      key.includes('failure') ||
                      key.includes('exception')
                    )
                  }, null, 2)}
                </pre>
              </div>
            </details>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};

export default ErrorDetailsModal;
