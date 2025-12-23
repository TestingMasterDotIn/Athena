import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FolderOpen, Search, Filter, RefreshCw, AlertCircle, Database, FileQuestion, TrendingUp } from 'lucide-react';

interface EmptyStateProps {
  type: 'no-data' | 'no-results' | 'error' | 'no-project' | 'no-tests' | 'no-failures';
  onAction?: () => void;
  actionLabel?: string;
  customMessage?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ type, onAction, actionLabel, customMessage }) => {
  const configs = {
    'no-data': {
      icon: Database,
      title: 'No Test Data Available',
      message: customMessage || 'Start by loading test data from your Allure reports. Click refresh to scan for available reports.',
      actionLabel: actionLabel || 'Refresh Data',
      iconColor: 'text-blue-500'
    },
    'no-results': {
      icon: Search,
      title: 'No Results Found',
      message: customMessage || 'Try adjusting your filters or search criteria to see more results.',
      actionLabel: actionLabel || 'Clear Filters',
      iconColor: 'text-purple-500'
    },
    'error': {
      icon: AlertCircle,
      title: 'Something Went Wrong',
      message: customMessage || 'We encountered an error while loading your data. Please try again.',
      actionLabel: actionLabel || 'Retry',
      iconColor: 'text-red-500'
    },
    'no-project': {
      icon: FolderOpen,
      title: 'No Projects Found',
      message: customMessage || 'No projects detected in the test data. Make sure your Allure reports contain project information.',
      actionLabel: actionLabel || 'Refresh',
      iconColor: 'text-orange-500'
    },
    'no-tests': {
      icon: FileQuestion,
      title: 'No Tests in Selected Range',
      message: customMessage || 'No tests found for the selected date range or filters. Try expanding your selection.',
      actionLabel: actionLabel || 'Reset Filters',
      iconColor: 'text-yellow-500'
    },
    'no-failures': {
      icon: TrendingUp,
      title: 'Great News! No Failures',
      message: customMessage || 'All tests are passing successfully. Keep up the excellent work!',
      actionLabel: actionLabel || 'View All Tests',
      iconColor: 'text-green-500'
    }
  };

  const config = configs[type];
  const Icon = config.icon;

  return (
    <Card className="backdrop-blur-xl bg-white/50 dark:bg-slate-900/50 border-gray-200/50 dark:border-gray-700/50">
      <CardContent className="flex flex-col items-center justify-center py-12 space-y-4">
        <div className={`w-20 h-20 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center ${config.iconColor}`}>
          <Icon className="h-10 w-10" />
        </div>
        <div className="text-center space-y-2 max-w-md">
          <h3 className="text-xl font-semibold text-gray-900 dark:text-white">
            {config.title}
          </h3>
          <p className="text-gray-600 dark:text-gray-400">
            {config.message}
          </p>
        </div>
        {onAction && (
          <Button onClick={onAction} variant="outline" className="mt-4">
            <RefreshCw className="h-4 w-4 mr-2" />
            {config.actionLabel}
          </Button>
        )}
      </CardContent>
    </Card>
  );
};

export const NoDataPlaceholder: React.FC = () => (
  <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4">
    <div className="relative">
      <div className="w-32 h-32 rounded-full bg-gradient-to-br from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-800 animate-pulse" />
      <div className="absolute inset-0 flex items-center justify-center">
        <Database className="h-16 w-16 text-gray-400 dark:text-gray-600" />
      </div>
    </div>
    <div className="text-center space-y-2">
      <h3 className="text-lg font-medium text-gray-900 dark:text-white">
        Waiting for Data
      </h3>
      <p className="text-sm text-gray-600 dark:text-gray-400 max-w-sm">
        Test data will appear here once loaded
      </p>
    </div>
  </div>
);