import { AIProvider, AIMessage, AICompletionOptions, AIResponse, TokenUsage } from '../types';

export class GeminiProvider implements AIProvider {
  name = 'Gemini';
  private apiKey: string;
  private baseUrl: string;

  constructor(apiKey: string, config?: { baseUrl?: string }) {
    this.apiKey = apiKey;
    this.baseUrl = config?.baseUrl || 'https://generativelanguage.googleapis.com/v1beta';
  }

  async complete(messages: AIMessage[], options?: AICompletionOptions): Promise<AIResponse> {
    const model = options?.model || 'gemini-pro';
    
    // Convert messages to Gemini format
    const contents = this.convertMessagesToGeminiFormat(messages);

    const requestBody = {
      contents,
      generationConfig: {
        temperature: options?.temperature ?? 0.7,
        topP: options?.topP ?? 1,
        maxOutputTokens: options?.maxTokens ?? 1000,
        stopSequences: options?.stopSequences
      }
    };

    const response = await fetch(
      `${this.baseUrl}/models/${model}:generateContent?key=${this.apiKey}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestBody)
      }
    );

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Gemini API error: ${error.error?.message || 'Unknown error'}`);
    }

    const data = await response.json();
    const candidate = data.candidates[0];
    
    // Gemini doesn't provide token counts in the same way, estimate them
    const estimatedTokens = this.estimateTokens(candidate.content.parts[0].text);
    
    const tokenUsage: TokenUsage = {
      promptTokens: Math.floor(estimatedTokens * 0.6),
      completionTokens: Math.floor(estimatedTokens * 0.4),
      totalTokens: estimatedTokens,
      estimatedCost: this.estimateCost(estimatedTokens, model)
    };

    return {
      content: candidate.content.parts[0].text,
      tokenUsage,
      finishReason: candidate.finishReason,
      model
    };
  }

  private convertMessagesToGeminiFormat(messages: AIMessage[]): Array<{ role: string; parts: Array<{ text: string }> }> {
    const contents: Array<{ role: string; parts: Array<{ text: string }> }> = [];
    
    messages.forEach(msg => {
      if (msg.role === 'system') {
        // Gemini doesn't have a system role, prepend to first user message
        if (contents.length === 0) {
          contents.push({
            role: 'user',
            parts: [{ text: `System: ${msg.content}` }]
          });
        }
      } else {
        contents.push({
          role: msg.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: msg.content }]
        });
      }
    });

    return contents;
  }

  private estimateTokens(text: string): number {
    // Rough estimation: 1 token ≈ 4 characters
    return Math.ceil(text.length / 4);
  }

  async validateApiKey(): Promise<boolean> {
    try {
      const response = await fetch(
        `${this.baseUrl}/models?key=${this.apiKey}`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json'
          }
        }
      );
      return response.ok;
    } catch {
      return false;
    }
  }

  async getModels(): Promise<string[]> {
    const response = await fetch(
      `${this.baseUrl}/models?key=${this.apiKey}`,
      {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      }
    );

    if (!response.ok) {
      throw new Error('Failed to fetch models');
    }

    const data = await response.json();
    return data.models
      .filter((model: { supportedGenerationMethods?: string[] }) => model.supportedGenerationMethods?.includes('generateContent'))
      .map((model: { name: string }) => model.name.replace('models/', ''));
  }

  estimateCost(tokens: number, model?: string): number {
    // Pricing per 1K tokens (as of 2024)
    const pricing: Record<string, { input: number; output: number }> = {
      'gemini-pro': { input: 0.0005, output: 0.0015 },
      'gemini-1.5-pro': { input: 0.00125, output: 0.00375 },
      'gemini-1.5-flash': { input: 0.00025, output: 0.00075 }
    };

    const modelPricing = pricing[model || 'gemini-pro'];
    if (!modelPricing) return 0;

    // Rough estimate: assume 60% input, 40% output
    const inputTokens = tokens * 0.6;
    const outputTokens = tokens * 0.4;
    
    return (inputTokens * modelPricing.input + outputTokens * modelPricing.output) / 1000;
  }
}