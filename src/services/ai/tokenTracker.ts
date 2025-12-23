import { TokenUsage } from './types';

interface SessionUsage {
  sessionId: string;
  startTime: Date;
  totalTokens: number;
  totalCost: number;
  requestCount: number;
  tokenHistory: TokenUsage[];
}

interface UsageStats {
  daily: Map<string, SessionUsage[]>;
  monthly: Map<string, SessionUsage[]>;
  allTime: SessionUsage[];
}

export class TokenTracker {
  private usage: Map<string, SessionUsage>;
  private stats: UsageStats;
  private quotaLimits: {
    dailyTokens?: number;
    monthlyTokens?: number;
    dailyCost?: number;
    monthlyCost?: number;
  };

  constructor(quotaLimits?: {
    dailyTokens?: number;
    monthlyTokens?: number;
    dailyCost?: number;
    monthlyCost?: number;
  }) {
    this.usage = new Map();
    this.stats = {
      daily: new Map(),
      monthly: new Map(),
      allTime: []
    };
    this.quotaLimits = quotaLimits || {};
    this.loadFromStorage();
  }

  trackUsage(sessionId: string, usage: TokenUsage): void {
    const session = this.usage.get(sessionId) || this.createSession(sessionId);
    
    session.totalTokens += usage.totalTokens;
    session.totalCost += usage.estimatedCost;
    session.requestCount++;
    session.tokenHistory.push(usage);

    this.usage.set(sessionId, session);
    this.updateStats(session);
    this.saveToStorage();
    this.checkQuotas(session);
  }

  private createSession(sessionId: string): SessionUsage {
    return {
      sessionId,
      startTime: new Date(),
      totalTokens: 0,
      totalCost: 0,
      requestCount: 0,
      tokenHistory: []
    };
  }

  private updateStats(session: SessionUsage): void {
    const today = new Date().toISOString().split('T')[0];
    const month = new Date().toISOString().substring(0, 7);

    // Update daily stats
    if (!this.stats.daily.has(today)) {
      this.stats.daily.set(today, []);
    }
    const dailySessions = this.stats.daily.get(today)!;
    const existingIndex = dailySessions.findIndex(s => s.sessionId === session.sessionId);
    if (existingIndex >= 0) {
      dailySessions[existingIndex] = session;
    } else {
      dailySessions.push(session);
    }

    // Update monthly stats
    if (!this.stats.monthly.has(month)) {
      this.stats.monthly.set(month, []);
    }
    const monthlySessions = this.stats.monthly.get(month)!;
    const monthlyIndex = monthlySessions.findIndex(s => s.sessionId === session.sessionId);
    if (monthlyIndex >= 0) {
      monthlySessions[monthlyIndex] = session;
    } else {
      monthlySessions.push(session);
    }

    // Update all-time stats
    const allTimeIndex = this.stats.allTime.findIndex(s => s.sessionId === session.sessionId);
    if (allTimeIndex >= 0) {
      this.stats.allTime[allTimeIndex] = session;
    } else {
      this.stats.allTime.push(session);
    }
  }

  private checkQuotas(session: SessionUsage): void {
    const today = new Date().toISOString().split('T')[0];
    const month = new Date().toISOString().substring(0, 7);

    const dailyUsage = this.getDailyUsage(today);
    const monthlyUsage = this.getMonthlyUsage(month);

    const warnings: string[] = [];

    if (this.quotaLimits.dailyTokens && dailyUsage.tokens > this.quotaLimits.dailyTokens) {
      warnings.push(`Daily token limit exceeded: ${dailyUsage.tokens} / ${this.quotaLimits.dailyTokens}`);
    }

    if (this.quotaLimits.monthlyTokens && monthlyUsage.tokens > this.quotaLimits.monthlyTokens) {
      warnings.push(`Monthly token limit exceeded: ${monthlyUsage.tokens} / ${this.quotaLimits.monthlyTokens}`);
    }

    if (this.quotaLimits.dailyCost && dailyUsage.cost > this.quotaLimits.dailyCost) {
      warnings.push(`Daily cost limit exceeded: $${dailyUsage.cost.toFixed(2)} / $${this.quotaLimits.dailyCost}`);
    }

    if (this.quotaLimits.monthlyCost && monthlyUsage.cost > this.quotaLimits.monthlyCost) {
      warnings.push(`Monthly cost limit exceeded: $${monthlyUsage.cost.toFixed(2)} / $${this.quotaLimits.monthlyCost}`);
    }

    if (warnings.length > 0) {
      console.warn('Quota warnings:', warnings);
      // Could emit events or trigger notifications here
    }
  }

  getDailyUsage(date?: string): { tokens: number; cost: number; requests: number } {
    const targetDate = date || new Date().toISOString().split('T')[0];
    const sessions = this.stats.daily.get(targetDate) || [];
    
    return sessions.reduce((acc, session) => ({
      tokens: acc.tokens + session.totalTokens,
      cost: acc.cost + session.totalCost,
      requests: acc.requests + session.requestCount
    }), { tokens: 0, cost: 0, requests: 0 });
  }

  getMonthlyUsage(month?: string): { tokens: number; cost: number; requests: number } {
    const targetMonth = month || new Date().toISOString().substring(0, 7);
    const sessions = this.stats.monthly.get(targetMonth) || [];
    
    return sessions.reduce((acc, session) => ({
      tokens: acc.tokens + session.totalTokens,
      cost: acc.cost + session.totalCost,
      requests: acc.requests + session.requestCount
    }), { tokens: 0, cost: 0, requests: 0 });
  }

  getSessionUsage(sessionId: string): SessionUsage | undefined {
    return this.usage.get(sessionId);
  }

  getAllTimeUsage(): { tokens: number; cost: number; requests: number; sessions: number } {
    return this.stats.allTime.reduce((acc, session) => ({
      tokens: acc.tokens + session.totalTokens,
      cost: acc.cost + session.totalCost,
      requests: acc.requests + session.requestCount,
      sessions: acc.sessions + 1
    }), { tokens: 0, cost: 0, requests: 0, sessions: 0 });
  }

  private saveToStorage(): void {
    try {
      const data = {
        usage: Array.from(this.usage.entries()),
        stats: {
          daily: Array.from(this.stats.daily.entries()),
          monthly: Array.from(this.stats.monthly.entries()),
          allTime: this.stats.allTime
        }
      };
      localStorage.setItem('ai_token_usage', JSON.stringify(data));
    } catch (error) {
      console.error('Failed to save token usage to storage:', error);
    }
  }

  private loadFromStorage(): void {
    try {
      const stored = localStorage.getItem('ai_token_usage');
      if (stored) {
        const data = JSON.parse(stored);
        this.usage = new Map(data.usage);
        this.stats = {
          daily: new Map(data.stats.daily),
          monthly: new Map(data.stats.monthly),
          allTime: data.stats.allTime
        };
      }
    } catch (error) {
      console.error('Failed to load token usage from storage:', error);
    }
  }

  clearUsage(): void {
    this.usage.clear();
    this.stats = {
      daily: new Map(),
      monthly: new Map(),
      allTime: []
    };
    localStorage.removeItem('ai_token_usage');
  }

  exportUsageReport(): string {
    const report = {
      generated: new Date().toISOString(),
      allTime: this.getAllTimeUsage(),
      currentMonth: this.getMonthlyUsage(),
      today: this.getDailyUsage(),
      sessions: Array.from(this.usage.values()).map(s => ({
        sessionId: s.sessionId,
        startTime: s.startTime,
        totalTokens: s.totalTokens,
        totalCost: s.totalCost,
        requestCount: s.requestCount
      }))
    };

    return JSON.stringify(report, null, 2);
  }
}