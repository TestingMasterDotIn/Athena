import { AIProvider, AIMessage, AICompletionOptions, AIResponse, TokenUsage } from '../types';

export class OpenAIProvider implements AIProvider {
  name = 'OpenAI';
  private apiKey: string;
  private baseUrl: string;
  private organization?: string;

  constructor(apiKey: string, config?: { baseUrl?: string; organization?: string }) {
    this.apiKey = apiKey;
    this.baseUrl = config?.baseUrl || 'https://api.openai.com/v1';
    this.organization = config?.organization;
  }

  async complete(messages: AIMessage[], options?: AICompletionOptions): Promise<AIResponse> {
    // Debug: Check if API key exists
    if (!this.apiKey) {
      throw new Error('OpenAI API key is not configured');
    }
    
    console.log('OpenAI API Key present:', !!this.apiKey, 'Key prefix:', this.apiKey.substring(0, 7) + '...');
    console.log('Messages being sent to OpenAI:', JSON.stringify(messages, null, 2));
    
    const requestBody = {
      model: options?.model || 'gpt-3.5-turbo',
      messages: messages.map(msg => ({
        role: msg.role,
        content: msg.content
      })),
      temperature: options?.temperature ?? 0.7,
      max_tokens: options?.maxTokens ?? 1000,
      top_p: options?.topP ?? 1,
      frequency_penalty: options?.frequencyPenalty ?? 0,
      presence_penalty: options?.presencePenalty ?? 0,
      stop: options?.stopSequences
    };

    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${this.apiKey}`
    };

    if (this.organization) {
      headers['OpenAI-Organization'] = this.organization;
    }

    console.log('Making OpenAI API request to:', `${this.baseUrl}/chat/completions`);
    console.log('Model:', requestBody.model);
    
    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      const error = await response.json();
      console.error('OpenAI API error response:', error);
      throw new Error(`OpenAI API error: ${error.error?.message || 'Unknown error'}`);
    }

    const data = await response.json();
    const choice = data.choices[0];
    const usage = data.usage;

    const tokenUsage: TokenUsage = {
      promptTokens: usage.prompt_tokens,
      completionTokens: usage.completion_tokens,
      totalTokens: usage.total_tokens,
      estimatedCost: this.estimateCost(usage.total_tokens, options?.model)
    };

    return {
      content: choice.message.content,
      tokenUsage,
      finishReason: choice.finish_reason,
      model: data.model
    };
  }

  async validateApiKey(): Promise<boolean> {
    try {
      console.log('Validating OpenAI API key...');
      const response = await fetch(`${this.baseUrl}/models`, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`
        }
      });
      
      if (!response.ok) {
        console.error('OpenAI API validation failed:', response.status, response.statusText);
      } else {
        console.log('OpenAI API key is valid');
      }
      
      return response.ok;
    } catch (error) {
      console.error('Error validating OpenAI API key:', error);
      return false;
    }
  }

  async getModels(): Promise<string[]> {
    const response = await fetch(`${this.baseUrl}/models`, {
      headers: {
        'Authorization': `Bearer ${this.apiKey}`
      }
    });

    if (!response.ok) {
      throw new Error('Failed to fetch models');
    }

    const data = await response.json();
    return data.data
      .filter((model: { id: string }) => model.id.includes('gpt'))
      .map((model: { id: string }) => model.id);
  }

  estimateCost(tokens: number, model?: string): number {
    // Pricing per 1K tokens (as of 2024)
    const pricing: Record<string, { input: number; output: number }> = {
      'gpt-4-turbo-preview': { input: 0.01, output: 0.03 },
      'gpt-4': { input: 0.03, output: 0.06 },
      'gpt-3.5-turbo': { input: 0.0005, output: 0.0015 },
      'gpt-4o': { input: 0.005, output: 0.015 },
      'gpt-4o-mini': { input: 0.00015, output: 0.0006 }
    };

    const modelPricing = pricing[model || 'gpt-4-turbo-preview'];
    if (!modelPricing) return 0;

    // Rough estimate: assume 60% input, 40% output
    const inputTokens = tokens * 0.6;
    const outputTokens = tokens * 0.4;
    
    return (inputTokens * modelPricing.input + outputTokens * modelPricing.output) / 1000;
  }
}