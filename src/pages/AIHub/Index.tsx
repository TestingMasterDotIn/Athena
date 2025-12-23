import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User,
  Settings,
  Send,
  Sparkles,
  TrendingDown,
  AlertTriangle,
  Clock,
  BarChart3,
  Activity,
  Lightbulb,
  Bot,
  RefreshCw,
  MoreHorizontal,
  FileText,
  AlertCircle,
  Gauge,
  Trash2,
  Download
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { AIService } from '@/services/ai/aiService';
import { AIMessage } from '@/services/ai/types';
import { testDataService } from '@/services/ai/testDataService';
import { contextEnrichmentService } from '@/services/ai/contextEnrichmentService';

interface Message {
  id: string;
  type: 'user' | 'ai';
  content: string;
  timestamp: Date;
}

const AIHub = () => {
  const navigate = useNavigate();
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [apiProvider, setApiProvider] = useState(localStorage.getItem('ai_provider') || 'openai');
  const [isUserScrolledUp, setIsUserScrolledUp] = useState(false);
  const [hasRealAI, setHasRealAI] = useState(false); // Local state for immediate UI updates
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  // AI Service for real API integration
  const aiServiceRef = useRef<AIService>(new AIService({
    cacheTTL: 3600000, // 1 hour cache
    rateLimiting: {
      maxRequestsPerMinute: 30,
      maxTokensPerMinute: 100000,
      maxTokensPerDay: 500000
    }
  }));

  // Check API key status - Memoized for use in effects
  const checkApiKey = useCallback(() => {
    const provider = localStorage.getItem('ai_provider') || 'openai';
    setApiProvider(provider);
    const configuredProviders = aiServiceRef.current.getConfiguredProviders();
    const isConfigured = configuredProviders.includes(provider);
    setHasRealAI(isConfigured);
    return isConfigured;
  }, []);

  // Initial check and focus listener
  useEffect(() => {
    checkApiKey();

    // Re-check when window gains focus (e.g. coming back from Settings tab)
    const handleFocus = () => checkApiKey();
    window.addEventListener('focus', handleFocus);

    return () => window.removeEventListener('focus', handleFocus);
  }, [checkApiKey]);

  // Also re-check when navigating back to this page
  useEffect(() => {
    checkApiKey();
  }, [navigate, checkApiKey]);


  const scrollToBottom = useCallback((force = false) => {
    if (!isUserScrolledUp || force) {
      setTimeout(() => {
        if (scrollAreaRef.current) {
          scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
        }
      }, 50);
    }
  }, [isUserScrolledUp]);

  const handleScroll = (event: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = event.currentTarget;
    const isAtBottom = scrollHeight - scrollTop - clientHeight < 50;
    setIsUserScrolledUp(!isAtBottom);
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // Pre-populated questions for observability failures
  const suggestedQuestions = [
    {
      icon: <TrendingDown className="h-4 w-4" />,
      text: "Show me the top 5 failed tests from the last 24 hours",
      category: "Failures"
    },
    {
      icon: <AlertTriangle className="h-4 w-4" />,
      text: "What are the most common failure patterns in our test suite?",
      category: "Analysis"
    },
    {
      icon: <Clock className="h-4 w-4" />,
      text: "Which tests have the longest execution time?",
      category: "Performance"
    },
    {
      icon: <BarChart3 className="h-4 w-4" />,
      text: "Generate a summary of test trends over the past week",
      category: "Trends"
    },
    {
      icon: <Activity className="h-4 w-4" />,
      text: "Identify flaky tests with inconsistent results",
      category: "Reliability"
    },
    {
      icon: <Lightbulb className="h-4 w-4" />,
      text: "Suggest optimizations for improving test stability",
      category: "Optimization"
    }
  ];

  // Quick Starter Cards for Empty State
  const quickStarters = [
    {
      title: "Analyze Last Run",
      description: "Get a breakdown of the most recent test execution",
      icon: <BarChart3 className="h-5 w-5 text-violet-500" />,
      query: "Analyze the results of the last test run and summarize key issues."
    },
    {
      title: "Debug Failures",
      description: "Investigate why tests are failing",
      icon: <AlertCircle className="h-5 w-5 text-red-500" />,
      query: "Why are the top failing tests failing? Show me the error logs."
    },
    {
      title: "Performance",
      description: "Find slow tests and bottlenecks",
      icon: <Gauge className="h-5 w-5 text-amber-500" />,
      query: "Identify the slowest tests and suggest improvements."
    },
    {
      title: "Summary Report",
      description: "Generate a high-level status report",
      icon: <FileText className="h-5 w-5 text-emerald-500" />,
      query: "Generate a summary report of testing health for the past week."
    }
  ];

  const handleSendMessage = async (content: string = inputValue) => {
    if (!content.trim()) return;

    // Re-verify API key status just in case
    const isConfigured = checkApiKey();

    if (!isConfigured) {
      const errorMessage = `Please configure ${apiProvider} API key in settings`;
      console.error('No API key configured for provider:', apiProvider);

      const errorResponse: Message = {
        id: Date.now().toString() + '-error',
        type: 'ai',
        content: `❌ ${errorMessage}\n\nPlease go to Settings and add your ${apiProvider} API key to use AI features.`,
        timestamp: new Date()
      };

      setMessages(prev => [...prev, errorResponse]);
      setIsLoading(false);
      return;
    }

    const userMessage: Message = {
      id: Date.now().toString(),
      type: 'user',
      content: content.trim(),
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setIsLoading(true);

    // Reset scroll state and scroll to bottom when sending a new message
    setIsUserScrolledUp(false);

    try {
      let responseContent: string;

      if (isConfigured) {
        // Use context enrichment service for intelligent data fetching
        let testDataContext = '';

        try {
          // Analyze query intent
          const queryIntent = contextEnrichmentService.analyzeQueryIntent(content);
          console.log('Query intent analyzed:', queryIntent);

          // Fetch relevant context based on intent
          const context = await contextEnrichmentService.fetchRelevantContext(queryIntent);
          console.log('Context fetched:', context);

          // Format context for AI consumption
          testDataContext = contextEnrichmentService.formatContextForAI(context);
          console.log('Formatted context for AI:', testDataContext);
        } catch (error) {
          console.error('Error fetching test data context:', error);
          // Fallback to basic data fetching
          try {
            const summary = await testDataService.getTestSummary();
            if (summary) {
              testDataContext = `\n\n${testDataService.formatTestDataForAI(summary)}`;
            }
          } catch (fallbackError) {
            console.error('Fallback data fetch also failed:', fallbackError);
            testDataContext = '\n\n(Note: Could not fetch real-time test data)';
          }
        }

        // Use real AI integration with test data context
        // Don't include the current message in the history since we'll add it with context
        const previousMessages = messages.filter(msg => msg !== userMessage);
        const aiMessages: AIMessage[] = previousMessages.slice(-10).map(msg => ({
          role: msg.type === 'user' ? 'user' : 'assistant',
          content: msg.content
        }));

        aiMessages.unshift({
          role: 'system',
          content: `You are an AI assistant specialized in test automation, quality assurance, and test observability. 
          Analyze test results, identify patterns, provide insights about failures, performance issues, and improvement recommendations.
          Focus on being specific, actionable, and data-driven in your responses.
          When actual test data is provided, use it to give accurate, specific insights rather than generic advice.
          
          Data Context:
          ${testDataContext || 'No specific test data available for this query.'}`
        });

        aiMessages.push({
          role: 'user',
          content: content.trim()
        });

        // Load model preference from localStorage
        const modelPreferences = localStorage.getItem('ai_model_preferences');
        let selectedModel = 'gpt-3.5-turbo'; // default
        if (modelPreferences) {
          try {
            const preferences = JSON.parse(modelPreferences);
            selectedModel = preferences[apiProvider] || selectedModel;
          } catch (e) {
            console.error('Error parsing model preferences:', e);
          }
        }

        const response = await aiServiceRef.current.complete(
          aiMessages,
          apiProvider,
          {
            model: selectedModel,
            temperature: 0.7,
            maxTokens: 2000
          }
        );

        responseContent = response.content;
      } else {
        // Use response with real data if no API key configured
        await new Promise(resolve => setTimeout(resolve, 1500));
        responseContent = await generateResponseWithRealData(content);
      }

      const aiResponse: Message = {
        id: (Date.now() + 1).toString(),
        type: 'ai',
        content: responseContent,
        timestamp: new Date()
      };

      setMessages(prev => [...prev, aiResponse]);
    } catch (error) {
      console.error('Error sending message:', error);

      let errorMessage = 'Sorry, I encountered an error. ';
      const errorMsg = error instanceof Error ? error.message : String(error);

      if (errorMsg.includes('Rate limit')) {
        errorMessage += errorMsg;
      } else if (errorMsg.includes('API key')) {
        errorMessage += 'Please check your API configuration in settings.';
      } else {
        errorMessage += 'Please try again or check your settings.';
      }

      const errorResponse: Message = {
        id: (Date.now() + 1).toString(),
        type: 'ai',
        content: errorMessage,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorResponse]);
    } finally {
      setIsLoading(false);
    }
  };

  const generateResponseWithRealData = async (question: string): Promise<string> => {
    // Fetch real test data and format a response
    const lowerQuestion = question.toLowerCase();

    try {
      if (lowerQuestion.includes('top 5 failed') || lowerQuestion.includes('failed tests')) {
        const topFailed = await testDataService.getTopFailedTests(5, 24);
        if (topFailed.length > 0) {
          let response = `Based on actual test execution data from the last 24 hours:\n\n`;
          topFailed.forEach((test, idx) => {
            response += `${idx + 1}. **${test.name}** - Failed ${test.count} times\n`;
            if (test.errorMessage) {
              response += `   Error: ${test.errorMessage}\n`;
            }
            if (test.suite) {
              response += `   Suite: ${test.suite}\n`;
            }
          });

          const patterns = await testDataService.getFailurePatterns();
          if (patterns.length > 0) {
            response += `\n**Root Cause Analysis:**\n`;
            patterns.slice(0, 3).forEach(pattern => {
              response += `- ${pattern.pattern}: ${pattern.percentage.toFixed(1)}%\n`;
            });
          }

          response += `\n**Recommendations:**\n`;
          response += `- Focus on fixing the most frequent failures first\n`;
          response += `- Review error patterns to identify systemic issues\n`;
          response += `- Consider adding retry mechanisms for transient failures`;

          return response;
        }
      }

      if (lowerQuestion.includes('common failure patterns') || lowerQuestion.includes('failure patterns')) {
        const patterns = await testDataService.getFailurePatterns();
        if (patterns.length > 0) {
          let response = `Analysis of actual failure patterns from recent test runs:\n\n**Most Common Patterns:**\n`;
          patterns.forEach((pattern, idx) => {
            response += `${idx + 1}. **${pattern.pattern}** - ${pattern.count} tests (${pattern.percentage.toFixed(1)}%)\n`;
            if (pattern.tests.length > 0) {
              response += `   Examples: ${pattern.tests.slice(0, 2).join(', ')}\n`;
            }
          });

          const trends = await testDataService.getTestTrends(7);
          if (trends.length > 0) {
            const recent = trends[trends.length - 1];
            const previous = trends[Math.max(0, trends.length - 7)];
            response += `\n**Trend Analysis:**\n`;
            if (recent && previous) {
              const failureTrend = ((recent.failedTests - previous.failedTests) / Math.max(1, previous.failedTests)) * 100;
              response += `- Failure rate trend: ${failureTrend > 0 ? '📈' : '📉'} ${Math.abs(failureTrend).toFixed(1)}%\n`;
            }
          }

          response += `\n**Recommended Actions:**\n`;
          response += `- Address ${patterns[0]?.pattern || 'primary failure type'} as top priority\n`;
          response += `- Implement targeted fixes for pattern-specific issues\n`;
          response += `- Set up monitoring for emerging patterns`;

          return response;
        }
      }

      if (lowerQuestion.includes('longest execution') || lowerQuestion.includes('execution time') || lowerQuestion.includes('slowest')) {
        const slowestTests = await testDataService.getSlowestTests(5);
        if (slowestTests.length > 0) {
          let response = `Tests with longest execution times (based on recent data):\n\n`;
          slowestTests.forEach((test, idx) => {
            response += `${idx + 1}. **${test.name}**\n`;
            response += `   - Average: ${(test.avgDuration / 1000).toFixed(2)}s\n`;
            response += `   - Maximum: ${(test.maxDuration / 1000).toFixed(2)}s\n`;
            response += `   - Executions: ${test.executions}\n`;
          });

          const avgDuration = slowestTests.reduce((sum, t) => sum + t.avgDuration, 0) / slowestTests.length;
          response += `\n**Performance Insights:**\n`;
          response += `- Average duration of slow tests: ${(avgDuration / 1000).toFixed(2)}s\n`;
          response += `- Tests exceeding 30s: ${slowestTests.filter(t => t.avgDuration > 30000).length}\n`;

          response += `\n**Optimization Opportunities:**\n`;
          response += `- Consider parallelizing test execution\n`;
          response += `- Review data setup and teardown procedures\n`;
          response += `- Investigate potential for test splitting`;

          return response;
        }
      }

      if (lowerQuestion.includes('flaky') || lowerQuestion.includes('inconsistent')) {
        const flakyTests = await testDataService.getFlakyTests(0.2);
        if (flakyTests.length > 0) {
          let response = `Flaky Test Analysis (based on actual test history):\n\n**High Flakiness Tests:**\n`;
          flakyTests.slice(0, 5).forEach((test, idx) => {
            response += `${idx + 1}. **${test.name}**\n`;
            response += `   - Flakiness: ${test.flakiness.toFixed(1)}%\n`;
            response += `   - Reliability: ${test.reliability}%\n`;
            response += `   - Results: ${test.passCount} passed, ${test.failCount} failed (${test.totalRuns} total)\n`;
          });

          response += `\n**Flakiness Statistics:**\n`;
          response += `- Total flaky tests identified: ${flakyTests.length}\n`;
          response += `- Average flakiness rate: ${(flakyTests.reduce((sum, t) => sum + t.flakiness, 0) / flakyTests.length).toFixed(1)}%\n`;

          response += `\n**Stability Recommendations:**\n`;
          response += `- Add retry logic for the most flaky tests\n`;
          response += `- Investigate timing-related issues\n`;
          response += `- Review test isolation and dependencies`;

          return response;
        }
      }

      // For general questions, provide a summary
      const summary = await testDataService.getTestSummary();
      if (summary && summary.overview) {
        let response = `Test Suite Overview (based on actual data):\n\n`;

        if (summary.metrics) {
          response += `**Key Metrics (Last 24 Hours):**\n`;
          response += `- Total Failures: ${summary.metrics.totalFailures24h}\n`;
          response += `- Unique Failed Tests: ${summary.metrics.uniqueFailures24h}\n`;
          response += `- Average Test Duration: ${(summary.metrics.avgTestDuration / 1000).toFixed(2)}s\n`;
          response += `- Flaky Test Count: ${summary.metrics.flakyTestCount}\n\n`;
        }

        if (summary.overview.topFailedTests?.length > 0) {
          response += `**Top Issues:**\n`;
          summary.overview.topFailedTests.slice(0, 3).forEach((test: any) => {
            response += `- ${test.name}: ${test.count} failures\n`;
          });
        }

        response += `\n**Available Analyses:**\n`;
        response += `- Failed test analysis\n`;
        response += `- Performance bottlenecks\n`;
        response += `- Flaky test detection\n`;
        response += `- Failure pattern recognition\n\n`;
        response += `Ask me for specific insights about any of these areas!`;

        return response;
      }
    } catch (error) {
      console.error('Error fetching real test data:', error);
    }

    // Fallback to generic response if data fetch fails
    return generateMockResponse(question);
  };

  const generateMockResponse = (question: string): string => {
    const lowerQuestion = question.toLowerCase();

    if (lowerQuestion.includes('top 5 failed') || lowerQuestion.includes('failed tests')) {
      return `Based on the latest test execution data, here are the top 5 failed tests:

1. **LoginFlow.spec.ts** - Failed 8 times (Timeout on login button)
2. **CheckoutProcess.spec.ts** - Failed 6 times (Payment gateway timeout)
3. **UserRegistration.spec.ts** - Failed 5 times (Email validation issue)
4. **ProductSearch.spec.ts** - Failed 4 times (Search results loading)
5. **CartManagement.spec.ts** - Failed 3 times (Add to cart functionality)

**Root Causes:**
- Network timeouts: 60%
- Element not found: 25%
- Assertion failures: 15%

**Recommendations:**
- Increase timeout values for network-dependent tests
- Add explicit waits for dynamic elements
- Review test data setup for assertion failures`;
    }

    if (lowerQuestion.includes('common failure patterns') || lowerQuestion.includes('failure patterns')) {
      return `Analysis of failure patterns from the past 30 days:

**Most Common Patterns:**
1. **Timeout Issues (45%)** - Elements not loading within expected time
2. **Selector Issues (30%)** - Elements not found due to DOM changes
3. **Network Failures (15%)** - API calls timing out or returning errors
4. **Data Issues (10%)** - Test data inconsistencies

**Trending Issues:**
- 📈 Timeout failures increased by 20% this week
- 📉 Selector issues decreased by 15% after recent fixes
- ⚠️ New pattern: Mobile viewport failures emerging

**Recommended Actions:**
- Implement dynamic wait strategies
- Update selectors to use more stable attributes
- Add retry mechanisms for network calls`;
    }

    if (lowerQuestion.includes('longest execution') || lowerQuestion.includes('execution time')) {
      return `Tests with longest execution times (last 7 days):

1. **E2EWorkflow.spec.ts** - Avg: 45.2s (Max: 67s)
2. **DataMigration.spec.ts** - Avg: 38.7s (Max: 52s)
3. **FullCheckout.spec.ts** - Avg: 32.1s (Max: 44s)
4. **ReportGeneration.spec.ts** - Avg: 28.9s (Max: 39s)
5. **UserOnboarding.spec.ts** - Avg: 25.3s (Max: 33s)

**Performance Insights:**
- Average test duration: 12.4s
- 15% of tests exceed 30s threshold
- Peak execution times occur during 2-4 PM

**Optimization Opportunities:**
- Parallelize independent operations
- Use test doubles for external dependencies
- Optimize database queries in test setup`;
    }

    if (lowerQuestion.includes('flaky tests') || lowerQuestion.includes('inconsistent results')) {
      return `Flaky Test Analysis (Past 30 days):

**High Flakiness (>20% failure rate):**
1. **SocialLogin.spec.ts** - 34% flaky (Network dependent)
2. **FileUpload.spec.ts** - 28% flaky (File system timing)
3. **RealTimeChat.spec.ts** - 24% flaky (WebSocket connections)

**Medium Flakiness (10-20%):**
- NotificationSystem.spec.ts - 16%
- SearchFilters.spec.ts - 14%
- PaymentFlow.spec.ts - 12%

**Flakiness Trends:**
- 📊 Overall flakiness: 8.2% (target: <5%)
- 📈 Increased during deployment hours
- 🔄 Retry success rate: 78%

**Stability Recommendations:**
- Implement proper wait strategies
- Add environment-specific configurations
- Use test isolation patterns`;
    }

    // Default response for other questions
    return `Thank you for your question about "${question}". 

I'm an AI assistant specialized in test observability and failure analysis. I can help you with:

🔍 **Failure Analysis** - Identify patterns and root causes
📊 **Performance Insights** - Test execution metrics and trends  
🔧 **Optimization Tips** - Improve test reliability and speed
📈 **Trend Analysis** - Historical data and predictions
🎯 **Flaky Test Detection** - Find and fix unreliable tests

To provide more specific insights, I would need access to your actual test data. You can ask me about:
- Failed test analysis
- Performance bottlenecks
- Test stability metrics
- Trend reporting
- Optimization recommendations

Please try one of the suggested questions or ask about a specific aspect of your test observability needs.`;
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };


  return (
    <>
      <style>{`
        .custom-scrollbar {
          scrollbar-width: thin;
          scrollbar-color: rgba(156, 163, 175, 0.5) transparent;
        }
        .custom-scrollbar::-webkit-scrollbar {
          width: 8px; /* Slightly wider for better visibility */
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background-color: rgba(156, 163, 175, 0.5); /* Visible visible thumb */
          border-radius: 4px;
          border: 2px solid transparent;
          background-clip: content-box;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background-color: rgba(156, 163, 175, 0.8);
        }
        .dark .custom-scrollbar {
          scrollbar-color: rgba(113, 113, 122, 0.5) transparent;
        }
        .dark .custom-scrollbar::-webkit-scrollbar-thumb {
          background-color: rgba(113, 113, 122, 0.5);
        }
        .dark .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background-color: rgba(113, 113, 122, 0.8);
        }
      `}</style>

      {/* Spacer for fixed nav */}
      <div className="h-4" />

      <div className="grid lg:grid-cols-12 gap-6 h-[calc(100vh-140px)]">
        {/* Sidebar / Suggestions - Bento Style */}
        <div className="lg:col-span-3 h-full flex flex-col gap-4 min-h-0">
          {/* Simple Header Card */}
          <div className="flex-shrink-0 p-6 rounded-[1.5rem] bg-white/50 dark:bg-zinc-900/50 backdrop-blur-md border border-white/20 dark:border-white/5 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <div className="p-2 bg-zinc-100 dark:bg-zinc-800 rounded-lg">
                <Bot className="h-5 w-5 text-zinc-900 dark:text-zinc-100" />
              </div>
              <Button variant="ghost" size="icon" onClick={() => navigate('/AI/settings')} className="hover:bg-black/5 dark:hover:bg-white/10 rounded-full h-8 w-8">
                <Settings className="h-4 w-4 text-zinc-500" />
              </Button>
            </div>
            <h1 className="text-xl font-semibold text-zinc-900 dark:text-white tracking-tight">AI Assistant</h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 font-medium">Ready to analyze your tests.</p>
          </div>

          {/* Suggestions List */}
          <div className="flex-1 min-h-0 rounded-[1.5rem] bg-white/30 dark:bg-zinc-900/30 backdrop-blur-md border border-white/20 dark:border-white/5 flex flex-col overflow-hidden">
            <div className="flex-shrink-0 p-4 border-b border-white/10 dark:border-white/5 bg-white/10 dark:bg-white/5 backdrop-blur-sm">
              <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider flex items-center gap-2">
                <Sparkles className="h-3 w-3" /> Suggested
              </h3>
            </div>

            <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-2">
              {suggestedQuestions.map((question, index) => (
                <motion.button
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  key={index}
                  onClick={() => hasRealAI && handleSendMessage(question.text)}
                  disabled={!hasRealAI}
                  className={cn(
                    "w-full text-left group relative p-3 rounded-xl border transition-all duration-200",
                    "hover:bg-white/60 dark:hover:bg-zinc-800/60",
                    hasRealAI
                      ? "bg-white/20 dark:bg-zinc-900/40 border-white/30 dark:border-white/5 hover:border-violet-500/30 dark:hover:border-violet-500/30 hover:shadow-md"
                      : "opacity-50 cursor-not-allowed bg-transparent border-transparent"
                  )}
                >
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 text-zinc-400 dark:text-zinc-500 group-hover:text-violet-500 transition-colors">
                      {question.icon}
                    </span>
                    <div className="flex-1 min-w-0">
                      <span className="block text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-0.5">
                        {question.category}
                      </span>
                      <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-snug line-clamp-2 font-medium">
                        {question.text}
                      </p>
                    </div>
                  </div>
                </motion.button>
              ))}
            </div>
          </div>
        </div>

        {/* Chat Interface - Spatial Style */}
        <div className="lg:col-span-9 h-full min-h-0">
          <div className="h-full flex flex-col rounded-[1.5rem] bg-white/40 dark:bg-black/40 backdrop-blur-2xl border border-white/20 dark:border-white/5 shadow-2xl relative overflow-hidden group">

            {/* Minimal Header */}
            <div className="absolute top-0 left-0 right-0 z-20 px-6 py-4 flex items-center justify-between bg-gradient-to-b from-white/80 to-transparent dark:from-black/80 dark:to-transparent pointer-events-none">
              <div className="flex items-center gap-3 pointer-events-auto">
                <div className={cn(
                  "h-2 w-2 rounded-full shadow-[0_0_8px_rgba(16,185,129,0.5)] transition-colors duration-500",
                  hasRealAI ? "bg-emerald-500 animate-pulse" : "bg-amber-500"
                )} />
                <span className="text-sm font-medium text-zinc-600 dark:text-zinc-300 tracking-tight">
                  {!hasRealAI ? "Setup Required" :
                    apiProvider === 'openai' ? 'OpenAI GPT-4' :
                      apiProvider === 'anthropic' ? 'Claude 3 Opus' :
                        apiProvider === 'gemini' ? 'Gemini Pro' : 'AI Assistant'}
                </span>
              </div>
              <div className="pointer-events-auto">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200">
                      <MoreHorizontal className="h-5 w-5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56 rounded-xl border-zinc-200 dark:border-zinc-800 bg-white/80 dark:bg-black/80 backdrop-blur-xl">
                    <DropdownMenuLabel>Chat Options</DropdownMenuLabel>
                    <DropdownMenuSeparator className="bg-zinc-200 dark:bg-zinc-800" />
                    <DropdownMenuItem
                      onClick={() => setMessages([])}
                      className="text-red-600 dark:text-red-400 focus:text-red-600 focus:bg-red-50 dark:focus:bg-red-900/10 cursor-pointer"
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      <span>Clear History</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => {
                        const blob = new Blob([JSON.stringify(messages, null, 2)], { type: 'application/json' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `chat-export-${new Date().toISOString()}.json`;
                        a.click();
                      }}
                      className="cursor-pointer"
                    >
                      <Download className="mr-2 h-4 w-4" />
                      <span>Export Chat</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => navigate('/AI/settings')} className="cursor-pointer">
                      <Settings className="mr-2 h-4 w-4" />
                      <span>Settings</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>

            {/* Messages Area - Spacious */}
            <div className="flex-1 flex flex-col p-0 relative z-0 min-h-0">
              <div
                className="flex-1 overflow-y-auto custom-scrollbar px-6 pt-20 pb-40"
                onScroll={handleScroll}
                ref={scrollAreaRef}
              >
                <div className="space-y-8 max-w-3xl mx-auto min-h-full">
                  {/* Empty State / Welcome State - REPLACED WITH QUICK STARTERS */}
                  {messages.length === 0 && (
                    <div className="flex flex-col items-center justify-center min-h-[60vh] animate-in fade-in slide-in-from-bottom-4 duration-700">
                      <div className="text-center mb-10">
                        <div className="inline-flex items-center justify-center p-3 mb-6 rounded-2xl bg-gradient-to-br from-violet-500/10 to-fuchsia-500/10 border border-violet-500/20 shadow-lg shadow-violet-500/5 backdrop-blur-xl">
                          <Bot className="h-8 w-8 text-violet-500 dark:text-violet-400" />
                        </div>
                        <h2 className="text-3xl font-light text-zinc-900 dark:text-white tracking-tight mb-3">
                          How can I help you today?
                        </h2>
                        <p className="text-zinc-500 dark:text-zinc-400 text-lg max-w-md mx-auto">
                          I can analyze test failures, summarize results, or help you debug complex issues.
                        </p>
                      </div>

                      {/* Quick Starter Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 w-full max-w-2xl px-4">
                        {quickStarters.map((starter, idx) => (
                          <button
                            key={idx}
                            onClick={() => hasRealAI ? handleSendMessage(starter.query) : navigate('/AI/settings')}
                            className="flex items-start gap-4 p-4 text-left rounded-xl bg-white/40 dark:bg-zinc-900/40 hover:bg-white/60 dark:hover:bg-zinc-800/60 border border-white/20 dark:border-white/5 hover:border-violet-500/30 transition-all duration-200 group"
                          >
                            <div className="mt-1 p-2 rounded-lg bg-zinc-50 dark:bg-zinc-800 group-hover:scale-110 transition-transform duration-200">
                              {starter.icon}
                            </div>
                            <div>
                              <h3 className="font-medium text-zinc-900 dark:text-zinc-100 mb-1">{starter.title}</h3>
                              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-snug">{starter.description}</p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {messages.map((message, idx) => (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4, ease: "easeOut" }}
                      key={message.id}
                      className={cn(
                        "flex gap-4",
                        message.type === 'user' ? "justify-end" : "justify-start"
                      )}
                    >
                      {message.type === 'ai' && (
                        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20 mt-1">
                          <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        </div>
                      )}

                      <div
                        className={cn(
                          "max-w-[85%] sm:max-w-[75%] p-4 sm:p-6 shadow-sm",
                          message.type === 'user'
                            ? "bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 rounded-[1.5rem] rounded-tr-md"
                            : "bg-transparent text-zinc-800 dark:text-zinc-200 pl-0 pt-0" // Minimal AI message
                        )}
                      >
                        {message.type === 'user' ? (
                          <div className="whitespace-pre-wrap leading-relaxed text-[15px] font-medium">{message.content}</div>
                        ) : (
                          <div className="space-y-2">
                            <div className="prose prose-sm dark:prose-invert max-w-none leading-relaxed text-[15px]">
                              {/* Using a simple div content for now, ideally markdown rendered */}
                              <div className="whitespace-pre-wrap">{message.content}</div>
                            </div>
                          </div>
                        )}

                        <div className={cn(
                          "text-[10px] mt-2 font-medium opacity-40 uppercase tracking-wider flex items-center gap-1",
                          message.type === 'user' ? "justify-end text-zinc-500" : "text-zinc-400"
                        )}>
                          {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>

                      {message.type === 'user' && (
                        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-zinc-200 dark:bg-zinc-700 flex items-center justify-center mt-1">
                          <User className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
                        </div>
                      )}
                    </motion.div>
                  ))}

                  {isLoading && (
                    <div className="flex gap-4">
                      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20 mt-1">
                        <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      </div>
                      <div className="relative p-4">
                        <div className="flex space-x-1.5 items-center h-full">
                          <motion.div animate={{ scale: [1, 1.2, 1] }} transition={{ repeat: Infinity, duration: 1.5 }} className="w-1.5 h-1.5 bg-emerald-500 rounded-full" />
                          <motion.div animate={{ scale: [1, 1.2, 1] }} transition={{ repeat: Infinity, duration: 1.5, delay: 0.2 }} className="w-1.5 h-1.5 bg-emerald-500 rounded-full" />
                          <motion.div animate={{ scale: [1, 1.2, 1] }} transition={{ repeat: Infinity, duration: 1.5, delay: 0.4 }} className="w-1.5 h-1.5 bg-emerald-500 rounded-full" />
                        </div>
                      </div>
                    </div>
                  )}
                  <div ref={messagesEndRef} />
                </div>
              </div>

              {/* Levitating Input Bar */}
              <div className="absolute bottom-6 left-1/2 transform -translate-x-1/2 w-full max-w-3xl px-6 z-30">
                <div className="relative group">
                  <div className="absolute -inset-0.5 bg-gradient-to-r from-violet-500 to-fuchsia-500 rounded-[2rem] opacity-20 group-hover:opacity-40 blur transition duration-500" />
                  <div className="relative flex items-end gap-2 bg-white/80 dark:bg-zinc-900/80 backdrop-blur-xl rounded-[2rem] border border-white/40 dark:border-white/10 shadow-lg p-2 transition-all duration-300 ring-1 ring-black/5 dark:ring-white/5">
                    <textarea
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      onKeyPress={handleKeyPress}
                      placeholder={hasRealAI ? "Ask a question..." : "Configure API key to chat..."}
                      disabled={isLoading || (!hasRealAI)}
                      className="flex-1 max-h-32 min-h-[48px] py-3 px-5 bg-transparent border-0 focus:ring-0 resize-none text-zinc-900 dark:text-white placeholder-zinc-500 dark:placeholder-zinc-500 text-[15px] font-medium leading-relaxed custom-scrollbar"
                      rows={1}
                    />

                    <Button
                      onClick={() => handleSendMessage()}
                      disabled={isLoading || !inputValue.trim() || (!hasRealAI)}
                      size="icon"
                      className="h-10 w-10 rounded-full mb-1 bg-zinc-900 dark:bg-white hover:bg-zinc-700 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 transition-transform duration-200 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed shadow-md"
                    >
                      {isLoading ? (
                        <RefreshCw className="h-5 w-5 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4 ml-0.5" />
                      )}
                    </Button>
                  </div>
                </div>
                {!hasRealAI && (
                  <div className="text-center mt-2">
                    <span className="text-xs text-amber-500 bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/20">
                      API Key Required. <span className="underline cursor-pointer hover:text-amber-600" onClick={() => navigate('/AI/settings')}>Go to Settings</span>
                    </span>
                  </div>
                )}
              </div>

              {/* Background Texture/Effect inside chat */}
              <div className="absolute inset-0 pointer-events-none opacity-[0.03] dark:opacity-[0.05] bg-[radial-gradient(#a1a1aa_1px,transparent_1px)] [background-size:24px_24px]" />
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default AIHub;