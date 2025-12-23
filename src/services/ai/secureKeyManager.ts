export class SecureKeyManager {
  private static STORAGE_KEY = 'ai_api_keys_encrypted';
  private keys: Map<string, string> = new Map();

  constructor() {
    this.loadKeys();
  }

  // Simple obfuscation for client-side storage
  // In production, use proper encryption or store keys server-side
  private obfuscate(text: string): string {
    return btoa(text.split('').reverse().join(''));
  }

  private deobfuscate(text: string): string {
    try {
      return atob(text).split('').reverse().join('');
    } catch {
      return '';
    }
  }

  setKey(provider: string, apiKey: string): void {
    if (!this.validateKeyFormat(provider, apiKey)) {
      throw new Error(`Invalid API key format for ${provider}`);
    }

    const obfuscatedKey = this.obfuscate(apiKey);
    this.keys.set(provider, obfuscatedKey);
    this.saveKeys();
  }

  getKey(provider: string): string | undefined {
    const obfuscatedKey = this.keys.get(provider);
    return obfuscatedKey ? this.deobfuscate(obfuscatedKey) : undefined;
  }

  removeKey(provider: string): void {
    this.keys.delete(provider);
    this.saveKeys();
  }

  hasKey(provider: string): boolean {
    return this.keys.has(provider);
  }

  private validateKeyFormat(provider: string, apiKey: string): boolean {
    const patterns: Record<string, RegExp> = {
      openai: /^sk-[a-zA-Z0-9_-]{20,}$/, // Updated pattern to support new OpenAI key formats (including sk-proj-)
      anthropic: /^sk-ant-[a-zA-Z0-9-]{40,}$/,
      gemini: /^[a-zA-Z0-9_-]{39}$/,
      'azure-openai': /^[a-zA-Z0-9]{32}$/
    };

    const pattern = patterns[provider.toLowerCase()];
    if (!pattern) return true; // Unknown provider, allow any format
    
    return pattern.test(apiKey);
  }

  private saveKeys(): void {
    try {
      const data = Array.from(this.keys.entries());
      localStorage.setItem(SecureKeyManager.STORAGE_KEY, JSON.stringify(data));
    } catch (error) {
      console.error('Failed to save API keys:', error);
    }
  }

  private loadKeys(): void {
    try {
      const stored = localStorage.getItem(SecureKeyManager.STORAGE_KEY);
      if (stored) {
        const data = JSON.parse(stored);
        this.keys = new Map(data);
      }

      // Migrate old unencrypted keys
      this.migrateOldKeys();
    } catch (error) {
      console.error('Failed to load API keys:', error);
    }
  }

  private migrateOldKeys(): void {
    // Migrate from old storage format
    const oldKeys = [
      { key: 'ai_api_key', provider: 'openai' },
      { key: 'openai_api_key', provider: 'openai' },
      { key: 'anthropic_api_key', provider: 'anthropic' },
      { key: 'gemini_api_key', provider: 'gemini' },
      { key: 'azure_openai_api_key', provider: 'azure-openai' }
    ];

    let migrated = false;
    oldKeys.forEach(({ key, provider }) => {
      const oldKey = localStorage.getItem(key);
      if (oldKey && !this.hasKey(provider)) {
        try {
          // Skip validation for migration of old keys that might have different formats
          const obfuscatedKey = this.obfuscate(oldKey);
          this.keys.set(provider, obfuscatedKey);
          localStorage.removeItem(key);
          migrated = true;
        } catch (error) {
          console.error(`Failed to migrate key for ${provider}:`, error);
        }
      }
    });

    if (migrated) {
      this.saveKeys();
      console.log('Successfully migrated old API keys to secure storage');
    }
  }

  clearAllKeys(): void {
    this.keys.clear();
    localStorage.removeItem(SecureKeyManager.STORAGE_KEY);
  }

  getConfiguredProviders(): string[] {
    return Array.from(this.keys.keys());
  }
}