import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { 
  Save, 
  TestTube, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle,
  Info,
  Key,
  Eye,
  EyeOff,
  Trash2,
  RefreshCw,
  Download,
  Shield,
  Brain,
  Sparkles,
  Activity,
  DollarSign,
  ExternalLink,
  TrendingUp,
  Database,
  Cloud,
  Settings,
  Link2,
  Upload,
  ArrowLeft
} from 'lucide-react';
import { AIService } from '@/services/ai/aiService';
import { useToast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';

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
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-4 mb-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate('/AI')}
              className="rounded-full hover:bg-purple-100 dark:hover:bg-purple-900/50"
              title="Back to AI Hub"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">AI Hub Settings</h2>
          </div>
          <p className="text-gray-600 dark:text-gray-400 ml-12">
            Configure AI providers, manage API keys, and monitor usage
          </p>
        </div>
      </div>

      <Tabs defaultValue="providers" className="space-y-6">
        <TabsList className="grid grid-cols-6 w-full max-w-4xl">
          <TabsTrigger value="providers">Providers</TabsTrigger>
          <TabsTrigger value="generation">Generation</TabsTrigger>
          <TabsTrigger value="usage">Usage & Quotas</TabsTrigger>
          <TabsTrigger value="cache">Cache</TabsTrigger>
          <TabsTrigger value="integrations">Integrations</TabsTrigger>
          <TabsTrigger value="about">About</TabsTrigger>
        </TabsList>

        {/* Providers Tab */}
        <TabsContent value="providers" className="space-y-6">
          {/* Default Provider Selection */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Brain className="h-5 w-5" />
                Default AI Provider
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Select Default Provider</Label>
                  <Select value={selectedProvider} onValueChange={setSelectedProvider}>
                    <SelectTrigger className="w-[250px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {providers.map(provider => (
                        <SelectItem key={provider.id} value={provider.id}>
                          <div className="flex items-center gap-2">
                            <span>{provider.name}</span>
                            {validationStatus[provider.id] && (
                              <CheckCircle2 className="h-3 w-3 text-green-500" />
                            )}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    This provider will be used by default for AI operations
                  </p>
                </div>

                <div className="space-y-2">
                  <Label>Model Selection</Label>
                  <Select 
                    value={modelPreferences[selectedProvider]} 
                    onValueChange={(value) => setModelPreferences({...modelPreferences, [selectedProvider]: value})}
                  >
                    <SelectTrigger className="w-[250px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {providers.find(p => p.id === selectedProvider)?.models.map(model => (
                        <SelectItem key={model} value={model}>
                          {model}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* API Keys Configuration - Only show selected provider */}
          {providers.filter(provider => provider.id === selectedProvider).map(provider => (
            <Card key={provider.id}>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Key className="h-5 w-5" />
                    {provider.name} Configuration
                  </div>
                  {validationStatus[provider.id] && (
                    <Badge variant="outline" className="text-green-600 border-green-600">
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      Configured
                    </Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {provider.id === 'azure-openai' && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor={`${provider.id}-endpoint`}>Endpoint URL</Label>
                      <Input
                        id={`${provider.id}-endpoint`}
                        placeholder="https://your-resource.openai.azure.com"
                        value={azureConfig.endpoint}
                        onChange={(e) => setAzureConfig({ ...azureConfig, endpoint: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor={`${provider.id}-deployment`}>Deployment Name</Label>
                      <Input
                        id={`${provider.id}-deployment`}
                        placeholder="your-deployment-name"
                        value={azureConfig.deploymentName}
                        onChange={(e) => setAzureConfig({ ...azureConfig, deploymentName: e.target.value })}
                      />
                    </div>
                  </>
                )}
                
                <div className="space-y-2">
                  <Label htmlFor={`${provider.id}-key`}>API Key</Label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Input
                        id={`${provider.id}-key`}
                        type={showKeys[provider.id] ? 'text' : 'password'}
                        placeholder={`Enter your ${provider.name} API key`}
                        value={apiKeys[provider.id] || ''}
                        onChange={(e) => setApiKeys({ ...apiKeys, [provider.id]: e.target.value })}
                        className="pr-10 font-mono"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-0 top-0 h-full px-3"
                        onClick={() => setShowKeys({ ...showKeys, [provider.id]: !showKeys[provider.id] })}
                      >
                        {showKeys[provider.id] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                    </div>
                    <Button
                      onClick={() => validateApiKey(provider.id)}
                      disabled={!apiKeys[provider.id] || apiKeys[provider.id] === '••••••••••••••••' || isValidating[provider.id]}
                      variant="outline"
                      size="icon"
                    >
                      <TestTube className={`h-4 w-4 ${isValidating[provider.id] ? 'animate-spin' : ''}`} />
                    </Button>
                    <Button
                      onClick={() => handleSaveKey(provider.id)}
                      disabled={!apiKeys[provider.id] || apiKeys[provider.id] === '••••••••••••••••'}
                      variant="outline"
                      size="icon"
                    >
                      <Save className="h-4 w-4" />
                    </Button>
                    {apiKeys[provider.id] && (
                      <Button
                        variant="outline"
                        size="icon"
                        onClick={() => handleDeleteKey(provider.id)}
                        className="text-red-500 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  <p className="text-sm text-gray-600 dark:text-gray-400 flex items-start gap-2">
                    <Info className="h-4 w-4 mt-0.5 flex-shrink-0" />
                    <span>
                      Key format: <code className="bg-gray-100 dark:bg-gray-800 px-1 rounded">{provider.keyFormat}</code>
                      {provider.id === 'openai' && (
                        <>
                          {' - '}
                          <a 
                            href="https://platform.openai.com/api-keys" 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="text-blue-500 hover:text-blue-600 inline-flex items-center gap-1"
                          >
                            Get API Key <ExternalLink className="h-3 w-3" />
                          </a>
                        </>
                      )}
                    </span>
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        {/* Generation Settings Tab */}
        <TabsContent value="generation" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5" />
                Generation Settings
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="temperature">Temperature</Label>
                  <Input
                    id="temperature"
                    type="number"
                    min="0"
                    max="2"
                    step="0.1"
                    value={generationSettings.temperature}
                    onChange={(e) => setGenerationSettings({ ...generationSettings, temperature: parseFloat(e.target.value) })}
                  />
                  <p className="text-xs text-gray-600 dark:text-gray-400">Controls randomness (0-2)</p>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="maxTokens">Max Tokens</Label>
                  <Input
                    id="maxTokens"
                    type="number"
                    min="100"
                    max="8000"
                    value={generationSettings.maxTokens}
                    onChange={(e) => setGenerationSettings({ ...generationSettings, maxTokens: parseInt(e.target.value) })}
                  />
                  <p className="text-xs text-gray-600 dark:text-gray-400">Maximum response length</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="topP">Top P</Label>
                  <Input
                    id="topP"
                    type="number"
                    min="0"
                    max="1"
                    step="0.1"
                    value={generationSettings.topP}
                    onChange={(e) => setGenerationSettings({ ...generationSettings, topP: parseFloat(e.target.value) })}
                  />
                  <p className="text-xs text-gray-600 dark:text-gray-400">Nucleus sampling (0-1)</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="maxRetries">Max Retries</Label>
                  <Input
                    id="maxRetries"
                    type="number"
                    min="0"
                    max="5"
                    value={generationSettings.maxRetries}
                    onChange={(e) => setGenerationSettings({ ...generationSettings, maxRetries: parseInt(e.target.value) })}
                  />
                  <p className="text-xs text-gray-600 dark:text-gray-400">Retry failed requests</p>
                </div>
              </div>

              <Separator />

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Stream Responses</Label>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Show responses as they generate</p>
                  </div>
                  <Switch
                    checked={generationSettings.streamResponses}
                    onCheckedChange={(checked) => setGenerationSettings({ ...generationSettings, streamResponses: checked })}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Include Test Context</Label>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Automatically include test data in prompts</p>
                  </div>
                  <Switch
                    checked={generationSettings.includeTestContext}
                    onCheckedChange={(checked) => setGenerationSettings({ ...generationSettings, includeTestContext: checked })}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Auto Retry on Error</Label>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Automatically retry failed requests</p>
                  </div>
                  <Switch
                    checked={generationSettings.autoRetryOnError}
                    onCheckedChange={(checked) => setGenerationSettings({ ...generationSettings, autoRetryOnError: checked })}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Usage & Quotas Tab */}
        <TabsContent value="usage" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5" />
                Current Usage
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-4">
                <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-gray-600 dark:text-gray-400">Today</span>
                    <TrendingUp className="h-4 w-4 text-blue-500" />
                  </div>
                  <div className="text-2xl font-bold">{(usage?.daily?.tokens || 0).toLocaleString()}</div>
                  <div className="text-sm text-gray-600 dark:text-gray-400">
                    ${(usage?.daily?.cost || 0).toFixed(4)}
                  </div>
                </div>
                
                <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-gray-600 dark:text-gray-400">This Month</span>
                    <Activity className="h-4 w-4 text-green-500" />
                  </div>
                  <div className="text-2xl font-bold">{(usage?.monthly?.tokens || 0).toLocaleString()}</div>
                  <div className="text-sm text-gray-600 dark:text-gray-400">
                    ${(usage?.monthly?.cost || 0).toFixed(2)}
                  </div>
                </div>
                
                <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-gray-600 dark:text-gray-400">All Time</span>
                    <DollarSign className="h-4 w-4 text-purple-500" />
                  </div>
                  <div className="text-2xl font-bold">{(usage?.allTime?.tokens || 0).toLocaleString()}</div>
                  <div className="text-sm text-gray-600 dark:text-gray-400">
                    ${(usage?.allTime?.cost || 0).toFixed(2)}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                Quota Limits
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="daily-tokens">Daily Token Limit</Label>
                  <Input
                    id="daily-tokens"
                    type="number"
                    value={quotaSettings.maxTokensPerDay}
                    onChange={(e) => setQuotaSettings({ ...quotaSettings, maxTokensPerDay: parseInt(e.target.value) || 0 })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="daily-cost">Daily Cost Limit ($)</Label>
                  <Input
                    id="daily-cost"
                    type="number"
                    step="0.01"
                    value={quotaSettings.maxCostPerDay}
                    onChange={(e) => setQuotaSettings({ ...quotaSettings, maxCostPerDay: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="monthly-tokens">Monthly Token Limit</Label>
                  <Input
                    id="monthly-tokens"
                    type="number"
                    value={quotaSettings.maxTokensPerMonth}
                    onChange={(e) => setQuotaSettings({ ...quotaSettings, maxTokensPerMonth: parseInt(e.target.value) || 0 })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="monthly-cost">Monthly Cost Limit ($)</Label>
                  <Input
                    id="monthly-cost"
                    type="number"
                    step="0.01"
                    value={quotaSettings.maxCostPerMonth}
                    onChange={(e) => setQuotaSettings({ ...quotaSettings, maxCostPerMonth: parseFloat(e.target.value) || 0 })}
                  />
                </div>
              </div>

              <Separator />

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Alert Threshold (%)</Label>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Alert when usage reaches this percentage</p>
                  </div>
                  <Input
                    type="number"
                    min="50"
                    max="100"
                    value={quotaSettings.alertThreshold}
                    onChange={(e) => setQuotaSettings({ ...quotaSettings, alertThreshold: parseInt(e.target.value) || 80 })}
                    className="w-20"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>Auto Stop on Limit</Label>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Stop requests when quota is reached</p>
                  </div>
                  <Switch
                    checked={quotaSettings.autoStopOnLimit}
                    onCheckedChange={(checked) => setQuotaSettings({ ...quotaSettings, autoStopOnLimit: checked })}
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <Button 
                  variant="outline"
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
                  Export Usage Report
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Cache Settings Tab */}
        <TabsContent value="cache" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Database className="h-5 w-5" />
                Cache Configuration
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Enable Response Cache</Label>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Cache AI responses to reduce API calls</p>
                </div>
                <Switch
                  checked={cacheSettings.enableCache}
                  onCheckedChange={(checked) => setCacheSettings({ ...cacheSettings, enableCache: checked })}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="cacheTTL">Cache TTL (minutes)</Label>
                  <Input
                    id="cacheTTL"
                    type="number"
                    min="1"
                    max="1440"
                    value={cacheSettings.cacheTTL / 60000}
                    onChange={(e) => setCacheSettings({ ...cacheSettings, cacheTTL: parseInt(e.target.value) * 60000 })}
                  />
                  <p className="text-xs text-gray-600 dark:text-gray-400">How long to keep cached responses</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="maxCacheSize">Max Cache Size (MB)</Label>
                  <Input
                    id="maxCacheSize"
                    type="number"
                    min="10"
                    max="1000"
                    value={cacheSettings.maxCacheSize}
                    onChange={(e) => setCacheSettings({ ...cacheSettings, maxCacheSize: parseInt(e.target.value) })}
                  />
                  <p className="text-xs text-gray-600 dark:text-gray-400">Maximum cache storage size</p>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Clear Cache on Startup</Label>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Clear all cached responses when app starts</p>
                </div>
                <Switch
                  checked={cacheSettings.clearCacheOnStartup}
                  onCheckedChange={(checked) => setCacheSettings({ ...cacheSettings, clearCacheOnStartup: checked })}
                />
              </div>

              <Separator />

              <div className="space-y-2">
                <Label>Cache Statistics</Label>
                <div className="grid grid-cols-3 gap-4">
                  <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded">
                    <p className="text-sm text-gray-600 dark:text-gray-400">Cache Size</p>
                    <p className="text-lg font-semibold">{aiService.getCacheStats().size} items</p>
                  </div>
                  <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded">
                    <p className="text-sm text-gray-600 dark:text-gray-400">Cache Hits</p>
                    <p className="text-lg font-semibold">{aiService.getCacheStats().hits}</p>
                  </div>
                  <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded">
                    <p className="text-sm text-gray-600 dark:text-gray-400">Hit Rate</p>
                    <p className="text-lg font-semibold">{stats.cacheHitRate.toFixed(1)}%</p>
                  </div>
                </div>
              </div>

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
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Clear Cache
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Integrations Tab */}
        <TabsContent value="integrations" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Link2 className="h-5 w-5" />
                Webhook Integration
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Enable Webhooks</Label>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Send AI events to webhook endpoint</p>
                </div>
                <Switch
                  checked={integrationSettings.enableWebhooks}
                  onCheckedChange={(checked) => setIntegrationSettings({ ...integrationSettings, enableWebhooks: checked })}
                />
              </div>

              {integrationSettings.enableWebhooks && (
                <div className="space-y-2">
                  <Label htmlFor="webhookUrl">Webhook URL</Label>
                  <Input
                    id="webhookUrl"
                    type="url"
                    placeholder="https://your-webhook-endpoint.com"
                    value={integrationSettings.webhookUrl}
                    onChange={(e) => setIntegrationSettings({ ...integrationSettings, webhookUrl: e.target.value })}
                  />
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Cloud className="h-5 w-5" />
                Slack Integration
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Enable Slack Notifications</Label>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Send important alerts to Slack</p>
                </div>
                <Switch
                  checked={integrationSettings.enableSlackIntegration}
                  onCheckedChange={(checked) => setIntegrationSettings({ ...integrationSettings, enableSlackIntegration: checked })}
                />
              </div>

              {integrationSettings.enableSlackIntegration && (
                <div className="space-y-2">
                  <Label htmlFor="slackWebhook">Slack Webhook URL</Label>
                  <Input
                    id="slackWebhook"
                    type="url"
                    placeholder="https://hooks.slack.com/services/..."
                    value={integrationSettings.slackWebhookUrl}
                    onChange={(e) => setIntegrationSettings({ ...integrationSettings, slackWebhookUrl: e.target.value })}
                  />
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* About Tab */}
        <TabsContent value="about" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>About AI Hub</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <h3 className="font-semibold">Version</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">AI Hub v1.0.0</p>
              </div>

              <Separator />

              <div className="space-y-2">
                <h3 className="font-semibold">Statistics</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-gray-600 dark:text-gray-400">Total Requests</p>
                    <p className="font-semibold">{stats.totalRequests.toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-gray-600 dark:text-gray-400">Total Tokens Used</p>
                    <p className="font-semibold">{stats.totalTokensUsed.toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-gray-600 dark:text-gray-400">Total Cost</p>
                    <p className="font-semibold">${stats.totalCost.toFixed(2)}</p>
                  </div>
                  <div>
                    <p className="text-gray-600 dark:text-gray-400">Cache Hit Rate</p>
                    <p className="font-semibold">{stats.cacheHitRate.toFixed(1)}%</p>
                  </div>
                </div>
              </div>

              <Separator />

              <div className="space-y-4">
                <h3 className="font-semibold">Import/Export Settings</h3>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={handleExportSettings}>
                    <Download className="h-4 w-4 mr-2" />
                    Export Settings
                  </Button>
                  <div>
                    <input
                      type="file"
                      accept=".json"
                      onChange={handleImportSettings}
                      className="hidden"
                      id="import-settings"
                    />
                    <Button variant="outline" asChild>
                      <label htmlFor="import-settings" className="cursor-pointer">
                        <Upload className="h-4 w-4 mr-2" />
                        Import Settings
                      </label>
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Save Button */}
      <div className="flex justify-end gap-4 pt-4">
        <Button 
          onClick={handleSaveAllSettings} 
          disabled={isSaving}
          className="bg-purple-500 hover:bg-purple-600 text-white"
        >
          <Save className={`h-4 w-4 mr-2 ${isSaving ? 'animate-spin' : ''}`} />
          Save All Settings
        </Button>
      </div>
    </div>
  );
};

export default AISettingsPage;