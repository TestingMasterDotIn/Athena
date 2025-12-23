interface MCPServerConfig {
  id: string;
  name: string;
  command: string;
  args?: string[];
  env?: Record<string, string>;
  enabled: boolean;
}

interface AppSettings {
  openaiApiKey?: string;
  anthropicApiKey?: string;
  azureOpenAIApiKey?: string;
  azureOpenAIEndpoint?: string;
  mcpServers: MCPServerConfig[];
  defaultLLMProvider: 'openai' | 'anthropic' | 'azure' | 'local';
}

const DEFAULT_MCP_SERVERS: MCPServerConfig[] = [
  {
    id: 'playwright-mcp',
    name: 'Playwright MCP',
    command: 'npx',
    args: ['@modelcontextprotocol/server-playwright'],
    enabled: true
  },
  {
    id: 'filesystem-mcp',
    name: 'Filesystem MCP',
    command: 'npx',
    args: ['@modelcontextprotocol/server-filesystem', '--workspace', '.'],
    enabled: false
  }
];

class SettingsService {
  private readonly STORAGE_KEY = 'athena-settings';
  private settings: AppSettings;

  constructor() {
    this.settings = this.loadSettings();
  }

  private loadSettings(): AppSettings {
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        return {
          ...this.getDefaultSettings(),
          ...parsed,
          mcpServers: parsed.mcpServers || DEFAULT_MCP_SERVERS
        };
      }
    } catch (error) {
      console.error('Failed to load settings:', error);
    }
    return this.getDefaultSettings();
  }

  private getDefaultSettings(): AppSettings {
    return {
      mcpServers: DEFAULT_MCP_SERVERS,
      defaultLLMProvider: 'local'
    };
  }

  private saveSettings(): void {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.settings));
    } catch (error) {
      console.error('Failed to save settings:', error);
    }
  }

  // API Key Management
  getOpenAIApiKey(): string | undefined {
    return this.settings.openaiApiKey;
  }

  setOpenAIApiKey(key: string | undefined): void {
    this.settings.openaiApiKey = key;
    this.saveSettings();
  }

  getAnthropicApiKey(): string | undefined {
    return this.settings.anthropicApiKey;
  }

  setAnthropicApiKey(key: string | undefined): void {
    this.settings.anthropicApiKey = key;
    this.saveSettings();
  }

  getAzureOpenAIApiKey(): string | undefined {
    return this.settings.azureOpenAIApiKey;
  }

  setAzureOpenAIApiKey(key: string | undefined): void {
    this.settings.azureOpenAIApiKey = key;
    this.saveSettings();
  }

  getAzureOpenAIEndpoint(): string | undefined {
    return this.settings.azureOpenAIEndpoint;
  }

  setAzureOpenAIEndpoint(endpoint: string | undefined): void {
    this.settings.azureOpenAIEndpoint = endpoint;
    this.saveSettings();
  }

  // MCP Server Management
  getMCPServers(): MCPServerConfig[] {
    return this.settings.mcpServers;
  }

  addMCPServer(server: MCPServerConfig): void {
    this.settings.mcpServers.push(server);
    this.saveSettings();
  }

  updateMCPServer(id: string, updates: Partial<MCPServerConfig>): void {
    const index = this.settings.mcpServers.findIndex(s => s.id === id);
    if (index !== -1) {
      this.settings.mcpServers[index] = {
        ...this.settings.mcpServers[index],
        ...updates
      };
      this.saveSettings();
    }
  }

  removeMCPServer(id: string): void {
    this.settings.mcpServers = this.settings.mcpServers.filter(s => s.id !== id);
    this.saveSettings();
  }

  toggleMCPServer(id: string): void {
    const server = this.settings.mcpServers.find(s => s.id === id);
    if (server) {
      server.enabled = !server.enabled;
      this.saveSettings();
    }
  }

  importMCPServersFromJSON(json: string): void {
    try {
      const parsed = JSON.parse(json);
      if (parsed.mcpServers && Array.isArray(parsed.mcpServers)) {
        this.settings.mcpServers = parsed.mcpServers;
        this.saveSettings();
      } else if (Array.isArray(parsed)) {
        this.settings.mcpServers = parsed;
        this.saveSettings();
      } else {
        throw new Error('Invalid MCP servers configuration');
      }
    } catch (error) {
      throw new Error(`Failed to import MCP servers: ${error}`);
    }
  }

  exportMCPServersToJSON(): string {
    return JSON.stringify(this.settings.mcpServers, null, 2);
  }

  // LLM Provider Management
  getDefaultLLMProvider(): string {
    return this.settings.defaultLLMProvider;
  }

  setDefaultLLMProvider(provider: 'openai' | 'anthropic' | 'azure' | 'local'): void {
    this.settings.defaultLLMProvider = provider;
    this.saveSettings();
  }

  // Get all settings
  getAllSettings(): AppSettings {
    return { ...this.settings };
  }

  // Reset settings
  resetSettings(): void {
    this.settings = this.getDefaultSettings();
    this.saveSettings();
  }

  // Validate API keys
  hasValidOpenAIKey(): boolean {
    return !!this.settings.openaiApiKey && this.settings.openaiApiKey.startsWith('sk-');
  }

  hasValidAnthropicKey(): boolean {
    return !!this.settings.anthropicApiKey && this.settings.anthropicApiKey.length > 0;
  }

  hasValidAzureKey(): boolean {
    return !!this.settings.azureOpenAIApiKey && !!this.settings.azureOpenAIEndpoint;
  }

  getActiveAPIKey(): { provider: string; key: string } | null {
    if (this.settings.defaultLLMProvider === 'openai' && this.hasValidOpenAIKey()) {
      return { provider: 'openai', key: this.settings.openaiApiKey! };
    }
    if (this.settings.defaultLLMProvider === 'anthropic' && this.hasValidAnthropicKey()) {
      return { provider: 'anthropic', key: this.settings.anthropicApiKey! };
    }
    if (this.settings.defaultLLMProvider === 'azure' && this.hasValidAzureKey()) {
      return { provider: 'azure', key: this.settings.azureOpenAIApiKey! };
    }
    return null;
  }
}

export const settingsService = new SettingsService();
export type { MCPServerConfig, AppSettings };