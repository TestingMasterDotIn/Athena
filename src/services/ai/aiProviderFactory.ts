import { AIProvider } from './types';
import { CopilotProvider } from './providers/copilot';

/**
 * AIProviderFactory — Simplified to Copilot-only.
 * All AI requests go through the server-side proxy (GITHUB_COPILOT_TOKEN).
 */
export class AIProviderFactory {
  private static instance: AIProvider | null = null;

  static getProvider(): AIProvider {
    if (!this.instance) {
      this.instance = new CopilotProvider();
    }
    return this.instance;
  }

  static clearCache(): void {
    this.instance = null;
  }
}