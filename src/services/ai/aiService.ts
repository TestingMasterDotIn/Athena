import { AIProviderFactory } from './aiProviderFactory';
import { AIResponseCache } from './cache';
import { TokenTracker } from './tokenTracker';
import { SecureKeyManager } from './secureKeyManager';
import { RateLimiter } from './rateLimiter';
import {
  AIServiceConfig,
  AIMessage,
  AICompletionOptions,
  AIResponse,
  TokenUsage
} from './types';
import { toolExecutionService, ToolExecutionService } from './toolExecutionService';

export class AIService {
  private cache: AIResponseCache;
  private tokenTracker: TokenTracker;
  private keyManager: SecureKeyManager;
  private rateLimiter: RateLimiter;
  private currentProvider?: string;
  private sessionId: string;

  constructor(config?: Partial<AIServiceConfig>) {
    this.cache = new AIResponseCache(config?.cacheTTL);
    this.tokenTracker = new TokenTracker(config?.rateLimiting);
    this.keyManager = new SecureKeyManager();
    this.rateLimiter = new RateLimiter(config?.rateLimiting);
    this.sessionId = this.generateSessionId();
  }

  private generateSessionId(): string {
    return `session-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  }

  async complete(
    messages: AIMessage[],
    provider: string,
    options?: AICompletionOptions,
    useCache: boolean = true
  ): Promise<AIResponse> {
    // Get API key
    const apiKey = this.keyManager.getKey(provider);
    if (!apiKey) {
      throw new Error(`No API key configured for provider: ${provider}`);
    }

    // Check rate limits
    await this.rateLimiter.checkLimit(provider);

    // Get provider instance
    const providerInstance = AIProviderFactory.getProvider(provider, apiKey, options);
    this.currentProvider = provider;

    // Create API call function
    const apiCall = async () => {
      // If tools are provided, add them to the options
      const completionOptions = { ...options };

      let currentMessages = [...messages];
      let response: AIResponse;
      let toolCallCount = 0;
      const MAX_TOOL_CALLS = 5; // Limit to prevent infinite loops

      do {
        // Initial completion call
        response = await providerInstance.complete(currentMessages, completionOptions);

        // Track token usage for initial response
        if (response.tokenUsage) {
          this.tokenTracker.trackUsage(this.sessionId, response.tokenUsage);
          this.rateLimiter.recordUsage(provider, response.tokenUsage.totalTokens);
        }

        // Add the AI's response to the message history
        if (response.content || response.toolCalls) {
          currentMessages.push({
            role: 'assistant',
            content: response.content,
            toolCalls: response.toolCalls
          });
        }

        // Handle tool calls if present in the response
        if (response.toolCalls && response.toolCalls.length > 0) {
          toolCallCount++;
          if (toolCallCount > MAX_TOOL_CALLS) {
            console.warn(`Max tool call limit (${MAX_TOOL_CALLS}) reached. Aborting tool execution.`);
            break;
          }

          // Execute tools
          const toolOutputs = await toolExecutionService.executeTool(
            response.toolCalls[0].function.name, // Simplified for single tool call MVP
            JSON.parse(response.toolCalls[0].function.arguments)
          );

          // Add tool output to history
          currentMessages.push({
            role: 'tool',
            content: toolOutputs,
            toolCallId: response.toolCalls[0].id
          });

          // Continue the loop to get the final response from the AI
        } else {
          // No tool calls, or max limit reached, break the loop
          break;
        }
      } while (true); // Loop until no more tool calls or max limit reached

      return response;
    };

    // Use cache if enabled
    if (useCache) {
      return await this.cache.getCachedOrFetch(messages, options, apiCall);
    }

    return await apiCall();
  }

  async validateApiKey(provider: string, apiKey?: string): Promise<boolean> {
    const key = apiKey || this.keyManager.getKey(provider);
    if (!key) return false;

    try {
      const providerInstance = AIProviderFactory.getProvider(provider, key);
      return await providerInstance.validateApiKey();
    } catch (error) {
      console.error(`API key validation failed for ${provider}:`, error);
      return false;
    }
  }

  async getAvailableModels(provider: string): Promise<string[]> {
    const apiKey = this.keyManager.getKey(provider);
    if (!apiKey) {
      throw new Error(`No API key configured for provider: ${provider}`);
    }

    const providerInstance = AIProviderFactory.getProvider(provider, apiKey);
    return await providerInstance.getModels();
  }

  setApiKey(provider: string, apiKey: string): void {
    this.keyManager.setKey(provider, apiKey);
  }

  removeApiKey(provider: string): void {
    this.keyManager.removeKey(provider);
  }

  getConfiguredProviders(): string[] {
    return this.keyManager.getConfiguredProviders();
  }

  getTokenUsage(): {
    session: ReturnType<TokenTracker['getSessionUsage']>;
    daily: ReturnType<TokenTracker['getDailyUsage']>;
    monthly: ReturnType<TokenTracker['getMonthlyUsage']>;
    allTime: ReturnType<TokenTracker['getAllTimeUsage']>;
  } {
    return {
      session: this.tokenTracker.getSessionUsage(this.sessionId),
      daily: this.tokenTracker.getDailyUsage(),
      monthly: this.tokenTracker.getMonthlyUsage(),
      allTime: this.tokenTracker.getAllTimeUsage()
    };
  }

  getCacheStats(): { size: number; hits: number; misses: number } {
    return this.cache.getStats();
  }

  clearCache(): void {
    this.cache.clear();
  }

  exportUsageReport(): string {
    return this.tokenTracker.exportUsageReport();
  }

  // Helper method for test observability context
  async analyzeTestResults(
    testData: Record<string, unknown>,
    provider: string = 'openai',
    options?: AICompletionOptions
  ): Promise<AIResponse> {
    const systemPrompt = `You are an AI assistant specialized in test automation and quality assurance. 
    Analyze test results and provide insights about failures, performance issues, and improvement recommendations.
    Focus on: root cause analysis, failure patterns, performance bottlenecks, and actionable recommendations.`;

    const messages: AIMessage[] = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `Analyze the following test results:\n${JSON.stringify(testData, null, 2)}` }
    ];

    return await this.complete(messages, provider, {
      ...options,
      temperature: 0.3, // Lower temperature for more consistent analysis
      maxTokens: 2000
    });
  }

  // Helper method for test generation
  async generateTestCases(
    requirements: string,
    framework: string = 'playwright',
    provider: string = 'openai',
    options?: AICompletionOptions
  ): Promise<AIResponse> {
    const systemPrompt = `You are an expert test automation engineer. Generate comprehensive test cases in ${framework} format.
    Include: positive scenarios, negative scenarios, edge cases, and data-driven tests.
    Format the output as executable test code with proper assertions.`;

    const messages: AIMessage[] = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `Generate test cases for the following requirements:\n${requirements}` }
    ];

    return await this.complete(messages, provider, {
      ...options,
      temperature: 0.5,
      maxTokens: 3000
    });
  }

  // Helper method for failure diagnosis
  async diagnoseFailure(
    errorMessage: string,
    stackTrace: string,
    testCode?: string,
    provider: string = 'openai',
    options?: AICompletionOptions
  ): Promise<AIResponse> {
    const systemPrompt = `You are a test debugging expert. Analyze test failures and provide root cause analysis.
    Consider: error patterns, common issues, environment factors, and timing issues.
    Provide specific, actionable solutions.`;

    const context = {
      error: errorMessage,
      stackTrace,
      testCode: testCode || 'Not provided'
    };

    const messages: AIMessage[] = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: `Diagnose this test failure:\n${JSON.stringify(context, null, 2)}` }
    ];

    return await this.complete(messages, provider, {
      ...options,
      temperature: 0.3,
      maxTokens: 1500
    });
  }
}