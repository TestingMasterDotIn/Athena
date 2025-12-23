import { AIProvider, AIMessage, AICompletionOptions, AIResponse, TokenUsage } from '../types';

export class AzureOpenAIProvider implements AIProvider {
  name = 'Azure OpenAI';
  private apiKey: string;
  private endpoint: string;
  private deploymentName: string;
  private apiVersion: string;

  constructor(apiKey: string, config?: { endpoint?: string; deploymentName?: string; apiVersion?: string; baseUrl?: string }) {
    this.apiKey = apiKey;
    this.endpoint = config?.endpoint || '';
    this.deploymentName = config?.deploymentName || '';
    this.apiVersion = config?.apiVersion || '2024-02-01';
    
    if (!this.endpoint || !this.deploymentName) {
      throw new Error('Azure OpenAI requires endpoint and deploymentName configuration');
    }
  }

  async complete(messages: AIMessage[], options?: AICompletionOptions): Promise<AIResponse> {
    const requestBody = {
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

    const url = `${this.endpoint}/openai/deployments/${this.deploymentName}/chat/completions?api-version=${this.apiVersion}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': this.apiKey
      },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Azure OpenAI API error: ${error.error?.message || 'Unknown error'}`);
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
      // Make a minimal request to validate the API key
      const url = `${this.endpoint}/openai/deployments/${this.deploymentName}/chat/completions?api-version=${this.apiVersion}`;
      
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-key': this.apiKey
        },
        body: JSON.stringify({
          messages: [{ role: 'user', content: 'Hi' }],
          max_tokens: 1
        })
      });
      
      return response.status !== 401 && response.status !== 403;
    } catch {
      return false;
    }
  }

  async getModels(): Promise<string[]> {
    // Azure OpenAI uses deployment names rather than model names
    // Return the configured deployment
    return [this.deploymentName];
  }

  estimateCost(tokens: number, model?: string): number {
    // Azure OpenAI pricing varies by region and commitment
    // Using approximate values
    const pricing = {
      'gpt-35-turbo': { input: 0.0005, output: 0.0015 },
      'gpt-4': { input: 0.03, output: 0.06 },
      'gpt-4-32k': { input: 0.06, output: 0.12 }
    };

    // Try to determine model from deployment name
    let modelType = 'gpt-35-turbo';
    if (this.deploymentName.includes('gpt-4-32k')) {
      modelType = 'gpt-4-32k';
    } else if (this.deploymentName.includes('gpt-4')) {
      modelType = 'gpt-4';
    }

    const modelPricing = pricing[modelType as keyof typeof pricing];
    
    // Rough estimate: assume 60% input, 40% output
    const inputTokens = tokens * 0.6;
    const outputTokens = tokens * 0.4;
    
    return (inputTokens * modelPricing.input + outputTokens * modelPricing.output) / 1000;
  }
}