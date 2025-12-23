import { useState, useEffect, useCallback, useRef } from 'react';
import { getWebSocketService, RealTimeEvent, RealTimeEventType, TestExecutionData } from '@/services/realtime/websocketService';

interface RealTimeStats {
  activeTests: number;
  completedTests: number;
  failedTests: number;
  passRate: number;
  averageDuration: number;
  testsPerMinute: number;
}

interface UseRealTimeMonitoringOptions {
  autoConnect?: boolean;
  wsUrl?: string;
  onTestComplete?: (data: TestExecutionData) => void;
  onTestStart?: (data: TestExecutionData) => void;
  onAlert?: (alert: any) => void;
}

export const useRealTimeMonitoring = (options: UseRealTimeMonitoringOptions = {}) => {
  const { 
    autoConnect = true, 
    wsUrl = 'ws://localhost:3000/ws',
    onTestComplete,
    onTestStart,
    onAlert
  } = options;

  const [isConnected, setIsConnected] = useState(false);
  const [activeTests, setActiveTests] = useState<Map<string, TestExecutionData>>(new Map());
  const [completedTests, setCompletedTests] = useState<TestExecutionData[]>([]);
  const [stats, setStats] = useState<RealTimeStats>({
    activeTests: 0,
    completedTests: 0,
    failedTests: 0,
    passRate: 0,
    averageDuration: 0,
    testsPerMinute: 0
  });
  const [lastUpdate, setLastUpdate] = useState<number>(Date.now());
  
  const wsService = useRef<ReturnType<typeof getWebSocketService> | null>(null);
  const testStartTimes = useRef<Map<string, number>>(new Map());
  const testRateWindow = useRef<number[]>([]);

  const updateStats = useCallback(() => {
    const failed = completedTests.filter(t => t.status === 'failed').length;
    const passed = completedTests.filter(t => t.status === 'passed').length;
    const total = passed + failed;
    
    const durations = completedTests
      .filter(t => t.duration)
      .map(t => t.duration!);
    
    const avgDuration = durations.length > 0
      ? durations.reduce((a, b) => a + b, 0) / durations.length
      : 0;

    // Calculate tests per minute from rate window
    const now = Date.now();
    const oneMinuteAgo = now - 60000;
    testRateWindow.current = testRateWindow.current.filter(t => t > oneMinuteAgo);
    const testsPerMinute = testRateWindow.current.length;

    setStats({
      activeTests: activeTests.size,
      completedTests: completedTests.length,
      failedTests: failed,
      passRate: total > 0 ? (passed / total) * 100 : 0,
      averageDuration: avgDuration,
      testsPerMinute
    });
  }, [activeTests, completedTests]);

  const handleTestStarted = useCallback((event: RealTimeEvent) => {
    const data = event.data as TestExecutionData;
    setActiveTests(prev => {
      const updated = new Map(prev);
      updated.set(data.testId, data);
      return updated;
    });
    testStartTimes.current.set(data.testId, event.timestamp);
    testRateWindow.current.push(event.timestamp);
    setLastUpdate(Date.now());
    onTestStart?.(data);
    updateStats();
  }, [onTestStart, updateStats]);

  const handleTestCompleted = useCallback((event: RealTimeEvent) => {
    const data = event.data as TestExecutionData;
    
    // Calculate duration if not provided
    if (!data.duration && testStartTimes.current.has(data.testId)) {
      const startTime = testStartTimes.current.get(data.testId)!;
      data.duration = event.timestamp - startTime;
    }
    
    setActiveTests(prev => {
      const updated = new Map(prev);
      updated.delete(data.testId);
      return updated;
    });
    
    setCompletedTests(prev => [...prev, data]);
    testStartTimes.current.delete(data.testId);
    setLastUpdate(Date.now());
    onTestComplete?.(data);
    updateStats();
  }, [onTestComplete, updateStats]);

  const handleAlert = useCallback((event: RealTimeEvent) => {
    onAlert?.(event.data);
  }, [onAlert]);

  const connect = useCallback(() => {
    if (!wsService.current) {
      wsService.current = getWebSocketService({ url: wsUrl });
      
      // Set up event listeners
      wsService.current.on('connected', () => setIsConnected(true));
      wsService.current.on('disconnected', () => setIsConnected(false));
      
      // Subscribe to specific events
      wsService.current.subscribe('test_started', handleTestStarted);
      wsService.current.subscribe('test_completed', handleTestCompleted);
      wsService.current.subscribe('alert_triggered', handleAlert);
    }
    
    wsService.current.connect();
  }, [wsUrl, handleTestStarted, handleTestCompleted, handleAlert]);

  const disconnect = useCallback(() => {
    wsService.current?.disconnect();
  }, []);

  const clearHistory = useCallback(() => {
    setCompletedTests([]);
    setActiveTests(new Map());
    testStartTimes.current.clear();
    testRateWindow.current = [];
    updateStats();
  }, [updateStats]);

  useEffect(() => {
    if (autoConnect) {
      connect();
    }
    
    return () => {
      if (autoConnect) {
        disconnect();
      }
    };
  }, [autoConnect, connect, disconnect]);

  useEffect(() => {
    updateStats();
  }, [activeTests.size, completedTests.length, updateStats]);

  return {
    isConnected,
    activeTests: Array.from(activeTests.values()),
    completedTests,
    stats,
    lastUpdate,
    connect,
    disconnect,
    clearHistory
  };
};

export default useRealTimeMonitoring;