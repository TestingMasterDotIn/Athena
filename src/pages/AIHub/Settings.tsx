import React, { useState, useEffect } from 'react';
import { Card as UICard } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import {
  Save,
  CheckCircle2,
  Key,
  Eye,
  EyeOff,
  Trash2,
  RefreshCw,
  Download,
  Activity,
  DollarSign,
  TrendingUp,
  Upload,
  ArrowLeft
} from 'lucide-react';
import { AIService } from '@/services/ai/aiService';
import { useToast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';

const Card = React.forwardRef<HTMLDivElement, React.ComponentProps<typeof UICard>>(({ className, ...props }, ref) => (
  <UICard
    ref={ref}
    className={cn(
      "bg-transparent border-0 shadow-none", // Invisible card base
      className
    )}
    {...props}
  />
))
Card.displayName = "Card"

// Styled Section for grouping content with a subtle line
const SettingsSection = ({ children, title, description }: { children: React.ReactNode, title: string, description?: string }) => (
  <div className="space-y-6 mb-10">
    <div className="space-y-1">
      <h3 className="text-lg font-medium text-zinc-900 dark:text-zinc-100">{title}</h3>
      {description && <p className="text-sm text-zinc-500 dark:text-zinc-400">{description}</p>}
    </div>
    <div className="space-y-4">
      {children}
    </div>
    <Separator className="bg-zinc-200 dark:bg-zinc-800/50" />
  </div>
)

const AISettingsPage = () => {
  const { toast } = useToast();
  const navigate = useNavigate();

  // Provider Configuration
  const [selectedProvider, setSelectedProvider] = useState('openai');
  const [apiKeys, setApiKeys] = useState<Record<string, string>>({});
  const [showKeys, setShowKeys] = useState<Record<string, boolean>>({});
  const [isValidating, setIsValidating] = useState<Record<string, boolean>>({});
  const [validationStatus, setValidationStatus] = useState<Record<string, boolean>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string; provider?: string } | null>(null);

  const [azureConfig, setAzureConfig] = useState({
    endpoint: '',
    deploymentName: '',
    apiVersion: '2024-02-01'
  });

  // Generation Settings
  const [generationSettings, setGenerationSettings] = useState({
    temperature: 0.7,
    maxTokens: 2000,
    topP: 1,
    frequencyPenalty: 0,
    presencePenalty: 0,
    streamResponses: false,
    includeTestContext: true,
    autoRetryOnError: true,
    maxRetries: 3
  });

  // Quota Settings
  const [quotaSettings, setQuotaSettings] = useState({
    maxTokensPerDay: 500000,
    maxCostPerDay: 10,
    maxTokensPerMonth: 10000000,
    maxCostPerMonth: 100,
    alertThreshold: 80,
    autoStopOnLimit: false
  });

  // Model Preferences
  const [modelPreferences, setModelPreferences] = useState({
    openai: 'gpt-4',
    anthropic: 'claude-3-opus',
    gemini: 'gemini-pro',
    'azure-openai': 'gpt-4'
  });

  // Cache Settings
  const [cacheSettings, setCacheSettings] = useState({
    enableCache: true,
    cacheTTL: 3600000, // 1 hour
    maxCacheSize: 100, // MB
    clearCacheOnStartup: false
  });

  // Integration Settings
  const [integrationSettings, setIntegrationSettings] = useState({
    enableWebhooks: false,
    webhookUrl: '',
    enableSlackIntegration: false,
    slackWebhookUrl: '',
    enableEmailAlerts: false,
    alertEmail: ''
  });

  // Statistics
  const [stats, setStats] = useState({
    totalRequests: 0,
    totalTokensUsed: 0,
    totalCost: 0,
    averageResponseTime: 0,
    cacheHitRate: 0
  });

  // AI Service instance
  const aiService = new AIService({
    cacheTTL: cacheSettings.cacheTTL,
    rateLimiting: {
      maxRequestsPerMinute: 30,
      maxTokensPerMinute: 100000,
      maxTokensPerDay: quotaSettings.maxTokensPerDay
    }
  });

  const providers = [
    { id: 'openai', name: 'OpenAI', models: ['gpt-4', 'gpt-3.5-turbo'], keyFormat: 'sk-...' },
    { id: 'anthropic', name: 'Anthropic', models: ['claude-3-opus', 'claude-3-sonnet'], keyFormat: 'sk-ant-...' },
    { id: 'gemini', name: 'Google Gemini', models: ['gemini-pro', 'gemini-1.5-pro'], keyFormat: '39 characters' },
    { id: 'azure-openai', name: 'Azure OpenAI', models: ['gpt-4', 'gpt-3.5-turbo'], keyFormat: '32 characters' }
  ];

  useEffect(() => {
    loadSettings();
    loadStats();
  }, []);

  const loadSettings = () => {
    // Load configured providers
    const configuredProviders = aiService.getConfiguredProviders();
    const keys: Record<string, string> = {};
    configuredProviders.forEach(provider => {
      keys[provider] = '••••••••••••••••';
    });
    setApiKeys(keys);

    // Load saved provider preference
    const savedProvider = localStorage.getItem('ai_provider') || 'openai';
    setSelectedProvider(savedProvider);

    // Load Azure config if exists
    const savedAzureConfig = localStorage.getItem('azure_openai_config');
    if (savedAzureConfig) {
      setAzureConfig(JSON.parse(savedAzureConfig));
    }

    // Load quota settings
    const savedQuota = localStorage.getItem('ai_quota_settings');
    if (savedQuota) {
      setQuotaSettings(JSON.parse(savedQuota));
    }

    // Load model preferences
    const savedModels = localStorage.getItem('ai_model_preferences');
    if (savedModels) {
      setModelPreferences(JSON.parse(savedModels));
    }

    // Load generation settings
    const savedGeneration = localStorage.getItem('ai_generation_settings');
    if (savedGeneration) {
      setGenerationSettings(JSON.parse(savedGeneration));
    }

    // Load cache settings
    const savedCache = localStorage.getItem('ai_cache_settings');
    if (savedCache) {
      setCacheSettings(JSON.parse(savedCache));
    }

    // Load integration settings
    const savedIntegration = localStorage.getItem('ai_integration_settings');
    if (savedIntegration) {
      setIntegrationSettings(JSON.parse(savedIntegration));
    }
  };

  const loadStats = () => {
    const usage = aiService.getTokenUsage();
    const cacheStats = aiService.getCacheStats();

    setStats({
      totalRequests: usage.allTime?.requests || 0,
      totalTokensUsed: usage.allTime?.tokens || 0,
      totalCost: usage.allTime?.cost || 0,
      averageResponseTime: 0, // Would need to track this
      cacheHitRate: cacheStats.hits / Math.max(1, cacheStats.hits + cacheStats.misses) * 100
    });
  };

  const validateApiKey = async (provider: string) => {
    const apiKey = apiKeys[provider];
    if (!apiKey || apiKey === '••••••••••••••••') {
      toast({
        title: "Validation Failed",
        description: "Please enter an API key first",
        variant: "destructive"
      });
      return false;
    }

    setIsValidating({ ...isValidating, [provider]: true });
    try {
      const isValid = await aiService.validateApiKey(provider, apiKey);

      if (isValid) {
        setValidationStatus({ ...validationStatus, [provider]: true });
        toast({
          title: "API Key Valid",
          description: `${providers.find(p => p.id === provider)?.name} API key validated successfully!`
        });
        return true;
      } else {
        setValidationStatus({ ...validationStatus, [provider]: false });
        toast({
          title: "Invalid API Key",
          description: `The ${providers.find(p => p.id === provider)?.name} API key is invalid`,
          variant: "destructive"
        });
        return false;
      }
    } catch (error) {
      setValidationStatus({ ...validationStatus, [provider]: false });
      toast({
        title: "Validation Error",
        description: `Failed to validate ${providers.find(p => p.id === provider)?.name} API key`,
        variant: "destructive"
      });
      return false;
    } finally {
      setIsValidating({ ...isValidating, [provider]: false });
    }
  };

  const handleSaveKey = async (provider: string) => {
    const isValid = await validateApiKey(provider);
    if (!isValid) return;

    try {
      // Save the key
      aiService.setApiKey(provider, apiKeys[provider]);

      // Save Azure config if needed
      if (provider === 'azure-openai') {
        localStorage.setItem('azure_openai_config', JSON.stringify(azureConfig));
      }

      // Mask the key after saving
      setApiKeys({ ...apiKeys, [provider]: '••••••••••••••••' });
      setShowKeys({ ...showKeys, [provider]: false });

      toast({
        title: "Settings Saved",
        description: `${providers.find(p => p.id === provider)?.name} API key saved successfully!`
      });
    } catch (error) {
      console.error('Error saving API key:', error);
      toast({
        title: "Save Failed",
        description: "Failed to save API key",
        variant: "destructive"
      });
    }
  };

  const handleDeleteKey = (provider: string) => {
    aiService.removeApiKey(provider);
    const newKeys = { ...apiKeys };
    delete newKeys[provider];
    setApiKeys(newKeys);

    const newStatus = { ...validationStatus };
    delete newStatus[provider];
    setValidationStatus(newStatus);

    toast({
      title: "API Key Removed",
      description: `${providers.find(p => p.id === provider)?.name} API key has been removed`
    });
  };

  const handleSaveAllSettings = async () => {
    setIsSaving(true);
    try {
      // Save provider preference
      localStorage.setItem('ai_provider', selectedProvider);

      // Save all settings
      localStorage.setItem('ai_quota_settings', JSON.stringify(quotaSettings));
      localStorage.setItem('ai_model_preferences', JSON.stringify(modelPreferences));
      localStorage.setItem('ai_generation_settings', JSON.stringify(generationSettings));
      localStorage.setItem('ai_cache_settings', JSON.stringify(cacheSettings));
      localStorage.setItem('ai_integration_settings', JSON.stringify(integrationSettings));

      // Save any pending API keys
      for (const provider of Object.keys(apiKeys)) {
        if (apiKeys[provider] && apiKeys[provider] !== '••••••••••••••••') {
          await handleSaveKey(provider);
        }
      }

      toast({
        title: "Settings Saved",
        description: "All settings have been saved successfully!"
      });
    } catch (error) {
      console.error('Error saving settings:', error);
      toast({
        title: "Save Failed",
        description: "Failed to save some settings",
        variant: "destructive"
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportSettings = () => {
    const settings = {
      provider: selectedProvider,
      modelPreferences,
      generationSettings,
      quotaSettings,
      cacheSettings,
      integrationSettings,
      timestamp: new Date().toISOString()
    };

    const blob = new Blob([JSON.stringify(settings, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-settings-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);

    toast({
      title: "Settings Exported",
      description: "Your settings have been exported successfully!"
    });
  };

  const handleImportSettings = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const settings = JSON.parse(e.target?.result as string);

        if (settings.provider) setSelectedProvider(settings.provider);
        if (settings.modelPreferences) setModelPreferences(settings.modelPreferences);
        if (settings.generationSettings) setGenerationSettings(settings.generationSettings);
        if (settings.quotaSettings) setQuotaSettings(settings.quotaSettings);
        if (settings.cacheSettings) setCacheSettings(settings.cacheSettings);
        if (settings.integrationSettings) setIntegrationSettings(settings.integrationSettings);

        toast({
          title: "Settings Imported",
          description: "Settings have been imported successfully!"
        });
      } catch (error) {
        toast({
          title: "Import Failed",
          description: "Failed to import settings. Please check the file format.",
          variant: "destructive"
        });
      }
    };
    reader.readAsText(file);
  };

  const usage = aiService.getTokenUsage();

  return (
    <div className="max-w-5xl mx-auto space-y-12 pb-20 pt-8 px-6">
      {/* Minimalist Header */}
      <div className="flex items-center gap-4 mb-8">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate('/AI')}
          className="rounded-full h-10 w-10 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500"
          title="Back to AI Hub"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="text-3xl font-semibold text-zinc-900 dark:text-zinc-50 tracking-tight">Settings</h1>
        </div>
      </div>

      <Tabs defaultValue="providers" className="space-y-12">
        <TabsList className="flex w-full overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden bg-zinc-100/50 dark:bg-zinc-900/50 p-1 rounded-full border border-zinc-200/50 dark:border-zinc-800/50 backdrop-blur-sm self-start max-w-fit">
          <TabsTrigger value="providers" className="rounded-full px-6 py-2 text-sm font-medium data-[state=active]:bg-white dark:data-[state=active]:bg-zinc-800 data-[state=active]:shadow-sm transition-all">Providers</TabsTrigger>
          <TabsTrigger value="generation" className="rounded-full px-6 py-2 text-sm font-medium data-[state=active]:bg-white dark:data-[state=active]:bg-zinc-800 data-[state=active]:shadow-sm transition-all">Generation</TabsTrigger>
          <TabsTrigger value="usage" className="rounded-full px-6 py-2 text-sm font-medium data-[state=active]:bg-white dark:data-[state=active]:bg-zinc-800 data-[state=active]:shadow-sm transition-all">Usage</TabsTrigger>
          <TabsTrigger value="cache" className="rounded-full px-6 py-2 text-sm font-medium data-[state=active]:bg-white dark:data-[state=active]:bg-zinc-800 data-[state=active]:shadow-sm transition-all">Cache</TabsTrigger>
          <TabsTrigger value="integrations" className="rounded-full px-6 py-2 text-sm font-medium data-[state=active]:bg-white dark:data-[state=active]:bg-zinc-800 data-[state=active]:shadow-sm transition-all">Integrations</TabsTrigger>
          <TabsTrigger value="about" className="rounded-full px-6 py-2 text-sm font-medium data-[state=active]:bg-white dark:data-[state=active]:bg-zinc-800 data-[state=active]:shadow-sm transition-all">About</TabsTrigger>
        </TabsList>

        {/* Providers Tab */}
        {/* Providers Tab */}
        <TabsContent value="providers" className="animate-in fade-in slide-in-from-bottom-4 duration-500">
          <SettingsSection title="Default Provider" description="Select the AI provider to use for analysis and chat.">
            <div className="grid gap-6 p-1">
              <div className="flex flex-col gap-3">
                <Label className="text-zinc-600 dark:text-zinc-400 font-medium">Active Provider</Label>
                <Select value={selectedProvider} onValueChange={setSelectedProvider}>
                  <SelectTrigger className="w-full sm:w-[300px] bg-zinc-50 dark:bg-zinc-900/50 border-0 focus:ring-1 focus:ring-violet-500 rounded-xl px-4 py-6 text-base shadow-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white dark:bg-zinc-900 border-zinc-100 dark:border-zinc-800 rounded-xl shadow-xl p-1">
                    {providers.map(provider => (
                      <SelectItem key={provider.id} value={provider.id} className="rounded-lg focus:bg-zinc-100 dark:focus:bg-zinc-800 py-3 cursor-pointer">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{provider.name}</span>
                          {validationStatus[provider.id] && (
                            <CheckCircle2 className="h-4 w-4 text-emerald-500 ml-auto" />
                          )}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-3">
                <Label className="text-zinc-600 dark:text-zinc-400 font-medium">Model Configuration</Label>
                <Select
                  value={modelPreferences[selectedProvider]}
                  onValueChange={(value) => setModelPreferences({ ...modelPreferences, [selectedProvider]: value })}
                >
                  <SelectTrigger className="w-full sm:w-[300px] bg-zinc-50 dark:bg-zinc-900/50 border-0 focus:ring-1 focus:ring-violet-500 rounded-xl px-4 py-6 text-base shadow-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white dark:bg-zinc-900 border-zinc-100 dark:border-zinc-800 rounded-xl shadow-xl p-1">
                    {providers.find(p => p.id === selectedProvider)?.models.map(model => (
                      <SelectItem key={model} value={model} className="rounded-lg focus:bg-zinc-100 dark:focus:bg-zinc-800 py-3 cursor-pointer">
                        {model}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </SettingsSection>

          {/* API Keys Configuration - Only show selected provider */}
          {providers.filter(provider => provider.id === selectedProvider).map(provider => (
            <SettingsSection key={provider.id} title={`${provider.name} Configuration`} description={`Configure authentication details for ${provider.name}.`}>
              <div className="space-y-6">
                {provider.id === 'azure-openai' && (
                  <div className="grid gap-6 md:grid-cols-2">
                    <div className="space-y-2">
                      <Label className="text-zinc-600 dark:text-zinc-400">Endpoint URL</Label>
                      <Input
                        placeholder="https://your-resource.openai.azure.com"
                        value={azureConfig.endpoint}
                        onChange={(e) => setAzureConfig({ ...azureConfig, endpoint: e.target.value })}
                        className="bg-zinc-50 dark:bg-zinc-900/50 border-0 focus-visible:ring-1 focus-visible:ring-violet-500 rounded-xl shadow-sm"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-zinc-600 dark:text-zinc-400">Deployment Name</Label>
                      <Input
                        placeholder="your-deployment-name"
                        value={azureConfig.deploymentName}
                        onChange={(e) => setAzureConfig({ ...azureConfig, deploymentName: e.target.value })}
                        className="bg-zinc-50 dark:bg-zinc-900/50 border-0 focus-visible:ring-1 focus-visible:ring-violet-500 rounded-xl shadow-sm"
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <Label className="text-zinc-600 dark:text-zinc-400">API Key</Label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Input
                        type={showKeys[provider.id] ? 'text' : 'password'}
                        placeholder={`Enter your ${provider.name} API key`}
                        value={apiKeys[provider.id] || ''}
                        onChange={(e) => setApiKeys({ ...apiKeys, [provider.id]: e.target.value })}
                        className="pr-10 font-mono bg-zinc-50 dark:bg-zinc-900/50 border-0 focus-visible:ring-1 focus-visible:ring-violet-500 rounded-xl shadow-sm"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-0 top-0 h-full px-3 text-zinc-400 hover:text-zinc-600"
                        onClick={() => setShowKeys({ ...showKeys, [provider.id]: !showKeys[provider.id] })}
                      >
                        {showKeys[provider.id] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between mt-4">
                    <div className="text-xs text-zinc-500 flex items-center gap-1">
                      <Key className="h-3 w-3" />
                      {provider.keyFormat}
                    </div>
                    <div className="flex items-center gap-2">
                      {apiKeys[provider.id] && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteKey(provider.id)}
                          className="text-red-500 hover:bg-red-50 hover:text-red-600 h-9 px-3 rounded-lg"
                        >
                          Remove
                        </Button>
                      )}
                      <Button
                        onClick={() => validateApiKey(provider.id)}
                        disabled={!apiKeys[provider.id] || apiKeys[provider.id] === '••••••••••••••••' || isValidating[provider.id]}
                        variant="outline"
                        size="sm"
                        className="h-9 px-4 rounded-lg border-zinc-200 dark:border-zinc-800"
                      >
                        {isValidating[provider.id] ? <RefreshCw className="h-4 w-4 animate-spin" /> : 'Validate Key'}
                      </Button>
                      <Button
                        onClick={() => handleSaveKey(provider.id)}
                        disabled={!apiKeys[provider.id] || apiKeys[provider.id] === '••••••••••••••••'}
                        size="sm"
                        className="bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 h-9 px-4 rounded-lg shadow-sm"
                      >
                        Save Changes
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </SettingsSection>
          ))}
        </TabsContent>

        {/* Generation Settings Tab */}
        {/* Generation Settings Tab */}
        <TabsContent value="generation" className="animate-in fade-in slide-in-from-bottom-4 duration-500">
          <SettingsSection title="Response Behavior" description="Control how the AI generates responses to your queries.">
            <div className="grid md:grid-cols-2 gap-8">
              <div className="space-y-6">
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <Label className="text-zinc-600 dark:text-zinc-400 font-medium">Temperature</Label>
                    <span className="text-xs font-mono bg-zinc-100 dark:bg-zinc-800 px-2 py-0.5 rounded text-zinc-600 dark:text-zinc-400">{generationSettings.temperature}</span>
                  </div>
                  <Input
                    type="range"
                    min="0"
                    max="2"
                    step="0.1"
                    value={generationSettings.temperature}
                    onChange={(e) => setGenerationSettings({ ...generationSettings, temperature: parseFloat(e.target.value) })}
                    className="accent-violet-500"
                  />
                  <p className="text-[13px] text-zinc-400">
                    {generationSettings.temperature < 0.3 ? "Focused & Deterministic" : generationSettings.temperature > 1.0 ? "Creative & Random" : "Balanced"}
                  </p>
                </div>

                <div className="space-y-3">
                  <Label className="text-zinc-600 dark:text-zinc-400 font-medium">Max Tokens</Label>
                  <Input
                    type="number"
                    min="100"
                    max="8000"
                    value={generationSettings.maxTokens}
                    onChange={(e) => setGenerationSettings({ ...generationSettings, maxTokens: parseInt(e.target.value) })}
                    className="bg-zinc-50 dark:bg-zinc-900/50 border-0 focus-visible:ring-1 focus-visible:ring-violet-500 rounded-xl shadow-sm"
                  />
                </div>
              </div>

              <div className="space-y-6">
                <div className="space-y-3">
                  <Label className="text-zinc-600 dark:text-zinc-400 font-medium">Top P</Label>
                  <Input
                    type="number"
                    min="0"
                    max="1"
                    step="0.1"
                    value={generationSettings.topP}
                    onChange={(e) => setGenerationSettings({ ...generationSettings, topP: parseFloat(e.target.value) })}
                    className="bg-zinc-50 dark:bg-zinc-900/50 border-0 focus-visible:ring-1 focus-visible:ring-violet-500 rounded-xl shadow-sm"
                  />
                </div>
                <div className="space-y-3">
                  <Label className="text-zinc-600 dark:text-zinc-400 font-medium">Max Retries</Label>
                  <Input
                    type="number"
                    min="0"
                    max="5"
                    value={generationSettings.maxRetries}
                    onChange={(e) => setGenerationSettings({ ...generationSettings, maxRetries: parseInt(e.target.value) })}
                    className="bg-zinc-50 dark:bg-zinc-900/50 border-0 focus-visible:ring-1 focus-visible:ring-violet-500 rounded-xl shadow-sm"
                  />
                </div>
              </div>
            </div>
          </SettingsSection>

          <SettingsSection title="Advanced Features" description="Fine-tune the interaction capabilities.">
            <div className="grid md:grid-cols-1 gap-4">
              <div className="flex items-center justify-between p-4 rounded-xl bg-zinc-50/50 dark:bg-zinc-900/30 border border-zinc-200/50 dark:border-zinc-800/50">
                <div>
                  <Label className="text-base font-medium text-zinc-900 dark:text-zinc-100">Stream Responses</Label>
                  <p className="text-sm text-zinc-500">Show response chunks as they are generated for a faster feel.</p>
                </div>
                <Switch
                  checked={generationSettings.streamResponses}
                  onCheckedChange={(checked) => setGenerationSettings({ ...generationSettings, streamResponses: checked })}
                />
              </div>
              <div className="flex items-center justify-between p-4 rounded-xl bg-zinc-50/50 dark:bg-zinc-900/30 border border-zinc-200/50 dark:border-zinc-800/50">
                <div>
                  <Label className="text-base font-medium text-zinc-900 dark:text-zinc-100">Test Context Injection</Label>
                  <p className="text-sm text-zinc-500">Automatically include relevant test data in prompts.</p>
                </div>
                <Switch
                  checked={generationSettings.includeTestContext}
                  onCheckedChange={(checked) => setGenerationSettings({ ...generationSettings, includeTestContext: checked })}
                />
              </div>
              <div className="flex items-center justify-between p-4 rounded-xl bg-zinc-50/50 dark:bg-zinc-900/30 border border-zinc-200/50 dark:border-zinc-800/50">
                <div>
                  <Label className="text-base font-medium text-zinc-900 dark:text-zinc-100">Auto-Retry on Error</Label>
                  <p className="text-sm text-zinc-500">Automatically attempt to resend failed requests.</p>
                </div>
                <Switch
                  checked={generationSettings.autoRetryOnError}
                  onCheckedChange={(checked) => setGenerationSettings({ ...generationSettings, autoRetryOnError: checked })}
                />
              </div>
            </div>
          </SettingsSection>
        </TabsContent>

        {/* Usage & Quotas Tab */}
        {/* Usage & Quotas Tab */}
        <TabsContent value="usage" className="animate-in fade-in slide-in-from-bottom-4 duration-500">
          <SettingsSection title="Current Usage" description="Monitor your AI consumption statistics.">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-6 rounded-2xl bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-100 dark:border-zinc-800">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Today</span>
                  <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                    <TrendingUp className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-3xl font-bold text-zinc-900 dark:text-zinc-100">{(usage?.daily?.tokens || 0).toLocaleString()}</span>
                  <span className="text-xs text-zinc-500">tokens used</span>
                  <span className="text-sm font-medium text-zinc-600 dark:text-zinc-300 mt-2">
                    ${(usage?.daily?.cost || 0).toFixed(4)} estimated cost
                  </span>
                </div>
              </div>

              <div className="p-6 rounded-2xl bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-100 dark:border-zinc-800">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">This Month</span>
                  <div className="p-2 bg-emerald-100 dark:bg-emerald-900/30 rounded-lg">
                    <Activity className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-3xl font-bold text-zinc-900 dark:text-zinc-100">{(usage?.monthly?.tokens || 0).toLocaleString()}</span>
                  <span className="text-xs text-zinc-500">tokens used</span>
                  <span className="text-sm font-medium text-zinc-600 dark:text-zinc-300 mt-2">
                    ${(usage?.monthly?.cost || 0).toFixed(2)} estimated cost
                  </span>
                </div>
              </div>

              <div className="p-6 rounded-2xl bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-100 dark:border-zinc-800">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm font-medium text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">All Time</span>
                  <div className="p-2 bg-violet-100 dark:bg-violet-900/30 rounded-lg">
                    <DollarSign className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-3xl font-bold text-zinc-900 dark:text-zinc-100">{(usage?.allTime?.tokens || 0).toLocaleString()}</span>
                  <span className="text-xs text-zinc-500">tokens used</span>
                  <span className="text-sm font-medium text-zinc-600 dark:text-zinc-300 mt-2">
                    ${(usage?.allTime?.cost || 0).toFixed(2)} estimated cost
                  </span>
                </div>
              </div>
            </div>
          </SettingsSection>

          <SettingsSection title="Usage Limits" description="Set strict quotas to control costs.">
            <div className="grid md:grid-cols-2 gap-8">
              <div className="space-y-6">
                <div className="space-y-3">
                  <Label className="text-zinc-600 dark:text-zinc-400 font-medium">Daily Token Limit</Label>
                  <Input
                    type="number"
                    value={quotaSettings.maxTokensPerDay}
                    onChange={(e) => setQuotaSettings({ ...quotaSettings, maxTokensPerDay: parseInt(e.target.value) || 0 })}
                    className="bg-zinc-50 dark:bg-zinc-900/50 border-0 focus-visible:ring-1 focus-visible:ring-violet-500 rounded-xl shadow-sm"
                  />
                </div>
                <div className="space-y-3">
                  <Label className="text-zinc-600 dark:text-zinc-400 font-medium">Daily Cost Limit ($)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={quotaSettings.maxCostPerDay}
                    onChange={(e) => setQuotaSettings({ ...quotaSettings, maxCostPerDay: parseFloat(e.target.value) || 0 })}
                    className="bg-zinc-50 dark:bg-zinc-900/50 border-0 focus-visible:ring-1 focus-visible:ring-violet-500 rounded-xl shadow-sm"
                  />
                </div>
              </div>

              <div className="space-y-6">
                <div className="space-y-3">
                  <Label className="text-zinc-600 dark:text-zinc-400 font-medium">Monthly Token Limit</Label>
                  <Input
                    type="number"
                    value={quotaSettings.maxTokensPerMonth}
                    onChange={(e) => setQuotaSettings({ ...quotaSettings, maxTokensPerMonth: parseInt(e.target.value) || 0 })}
                    className="bg-zinc-50 dark:bg-zinc-900/50 border-0 focus-visible:ring-1 focus-visible:ring-violet-500 rounded-xl shadow-sm"
                  />
                </div>
                <div className="space-y-3">
                  <Label className="text-zinc-600 dark:text-zinc-400 font-medium">Monthly Cost Limit ($)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={quotaSettings.maxCostPerMonth}
                    onChange={(e) => setQuotaSettings({ ...quotaSettings, maxCostPerMonth: parseFloat(e.target.value) || 0 })}
                    className="bg-zinc-50 dark:bg-zinc-900/50 border-0 focus-visible:ring-1 focus-visible:ring-violet-500 rounded-xl shadow-sm"
                  />
                </div>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4 mt-8">
              <div className="flex items-center justify-between p-4 rounded-xl bg-zinc-50/50 dark:bg-zinc-900/30 border border-zinc-200/50 dark:border-zinc-800/50">
                <div>
                  <Label className="text-base font-medium text-zinc-900 dark:text-zinc-100">Alert Threshold (%)</Label>
                  <p className="text-sm text-zinc-500">Notify when usage hits this percentage.</p>
                </div>
                <Input
                  type="number"
                  min="50"
                  max="100"
                  value={quotaSettings.alertThreshold}
                  onChange={(e) => setQuotaSettings({ ...quotaSettings, alertThreshold: parseInt(e.target.value) || 80 })}
                  className="w-20 bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700 h-9"
                />
              </div>

              <div className="flex items-center justify-between p-4 rounded-xl bg-zinc-50/50 dark:bg-zinc-900/30 border border-zinc-200/50 dark:border-zinc-800/50">
                <div>
                  <Label className="text-base font-medium text-zinc-900 dark:text-zinc-100">Auto-Stop on Limit</Label>
                  <p className="text-sm text-zinc-500">Block requests when quota is reached.</p>
                </div>
                <Switch
                  checked={quotaSettings.autoStopOnLimit}
                  onCheckedChange={(checked) => setQuotaSettings({ ...quotaSettings, autoStopOnLimit: checked })}
                />
              </div>
            </div>

            <div className="mt-8 flex justify-end">
              <Button
                variant="outline"
                className="rounded-full border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                onClick={() => {
                  const report = aiService.exportUsageReport();
                  const blob = new Blob([report], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `ai-usage-report-${new Date().toISOString().split('T')[0]}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                  toast({
                    title: "Report Exported",
                    description: "Usage report exported successfully!"
                  });
                }}
              >
                <Download className="h-4 w-4 mr-2" />
                Export Report
              </Button>
            </div>
          </SettingsSection>
        </TabsContent>

        {/* Cache Settings Tab */}
        <TabsContent value="cache" className="animate-in fade-in slide-in-from-bottom-4 duration-500">
          <SettingsSection title="Cache Configuration" description="Optimize performance by caching AI responses.">
            <div className="space-y-6">
              <div className="flex items-center justify-between p-4 rounded-xl bg-zinc-50/50 dark:bg-zinc-900/30 border border-zinc-200/50 dark:border-zinc-800/50">
                <div>
                  <Label className="text-base font-medium text-zinc-900 dark:text-zinc-100">Enable Response Cache</Label>
                  <p className="text-sm text-zinc-500">Store responses locally to reduce API costs.</p>
                </div>
                <Switch
                  checked={cacheSettings.enableCache}
                  onCheckedChange={(checked) => setCacheSettings({ ...cacheSettings, enableCache: checked })}
                />
              </div>

              <div className="grid md:grid-cols-2 gap-8">
                <div className="space-y-3">
                  <Label className="text-zinc-600 dark:text-zinc-400 font-medium">Cache TTL (minutes)</Label>
                  <Input
                    type="number"
                    min="1"
                    max="1440"
                    value={cacheSettings.cacheTTL / 60000}
                    onChange={(e) => setCacheSettings({ ...cacheSettings, cacheTTL: parseInt(e.target.value) * 60000 })}
                    className="bg-zinc-50 dark:bg-zinc-900/50 border-0 focus-visible:ring-1 focus-visible:ring-violet-500 rounded-xl shadow-sm"
                  />
                </div>
                <div className="space-y-3">
                  <Label className="text-zinc-600 dark:text-zinc-400 font-medium">Max Cache Size (MB)</Label>
                  <Input
                    type="number"
                    min="10"
                    max="1000"
                    value={cacheSettings.maxCacheSize}
                    onChange={(e) => setCacheSettings({ ...cacheSettings, maxCacheSize: parseInt(e.target.value) })}
                    className="bg-zinc-50 dark:bg-zinc-900/50 border-0 focus-visible:ring-1 focus-visible:ring-violet-500 rounded-xl shadow-sm"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between p-4 rounded-xl bg-zinc-50/50 dark:bg-zinc-900/30 border border-zinc-200/50 dark:border-zinc-800/50">
                <div>
                  <Label className="text-base font-medium text-zinc-900 dark:text-zinc-100">Clear on Startup</Label>
                  <p className="text-sm text-zinc-500">Automatically flush cache when application restarts.</p>
                </div>
                <Switch
                  checked={cacheSettings.clearCacheOnStartup}
                  onCheckedChange={(checked) => setCacheSettings({ ...cacheSettings, clearCacheOnStartup: checked })}
                />
              </div>
            </div>
          </SettingsSection>

          <SettingsSection title="Storage Stats" description="Current cache utilization.">
            <div className="grid grid-cols-3 gap-4 mb-6">
              <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900/50 text-center border border-zinc-100 dark:border-zinc-800">
                <div className="text-2xl font-bold text-zinc-900 dark:text-white">{aiService.getCacheStats().size}</div>
                <div className="text-xs text-zinc-500 uppercase tracking-wide font-medium mt-1">Items Cached</div>
              </div>
              <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900/50 text-center border border-zinc-100 dark:border-zinc-800">
                <div className="text-2xl font-bold text-zinc-900 dark:text-white">{aiService.getCacheStats().hits}</div>
                <div className="text-xs text-zinc-500 uppercase tracking-wide font-medium mt-1">Total Hits</div>
              </div>
              <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900/50 text-center border border-zinc-100 dark:border-zinc-800">
                <div className="text-2xl font-bold text-zinc-900 dark:text-white">{stats.cacheHitRate.toFixed(1)}%</div>
                <div className="text-xs text-zinc-500 uppercase tracking-wide font-medium mt-1">Hit Rate</div>
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                variant="outline"
                onClick={() => {
                  aiService.clearCache();
                  loadStats();
                  toast({
                    title: "Cache Cleared",
                    description: "Response cache has been cleared successfully!"
                  });
                }}
                className="rounded-full border-red-200 text-red-600 hover:bg-red-50 hover:border-red-300"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Clear Cache Storage
              </Button>
            </div>
          </SettingsSection>
        </TabsContent>

        {/* Integrations Tab */}
        <TabsContent value="integrations" className="animate-in fade-in slide-in-from-bottom-4 duration-500">
          <SettingsSection title="Webhooks" description="Connect AI Hub to external services.">
            <div className="space-y-6">
              <div className="flex items-center justify-between py-2">
                <Label className="text-base font-medium text-zinc-900 dark:text-zinc-100">Enable Webhooks</Label>
                <Switch
                  checked={integrationSettings.enableWebhooks}
                  onCheckedChange={(checked) => setIntegrationSettings({ ...integrationSettings, enableWebhooks: checked })}
                />
              </div>
              {integrationSettings.enableWebhooks && (
                <div className="animate-in fade-in slide-in-from-top-2">
                  <Label className="text-zinc-600 dark:text-zinc-400 font-medium mb-2 block">Webhook URL</Label>
                  <Input
                    type="url"
                    placeholder="https://your-webhook-endpoint.com"
                    value={integrationSettings.webhookUrl}
                    onChange={(e) => setIntegrationSettings({ ...integrationSettings, webhookUrl: e.target.value })}
                    className="bg-zinc-50 dark:bg-zinc-900/50 border-0 focus-visible:ring-1 focus-visible:ring-violet-500 rounded-xl shadow-sm font-mono text-sm"
                  />
                </div>
              )}
            </div>
          </SettingsSection>

          <SettingsSection title="Slack Integration" description="Get notifications directly in your workspace.">
            <div className="space-y-6">
              <div className="flex items-center justify-between py-2">
                <Label className="text-base font-medium text-zinc-900 dark:text-zinc-100">Enable Slack Notifications</Label>
                <Switch
                  checked={integrationSettings.enableSlackIntegration}
                  onCheckedChange={(checked) => setIntegrationSettings({ ...integrationSettings, enableSlackIntegration: checked })}
                />
              </div>
              {integrationSettings.enableSlackIntegration && (
                <div className="animate-in fade-in slide-in-from-top-2">
                  <Label className="text-zinc-600 dark:text-zinc-400 font-medium mb-2 block">Slack Webhook URL</Label>
                  <Input
                    type="url"
                    placeholder="https://hooks.slack.com/services/..."
                    value={integrationSettings.slackWebhookUrl}
                    onChange={(e) => setIntegrationSettings({ ...integrationSettings, slackWebhookUrl: e.target.value })}
                    className="bg-zinc-50 dark:bg-zinc-900/50 border-0 focus-visible:ring-1 focus-visible:ring-violet-500 rounded-xl shadow-sm font-mono text-sm"
                  />
                </div>
              )}
            </div>
          </SettingsSection>
        </TabsContent>

        {/* About Tab */}
        <TabsContent value="about" className="animate-in fade-in slide-in -from-bottom-4 duration-500">
          <SettingsSection title="System Information" description="Details about the current AI Hub build.">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-100 dark:border-zinc-800">
                <span className="text-xs font-medium text-zinc-500 uppercase tracking-wider">Version</span>
                <p className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">1.0.0</p>
              </div>
              <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-100 dark:border-zinc-800">
                <span className="text-xs font-medium text-zinc-500 uppercase tracking-wider">Requests</span>
                <p className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">{stats.totalRequests.toLocaleString()}</p>
              </div>
              <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-100 dark:border-zinc-800">
                <span className="text-xs font-medium text-zinc-500 uppercase tracking-wider">Tokens</span>
                <p className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">{stats.totalTokensUsed.toLocaleString()}</p>
              </div>
              <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-100 dark:border-zinc-800">
                <span className="text-xs font-medium text-zinc-500 uppercase tracking-wider">Cost</span>
                <p className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">${stats.totalCost.toFixed(2)}</p>
              </div>
            </div>
          </SettingsSection>

          <SettingsSection title="Data Management" description="Backup or restore your configuration.">
            <div className="flex gap-4">
              <Button variant="outline" onClick={handleExportSettings} className="rounded-xl border-zinc-200 dark:border-zinc-800 h-12 px-6">
                <Download className="h-4 w-4 mr-2" />
                Export Settings
              </Button>

              <div className="relative">
                <input
                  type="file"
                  accept=".json"
                  onChange={handleImportSettings}
                  className="hidden"
                  id="import-settings"
                />
                <Button variant="outline" asChild className="rounded-xl border-zinc-200 dark:border-zinc-800 h-12 px-6 cursor-pointer hover:bg-zinc-50">
                  <label htmlFor="import-settings">
                    <Upload className="h-4 w-4 mr-2" />
                    Import Settings
                  </label>
                </Button>
              </div>
            </div>
          </SettingsSection>
        </TabsContent>
      </Tabs>

      {/* Floating Save Button */}
      <div className="fixed bottom-6 right-6 z-50">
        <Button
          onClick={handleSaveAllSettings}
          disabled={isSaving}
          size="lg"
          className="rounded-full shadow-2xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 hover:scale-105 transition-all px-8 h-14 text-base font-semibold"
        >
          <Save className={`h-5 w-5 mr-2 ${isSaving ? 'animate-spin' : ''}`} />
          Save Changes
        </Button>
      </div>
    </div>
  );
};

export default AISettingsPage;