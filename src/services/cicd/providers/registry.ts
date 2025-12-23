import { CICDProvider, ProviderFactory } from './base';
import { CICDConfig } from '../../types';

class ProviderRegistry {
  private static instance: ProviderRegistry;
  private providers: Map<string, ProviderFactory> = new Map();

  private constructor() {}

  static getInstance(): ProviderRegistry {
    if (!ProviderRegistry.instance) {
      ProviderRegistry.instance = new ProviderRegistry();
    }
    return ProviderRegistry.instance;
  }

  registerProvider(name: string, factory: ProviderFactory): void {
    this.providers.set(name, factory);
  }

  getProvider(config: CICDConfig): CICDProvider {
    const factory = this.providers.get(config.provider);
    if (!factory) {
      throw new Error(`Provider ${config.provider} is not registered`);
    }
    return factory(config);
  }

  getAvailableProviders(): string[] {
    return Array.from(this.providers.keys());
  }
}

export const providerRegistry = ProviderRegistry.getInstance();
