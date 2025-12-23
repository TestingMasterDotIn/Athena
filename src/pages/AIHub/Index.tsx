import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Brain, 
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
  ChevronDown
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ThemeToggle } from '@/components/ThemeToggle';
import AnimatedAISvg from '@/components/AnimatedAISvg';
import { GlowingCard } from '@/components/ReactBitsAnimations';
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

  const handleSendMessage = async (content: string = inputValue) => {
    if (!content.trim()) return;

    // Check if we have API key configured for real AI integration
    const configuredProviders = aiServiceRef.current.getConfiguredProviders();
    const useRealAI = configuredProviders.includes(apiProvider);
    
    if (!useRealAI) {
      const errorMessage = `Please configure ${apiProvider} API key in settings`;
      console.error('No API key configured for provider:', apiProvider);
      
      const errorResponse: Message = {
        id: Date.now().toString() + '-error',
        type: 'assistant',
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
      
      if (useRealAI) {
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


  // Check for real AI availability
  const configuredProviders = aiServiceRef.current.getConfiguredProviders();
  const hasRealAI = configuredProviders.includes(apiProvider);
  const hasApiKey = hasRealAI; // For backward compatibility with UI checks

  return (
    <>
      <style>{`
        .custom-scrollbar {
          scrollbar-width: thin;
          scrollbar-color: rgba(156, 163, 175, 0.6) transparent;
        }
        .custom-scrollbar::-webkit-scrollbar {
          width: 12px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: rgba(0, 0, 0, 0.05);
          border-radius: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(156, 163, 175, 0.6);
          border-radius: 6px;
          border: 2px solid transparent;
          background-clip: content-box;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(156, 163, 175, 0.8);
          background-clip: content-box;
        }
        .dark .custom-scrollbar {
          scrollbar-color: rgba(75, 85, 99, 0.7) transparent;
        }
        .dark .custom-scrollbar::-webkit-scrollbar-track {
          background: rgba(255, 255, 255, 0.05);
        }
        .dark .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(75, 85, 99, 0.7);
          background-clip: content-box;
        }
        .dark .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(75, 85, 99, 0.9);
          background-clip: content-box;
        }
      `}</style>
      {/* AI Hub Banner */}
      <div className="container mx-auto px-6 py-4 relative z-10 max-w-7xl">
        <div className="flex items-center justify-between bg-white/70 dark:bg-slate-900/70 border border-gray-200/50 dark:border-gray-700/30 rounded-2xl backdrop-blur-md px-8 py-4 mb-8">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-emerald-500/10 rounded-2xl">
                <Brain className="h-8 w-8 text-emerald-500" />
              </div>
              <div>
                <h1 className="text-2xl font-light text-gray-900 dark:text-white">
                  AI Hub
                </h1>
                <p className="text-gray-600 dark:text-gray-400">
                  Intelligent Test Analysis Assistant
                </p>
              </div>
            </div>
            
            <Button
              variant="ghost"
              onClick={() => navigate('/AI/settings')}
              className="p-3 hover:bg-white/20 dark:hover:bg-slate-800/60 rounded-2xl backdrop-blur-sm"
              title="AI Settings"
            >
              <Settings className="h-5 w-5" />
            </Button>
          </div>

        <div className="grid lg:grid-cols-4 gap-8 h-[calc(100vh-200px)]">
          {/* Suggested Questions Sidebar */}
          <div className="lg:col-span-1">
            <GlowingCard className="h-full" glowColor="purple">
                <CardHeader className="pb-4">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Sparkles className="h-5 w-5 text-purple-500" />
                    Suggested Questions
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0 px-6 pb-6">
                  <div className="h-[calc(100vh-350px)] overflow-y-auto pr-2 custom-scrollbar">
                    <div className="space-y-3">
                      {suggestedQuestions.map((question, index) => (
                        <div
                          key={index}
                          onClick={() => hasRealAI && handleSendMessage(question.text)}
                          className={`p-4 rounded-2xl border cursor-pointer transition-all duration-300 hover:scale-105 ${
                            hasRealAI
                              ? 'bg-white/60 dark:bg-gray-800/60 hover:bg-white/80 dark:hover:bg-gray-800/80 border-gray-200/50 dark:border-gray-700/50' 
                              : 'bg-gray-100/50 dark:bg-gray-900/50 border-gray-300/30 dark:border-gray-800/30 cursor-not-allowed opacity-60'
                          } backdrop-blur-sm group`}
                        >
                          <div className="flex items-start gap-3">
                            <div className="p-2 bg-purple-500/10 rounded-xl group-hover:bg-purple-500/20 transition-colors">
                              {question.icon}
                            </div>
                            <div className="flex-1">
                              <Badge 
                                variant="secondary" 
                                className="mb-2 text-xs bg-purple-500/10 text-purple-700 dark:text-purple-300"
                              >
                                {question.category}
                              </Badge>
                              <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                                {question.text}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </GlowingCard>
          </div>

          {/* Chat Interface */}
          <div className="lg:col-span-3">
            <GlowingCard className="h-full flex flex-col" glowColor="emerald">
                <CardHeader className="flex-shrink-0 pb-4">
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2 text-xl">
                      <Bot className="h-6 w-6 text-emerald-500" />
                      AI Assistant
                      <Badge variant="secondary" className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                        {apiProvider === 'openai' ? 'OpenAI' : apiProvider === 'anthropic' ? 'Anthropic' : apiProvider === 'gemini' ? 'Gemini' : 'AI'}
                      </Badge>
                    </CardTitle>
                    
                    {hasRealAI && (
                      <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                        <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                        Connected
                      </div>
                    )}
                  </div>
                </CardHeader>

                {/* Messages Area */}
                <CardContent className="flex-1 flex flex-col p-0 px-6 relative">
                  <div 
                    className="flex-1 mb-4 overflow-y-auto pr-2 custom-scrollbar"
                    onScroll={handleScroll}
                    ref={scrollAreaRef}
                    style={{
                      maxHeight: 'calc(100vh - 400px)',
                      minHeight: '400px',
                      scrollbarWidth: 'thin',
                      scrollbarColor: 'rgba(156, 163, 175, 0.6) transparent'
                    }}
                  >
                    <div className="space-y-4 pb-4">
                      {messages.length === 0 && hasRealAI && (
                        <div className="text-center py-12">
                          <AnimatedAISvg size={80} className="mx-auto mb-4 opacity-60" />
                          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                            Welcome to AI Hub
                          </h3>
                          <p className="text-gray-600 dark:text-gray-400 max-w-md mx-auto">
                            Ask me anything about your test observability, failure analysis, or performance insights.
                            Try one of the suggested questions to get started!
                          </p>
                        </div>
                      )}

                      {/* API Key Warning in chat area */}
                      {messages.length === 0 && !hasRealAI && (
                        <div className="text-center py-12">
                            <div className="mx-auto mb-6 w-16 h-16">
                              <div className="flex items-center justify-center p-4 bg-orange-500/10 rounded-full">
                                <AlertTriangle className="h-8 w-8 text-orange-500" />
                              </div>
                            </div>
                            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
                              API Key Required
                            </h3>
                            <p className="text-gray-600 dark:text-gray-400 max-w-md mx-auto mb-6">
                              Please configure your OpenAI, Anthropic, or Gemini API key in settings to start using the AI assistant.
                            </p>
                            <Button 
                              onClick={() => navigate('/AI/settings')}
                              className="bg-orange-500 hover:bg-orange-600 text-white px-6"
                            >
                              Configure Now
                            </Button>
                          </div>
                      )}

                      {messages.map((message) => (
                        <div
                          key={message.id}
                          className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[80%] p-4 rounded-2xl backdrop-blur-sm ${
                              message.type === 'user'
                                ? 'bg-emerald-500 text-white'
                                : 'bg-white/60 dark:bg-gray-800/60 text-gray-900 dark:text-white border border-gray-200/50 dark:border-gray-700/50'
                            }`}
                          >
                            <div className="whitespace-pre-wrap">{message.content}</div>
                            <div className={`text-xs mt-2 ${
                              message.type === 'user' ? 'text-emerald-100' : 'text-gray-500 dark:text-gray-400'
                            }`}>
                              {message.timestamp.toLocaleTimeString()}
                            </div>
                          </div>
                        </div>
                      ))}

                      {isLoading && (
                        <div className="flex justify-start">
                          <div className="bg-white/60 dark:bg-gray-800/60 p-4 rounded-2xl backdrop-blur-sm border border-gray-200/50 dark:border-gray-700/50">
                            <div className="flex items-center gap-2">
                              <div className="flex space-x-1">
                                <div className="w-2 h-2 bg-emerald-500 rounded-full"></div>
                                <div className="w-2 h-2 bg-emerald-500 rounded-full"></div>
                                <div className="w-2 h-2 bg-emerald-500 rounded-full"></div>
                              </div>
                              <span className="text-sm text-gray-600 dark:text-gray-400">AI is thinking...</span>
                            </div>
                          </div>
                        </div>
                      )}
                      
                      <div ref={messagesEndRef} />
                    </div>
                  </div>

                  {/* Input Area */}
                  <div className="pb-6">
                    <div className="flex gap-3">
                      <Input
                        value={inputValue}
                        onChange={(e) => setInputValue(e.target.value)}
                        onKeyPress={handleKeyPress}
                        placeholder={hasRealAI ? "Ask about test failures, performance, or optimization..." : "Configure API key to start chatting..."}
                        disabled={isLoading || (!hasRealAI)}
                        className="flex-1 px-5 py-6 rounded-2xl bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm border-gray-200/50 dark:border-gray-700/50 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                      />
                      <Button
                        onClick={() => handleSendMessage()}
                        disabled={isLoading || !inputValue.trim() || (!hasRealAI)}
                        className="px-6 py-6 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Send className="h-5 w-5" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </GlowingCard>
          </div>
        </div>
      </div>
    </>
  );
};

export default AIHub;