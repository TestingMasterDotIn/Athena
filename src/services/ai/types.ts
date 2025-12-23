export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCost: number;
}

export interface AIMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  toolCalls?: any[];
  toolCallId?: string;
}

export interface AICompletionOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  topP?: number;
  frequencyPenalty?: number;
  presencePenalty?: number;
  stopSequences?: string[];
  tools?: any[];
  tool_choice?: any;
  [key: string]: any; // Allow index signature
}

export interface AIResponse {
  content: string;
  tokenUsage?: TokenUsage;
  finishReason?: string;
  model?: string;
  toolCalls?: any[];
}

export interface AIProvider {
  name: string;

  complete(
    messages: AIMessage[],
    options?: AICompletionOptions
  ): Promise<AIResponse>;

  validateApiKey(): Promise<boolean>;

  getModels(): Promise<string[]>;

  estimateCost(tokens: number, model?: string): number;
}

export interface CachedResponse {
  response: AIResponse;
  timestamp: number;
  cacheKey: string;
}

export interface RateLimitConfig {
  maxRequestsPerMinute: number;
  maxTokensPerMinute: number;
  maxTokensPerDay: number;
}

export interface SecurityConfig {
  encryptionKey?: string;
  allowedDomains?: string[];
  maxPromptLength?: number;
  contentFilters?: string[];
}

export interface AIServiceConfig {
  provider: string;
  apiKey: string;
  modelName?: string;
  cacheEnabled?: boolean;
  cacheTTL?: number; // in seconds
  rateLimiting?: RateLimitConfig;
  security?: SecurityConfig;
  retryConfig?: {
    maxRetries: number;
    initialDelay: number;
    maxDelay: number;
    backoffMultiplier: number;
  };
}