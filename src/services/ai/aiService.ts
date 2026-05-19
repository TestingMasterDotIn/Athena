import { AIProviderFactory } from './aiProviderFactory';
import { AIResponseCache } from './cache';
import { TokenTracker } from './tokenTracker';
import { RateLimiter } from './rateLimiter';
import {
  AIServiceConfig,
  AIMessage,
  AICompletionOptions,
  AIResponse,
} from './types';

/**
 * AIService — Simplified orchestrator using Copilot-only provider.
 * No client-side API keys; all requests proxy through the server.
 */
export class AIService {
  private cache: AIResponseCache;
  private tokenTracker: TokenTracker;
  private rateLimiter: RateLimiter;
  private sessionId: string;

  constructor(config?: Partial<AIServiceConfig>) {
    this.cache = new AIResponseCache(config?.cacheTTL);
    this.tokenTracker = new TokenTracker(config?.rateLimiting);
    this.rateLimiter = new RateLimiter(config?.rateLimiting);
    this.sessionId = `session-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  }

  async complete(
    messages: AIMessage[],
    options?: AICompletionOptions,
    useCache: boolean = true
  ): Promise<AIResponse> {
    await this.rateLimiter.checkLimit('copilot');
    const provider = AIProviderFactory.getProvider();

    const apiCall = async () => {
      const response = await provider.complete(messages, options);

      if (response.tokenUsage) {
        this.tokenTracker.trackUsage(this.sessionId, response.tokenUsage);
        this.rateLimiter.recordUsage('copilot', response.tokenUsage.totalTokens);
      }

      return response;
    };

    if (useCache) {
      return await this.cache.getCachedOrFetch(messages, options, apiCall);
    }
    return await apiCall();
  }

  async validateConnection(): Promise<boolean> {
    try {
      const provider = AIProviderFactory.getProvider();
      return await provider.validateApiKey();
    } catch {
      return false;
    }
  }

  async getAvailableModels(): Promise<string[]> {
    const provider = AIProviderFactory.getProvider();
    return await provider.getModels();
  }

  getTokenUsage() {
    return {
      session: this.tokenTracker.getSessionUsage(this.sessionId),
      daily: this.tokenTracker.getDailyUsage(),
      monthly: this.tokenTracker.getMonthlyUsage(),
      allTime: this.tokenTracker.getAllTimeUsage(),
    };
  }

  getCacheStats() {
    return this.cache.getStats();
  }

  clearCache(): void {
    this.cache.clear();
  }

  exportUsageReport(): string {
    return this.tokenTracker.exportUsageReport();
  }
}