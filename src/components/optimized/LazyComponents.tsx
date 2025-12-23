import React, { Suspense, lazy, ComponentType } from 'react';
import { Loader2 } from 'lucide-react';

// Loading fallback component
export const LoadingFallback: React.FC<{ message?: string }> = ({ message = 'Loading...' }) => (
  <div className="flex items-center justify-center p-8">
    <Loader2 className="h-6 w-6 animate-spin mr-2" />
    <span className="text-muted-foreground">{message}</span>
  </div>
);

// Error boundary for lazy components
interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

export class LazyErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback?: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Lazy component error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback || (
          <div className="p-4 border border-red-300 rounded-lg bg-red-50 dark:bg-red-900/20">
            <h3 className="text-red-800 dark:text-red-200 font-semibold">
              Failed to load component
            </h3>
            <p className="text-red-600 dark:text-red-300 text-sm mt-1">
              {this.state.error?.message || 'Unknown error'}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-2 px-3 py-1 bg-red-600 text-white rounded-md hover:bg-red-700"
            >
              Reload Page
            </button>
          </div>
        )
      );
    }

    return this.props.children;
  }
}

// Wrapper for lazy components with error boundary and suspense
export function withLazyLoading<T extends ComponentType<any>>(
  importFunc: () => Promise<{ default: T }>,
  fallbackMessage?: string
) {
  const LazyComponent = lazy(importFunc);

  return (props: React.ComponentProps<T>) => (
    <LazyErrorBoundary>
      <Suspense fallback={<LoadingFallback message={fallbackMessage} />}>
        <LazyComponent {...props} />
      </Suspense>
    </LazyErrorBoundary>
  );
}

// Lazy loaded components with code splitting
export const LazyDashboard = withLazyLoading(
  () => import(/* webpackChunkName: "dashboard" */ '@/pages/AllureObeserve/Dashboard'),
  'Loading Dashboard...'
);

export const LazyAnalytics = withLazyLoading(
  () => import(/* webpackChunkName: "analytics" */ '@/pages/AllureObeserve/Analytics'),
  'Loading Analytics...'
);

export const LazyTestExplorer = withLazyLoading(
  () => import(/* webpackChunkName: "test-explorer" */ '@/pages/AllureObeserve/TestExplorer'),
  'Loading Test Explorer...'
);

export const LazyHistory = withLazyLoading(
  () => import(/* webpackChunkName: "history" */ '@/pages/AllureObeserve/History'),
  'Loading History...'
);

export const LazyTimeline = withLazyLoading(
  () => import(/* webpackChunkName: "timeline" */ '@/pages/AllureObeserve/Timeline'),
  'Loading Timeline...'
);

export const LazyFailures = withLazyLoading(
  () => import(/* webpackChunkName: "failures" */ '@/pages/AllureObeserve/Failures'),
  'Loading Failures Analysis...'
);

export const LazyFlakyInsights = withLazyLoading(
  () => import(/* webpackChunkName: "flaky" */ '@/pages/AllureObeserve/FlakyInsights'),
  'Loading Flaky Test Insights...'
);

// Lazy load charts
export const LazyTestStatusChart = withLazyLoading(
  () => import(/* webpackChunkName: "charts" */ '@/components/charts/TestStatusChart').then(
    module => ({ default: module.default })
  ),
  'Loading Chart...'
);

export const LazyTimeSeriesChart = withLazyLoading(
  () => import(/* webpackChunkName: "charts" */ '@/components/charts/TestTimeSeriesChart').then(
    module => ({ default: module.default })
  ),
  'Loading Chart...'
);

export const LazyGanttChart = withLazyLoading(
  () => import(/* webpackChunkName: "charts" */ '@/components/charts/TimelineGanttChart').then(
    module => ({ default: module.default })
  ),
  'Loading Timeline...'
);

// Preload component function
export function preloadComponent(
  importFunc: () => Promise<any>
): void {
  // Start loading the component in the background
  importFunc().catch(error => {
    console.warn('Failed to preload component:', error);
  });
}

// Preload critical components on idle
export function preloadCriticalComponents(): void {
  if ('requestIdleCallback' in window) {
    requestIdleCallback(() => {
      // Preload commonly used components
      preloadComponent(() => import('@/pages/AllureObeserve/Dashboard'));
      preloadComponent(() => import('@/components/charts/TestStatusChart'));
    });
  }
}

// Intersection Observer for lazy loading components when visible
export function useLazyLoadOnVisible(
  ref: React.RefObject<HTMLElement>,
  callback: () => void,
  options?: IntersectionObserverInit
) {
  React.useEffect(() => {
    if (!ref.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            callback();
            observer.disconnect();
          }
        });
      },
      {
        rootMargin: '50px',
        ...options
      }
    );

    observer.observe(ref.current);

    return () => observer.disconnect();
  }, [ref, callback, options]);
}

// Component for lazy loading based on viewport visibility
export const LazyLoadOnVisible: React.FC<{
  children: React.ReactNode;
  placeholder?: React.ReactNode;
  rootMargin?: string;
}> = ({ children, placeholder, rootMargin = '50px' }) => {
  const [isVisible, setIsVisible] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  useLazyLoadOnVisible(
    ref,
    () => setIsVisible(true),
    { rootMargin }
  );

  return (
    <div ref={ref}>
      {isVisible ? children : (placeholder || <LoadingFallback />)}
    </div>
  );
};