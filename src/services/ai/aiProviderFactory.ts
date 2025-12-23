import { AIProvider } from './types';
import { OpenAIProvider } from './providers/openai';
import { AnthropicProvider } from './providers/anthropic';
import { GeminiProvider } from './providers/gemini';
import { AzureOpenAIProvider } from './providers/azure-openai';

export class AIProviderFactory {
  private static providers: Map<string, AIProvider> = new Map();

  static getProvider(provider: string, apiKey: string, config?: Record<string, unknown>): AIProvider {
    const cacheKey = `${provider}-${apiKey}`;
    
    if (this.providers.has(cacheKey)) {
      return this.providers.get(cacheKey)!;
    }

    let providerInstance: AIProvider;
    
    switch (provider.toLowerCase()) {
      case 'openai':
        providerInstance = new OpenAIProvider(apiKey, config);
        break;
      case 'anthropic':
        providerInstance = new AnthropicProvider(apiKey, config);
        break;
      case 'gemini':
        providerInstance = new GeminiProvider(apiKey, config);
        break;
      case 'azure-openai':
        providerInstance = new AzureOpenAIProvider(apiKey, config);
        break;
      default:
        throw new Error(`Unsupported AI provider: ${provider}`);
    }
    
    this.providers.set(cacheKey, providerInstance);
    return providerInstance;
  }

  static clearCache(): void {
    this.providers.clear();
  }
}