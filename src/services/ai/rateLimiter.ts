import { RateLimitConfig } from './types';

interface RateLimitWindow {
  startTime: number;
  requestCount: number;
  tokenCount: number;
}

export class RateLimiter {
  private windows: Map<string, RateLimitWindow> = new Map();
  private dailyUsage: Map<string, { tokens: number; date: string }> = new Map();
  private config: RateLimitConfig;

  constructor(config?: Partial<RateLimitConfig>) {
    this.config = {
      maxRequestsPerMinute: config?.maxRequestsPerMinute || 60,
      maxTokensPerMinute: config?.maxTokensPerMinute || 150000,
      maxTokensPerDay: config?.maxTokensPerDay || 1000000
    };
    this.loadDailyUsage();
  }

  async checkLimit(provider: string): Promise<void> {
    const now = Date.now();
    const window = this.getOrCreateWindow(provider, now);
    const dailyUsage = this.getDailyUsage(provider);

    // Check requests per minute
    if (window.requestCount >= this.config.maxRequestsPerMinute) {
      const waitTime = 60000 - (now - window.startTime);
      if (waitTime > 0) {
        throw new Error(`Rate limit exceeded. Please wait ${Math.ceil(waitTime / 1000)} seconds.`);
      }
    }

    // Check tokens per minute
    if (window.tokenCount >= this.config.maxTokensPerMinute) {
      const waitTime = 60000 - (now - window.startTime);
      if (waitTime > 0) {
        throw new Error(`Token rate limit exceeded. Please wait ${Math.ceil(waitTime / 1000)} seconds.`);
      }
    }

    // Check daily token limit
    if (dailyUsage.tokens >= this.config.maxTokensPerDay) {
      throw new Error(`Daily token limit exceeded (${dailyUsage.tokens}/${this.config.maxTokensPerDay})`);
    }

    // Increment request count
    window.requestCount++;
  }

  recordUsage(provider: string, tokens: number): void {
    const now = Date.now();
    const window = this.getOrCreateWindow(provider, now);
    window.tokenCount += tokens;

    // Update daily usage
    const today = new Date().toISOString().split('T')[0];
    const dailyUsage = this.dailyUsage.get(provider) || { tokens: 0, date: today };
    
    if (dailyUsage.date !== today) {
      // Reset for new day
      dailyUsage.tokens = tokens;
      dailyUsage.date = today;
    } else {
      dailyUsage.tokens += tokens;
    }
    
    this.dailyUsage.set(provider, dailyUsage);
    this.saveDailyUsage();
  }

  private getOrCreateWindow(provider: string, now: number): RateLimitWindow {
    let window = this.windows.get(provider);
    
    // Create new window or reset if minute has passed
    if (!window || now - window.startTime >= 60000) {
      window = {
        startTime: now,
        requestCount: 0,
        tokenCount: 0
      };
      this.windows.set(provider, window);
    }
    
    return window;
  }

  private getDailyUsage(provider: string): { tokens: number; date: string } {
    const today = new Date().toISOString().split('T')[0];
    const usage = this.dailyUsage.get(provider);
    
    if (!usage || usage.date !== today) {
      return { tokens: 0, date: today };
    }
    
    return usage;
  }

  private saveDailyUsage(): void {
    try {
      const data = Array.from(this.dailyUsage.entries());
      localStorage.setItem('ai_rate_limit_daily', JSON.stringify(data));
    } catch (error) {
      console.error('Failed to save daily usage:', error);
    }
  }

  private loadDailyUsage(): void {
    try {
      const stored = localStorage.getItem('ai_rate_limit_daily');
      if (stored) {
        const data = JSON.parse(stored);
        this.dailyUsage = new Map(data);
        
        // Clean up old dates
        const today = new Date().toISOString().split('T')[0];
        this.dailyUsage.forEach((usage, provider) => {
          if (usage.date !== today) {
            this.dailyUsage.delete(provider);
          }
        });
      }
    } catch (error) {
      console.error('Failed to load daily usage:', error);
    }
  }

  getRemainingLimits(provider: string): {
    requestsPerMinute: number;
    tokensPerMinute: number;
    tokensPerDay: number;
  } {
    const now = Date.now();
    const window = this.windows.get(provider);
    const dailyUsage = this.getDailyUsage(provider);

    let requestsRemaining = this.config.maxRequestsPerMinute;
    let tokensPerMinuteRemaining = this.config.maxTokensPerMinute;

    if (window && now - window.startTime < 60000) {
      requestsRemaining = Math.max(0, this.config.maxRequestsPerMinute - window.requestCount);
      tokensPerMinuteRemaining = Math.max(0, this.config.maxTokensPerMinute - window.tokenCount);
    }

    return {
      requestsPerMinute: requestsRemaining,
      tokensPerMinute: tokensPerMinuteRemaining,
      tokensPerDay: Math.max(0, this.config.maxTokensPerDay - dailyUsage.tokens)
    };
  }

  reset(provider?: string): void {
    if (provider) {
      this.windows.delete(provider);
      this.dailyUsage.delete(provider);
    } else {
      this.windows.clear();
      this.dailyUsage.clear();
    }
    this.saveDailyUsage();
  }
}