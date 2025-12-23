import { AIProvider, AIMessage, AICompletionOptions, AIResponse, TokenUsage } from '../types';

export class AnthropicProvider implements AIProvider {
  name = 'Anthropic';
  private apiKey: string;
  private baseUrl: string;

  constructor(apiKey: string, config?: { baseUrl?: string }) {
    this.apiKey = apiKey;
    this.baseUrl = config?.baseUrl || 'https://api.anthropic.com/v1';
  }

  async complete(messages: AIMessage[], options?: AICompletionOptions): Promise<AIResponse> {
    // Convert messages format for Anthropic API
    const systemMessage = messages.find(m => m.role === 'system')?.content || '';
    const conversationMessages = messages.filter(m => m.role !== 'system');

    const requestBody = {
      model: options?.model || 'claude-3-opus-20240229',
      messages: conversationMessages.map(msg => ({
        role: msg.role === 'assistant' ? 'assistant' : 'user',
        content: msg.content
      })),
      system: systemMessage,
      max_tokens: options?.maxTokens ?? 1000,
      temperature: options?.temperature ?? 0.7,
      top_p: options?.topP ?? 1,
      stop_sequences: options?.stopSequences
    };

    const response = await fetch(`${this.baseUrl}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Anthropic API error: ${error.error?.message || 'Unknown error'}`);
    }

    const data = await response.json();

    const tokenUsage: TokenUsage = {
      promptTokens: data.usage?.input_tokens || 0,
      completionTokens: data.usage?.output_tokens || 0,
      totalTokens: (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0),
      estimatedCost: this.estimateCost(
        (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0),
        options?.model
      )
    };

    return {
      content: data.content[0].text,
      tokenUsage,
      finishReason: data.stop_reason,
      model: data.model
    };
  }

  async validateApiKey(): Promise<boolean> {
    try {
      // Make a minimal request to validate the API key
      const response = await fetch(`${this.baseUrl}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
          model: 'claude-3-haiku-20240307',
          messages: [{ role: 'user', content: 'Hi' }],
          max_tokens: 1
        })
      });
      
      // If we get a 401, the key is invalid
      // If we get a 200 or even 429 (rate limit), the key is valid
      return response.status !== 401;
    } catch {
      return false;
    }
  }

  async getModels(): Promise<string[]> {
    // Anthropic doesn't have a models endpoint, return known models
    return [
      'claude-3-opus-20240229',
      'claude-3-sonnet-20240229',
      'claude-3-haiku-20240307',
      'claude-2.1',
      'claude-2.0',
      'claude-instant-1.2'
    ];
  }

  estimateCost(tokens: number, model?: string): number {
    // Pricing per 1K tokens (as of 2024)
    const pricing: Record<string, { input: number; output: number }> = {
      'claude-3-opus-20240229': { input: 0.015, output: 0.075 },
      'claude-3-sonnet-20240229': { input: 0.003, output: 0.015 },
      'claude-3-haiku-20240307': { input: 0.00025, output: 0.00125 },
      'claude-2.1': { input: 0.008, output: 0.024 },
      'claude-2.0': { input: 0.008, output: 0.024 },
      'claude-instant-1.2': { input: 0.0008, output: 0.0024 }
    };

    const modelPricing = pricing[model || 'claude-3-sonnet-20240229'];
    if (!modelPricing) return 0;

    // Rough estimate: assume 60% input, 40% output
    const inputTokens = tokens * 0.6;
    const outputTokens = tokens * 0.4;
    
    return (inputTokens * modelPricing.input + outputTokens * modelPricing.output) / 1000;
  }
}