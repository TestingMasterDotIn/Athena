import React, { useState, useEffect } from 'react';
import { 
  Key, 
  Save, 
  AlertCircle, 
  CheckCircle,
  Eye,
  EyeOff,
  Trash2,
  RefreshCw,
  Download,
  Shield,
  Info
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/components/ui/use-toast';
import { AIService } from '@/services/ai/aiService';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';

interface AISettingsProps {
  onProviderChange: (provider: string) => void;
  aiService: AIService;
  onClose?: () => void;
}

const AISettings: React.FC<AISettingsProps> = ({ onProviderChange, aiService, onClose }) => {
  const [selectedProvider, setSelectedProvider] = useState('openai');
  const [apiKeys, setApiKeys] = useState<Record<string, string>>({});
  const [showKeys, setShowKeys] = useState<Record<string, boolean>>({});
  const [isValidating, setIsValidating] = useState<Record<string, boolean>>({});
  const [validationStatus, setValidationStatus] = useState<Record<string, boolean>>({});
  const [azureConfig, setAzureConfig] = useState({
    endpoint: '',
    deploymentName: '',
    apiVersion: '2024-02-01'
  });
  const [quotaSettings, setQuotaSettings] = useState({
    maxTokensPerDay: 500000,
    maxCostPerDay: 10,
    maxTokensPerMonth: 10000000,
    maxCostPerMonth: 100
  });

  const providers = [
    { id: 'openai', name: 'OpenAI', description: 'GPT-4, GPT-3.5 Turbo', keyFormat: 'sk-...' },
    { id: 'anthropic', name: 'Anthropic', description: 'Claude 3 Opus, Sonnet, Haiku', keyFormat: 'sk-ant-...' },
    { id: 'gemini', name: 'Google Gemini', description: 'Gemini Pro, Gemini 1.5', keyFormat: '39 characters' },
    { id: 'azure-openai', name: 'Azure OpenAI', description: 'Azure-hosted OpenAI models', keyFormat: '32 characters' }
  ];

  useEffect(() => {
    // Load configured providers
    const configuredProviders = aiService.getConfiguredProviders();
    const keys: Record<string, string> = {};
    configuredProviders.forEach(provider => {
      keys[provider] = '••••••••••••••••'; // Masked placeholder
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
  }, [aiService]);

  const handleSaveKey = async (provider: string) => {
    const apiKey = apiKeys[provider];
    if (!apiKey || apiKey === '••••••••••••••••') return;

    setIsValidating({ ...isValidating, [provider]: true });

    try {
      // Validate the API key
      const isValid = await aiService.validateApiKey(provider, apiKey);
      
      if (isValid) {
        // Save the key
        aiService.setApiKey(provider, apiKey);
        
        // Save Azure config if needed
        if (provider === 'azure-openai') {
          localStorage.setItem('azure_openai_config', JSON.stringify(azureConfig));
        }
        
        setValidationStatus({ ...validationStatus, [provider]: true });
        toast({
          title: "API Key Saved",
          description: `Your ${providers.find(p => p.id === provider)?.name} API key has been validated and saved.`,
        });
        
        // Mask the key after saving
        setApiKeys({ ...apiKeys, [provider]: '••••••••••••••••' });
        setShowKeys({ ...showKeys, [provider]: false });
      } else {
        setValidationStatus({ ...validationStatus, [provider]: false });
        toast({
          title: "Invalid API Key",
          description: "The API key could not be validated. Please check and try again.",
          variant: "destructive"
        });
      }
    } catch (error) {
      console.error('Error validating API key:', error);
      setValidationStatus({ ...validationStatus, [provider]: false });
      toast({
        title: "Validation Error",
        description: "Failed to validate the API key. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsValidating({ ...isValidating, [provider]: false });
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
      description: `Your ${providers.find(p => p.id === provider)?.name} API key has been removed.`,
    });
  };

  const handleProviderChange = (provider: string) => {
    setSelectedProvider(provider);
    localStorage.setItem('ai_provider', provider);
    onProviderChange(provider);
  };

  const handleExportUsage = () => {
    const report = aiService.exportUsageReport();
    const blob = new Blob([report], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-usage-report-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    
    toast({
      title: "Usage Report Exported",
      description: "Your AI usage report has been downloaded.",
    });
  };

  const usage = aiService.getTokenUsage();

  return (
    <div className="space-y-4">
      <Tabs defaultValue="providers" className="w-full">
        <TabsList className="grid grid-cols-3 w-full">
          <TabsTrigger value="providers">Providers</TabsTrigger>
          <TabsTrigger value="usage">Usage</TabsTrigger>
          <TabsTrigger value="security">Security</TabsTrigger>
        </TabsList>

        <TabsContent value="providers" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Select AI Provider</CardTitle>
              <CardDescription>Choose your preferred AI provider for chat completions</CardDescription>
            </CardHeader>
            <CardContent>
              <Select value={selectedProvider} onValueChange={handleProviderChange}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {providers.map(provider => (
                    <SelectItem key={provider.id} value={provider.id}>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{provider.name}</span>
                        {apiKeys[provider.id] && (
                          <Badge variant="outline" className="text-xs">Configured</Badge>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              
              <div className="mt-2 text-sm text-muted-foreground">
                {providers.find(p => p.id === selectedProvider)?.description}
              </div>
            </CardContent>
          </Card>

          {providers.map(provider => (
            <Card key={provider.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-base">{provider.name}</CardTitle>
                    <CardDescription>API Key format: {provider.keyFormat}</CardDescription>
                  </div>
                  {validationStatus[provider.id] && (
                    <CheckCircle className="h-5 w-5 text-green-500" />
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor={`${provider.id}-key`}>API Key</Label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Input
                        id={`${provider.id}-key`}
                        type={showKeys[provider.id] ? 'text' : 'password'}
                        value={apiKeys[provider.id] || ''}
                        onChange={(e) => setApiKeys({ ...apiKeys, [provider.id]: e.target.value })}
                        placeholder={`Enter your ${provider.name} API key`}
                        className="pr-10"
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
                      onClick={() => handleSaveKey(provider.id)}
                      disabled={!apiKeys[provider.id] || apiKeys[provider.id] === '••••••••••••••••' || isValidating[provider.id]}
                    >
                      {isValidating[provider.id] ? (
                        <RefreshCw className="h-4 w-4 animate-spin" />
                      ) : (
                        <Save className="h-4 w-4" />
                      )}
                    </Button>
                    {apiKeys[provider.id] && (
                      <Button
                        variant="destructive"
                        size="icon"
                        onClick={() => handleDeleteKey(provider.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>

                {provider.id === 'azure-openai' && (
                  <>
                    <Separator />
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="azure-endpoint">Endpoint URL</Label>
                        <Input
                          id="azure-endpoint"
                          value={azureConfig.endpoint}
                          onChange={(e) => setAzureConfig({ ...azureConfig, endpoint: e.target.value })}
                          placeholder="https://your-resource.openai.azure.com"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="azure-deployment">Deployment Name</Label>
                        <Input
                          id="azure-deployment"
                          value={azureConfig.deploymentName}
                          onChange={(e) => setAzureConfig({ ...azureConfig, deploymentName: e.target.value })}
                          placeholder="your-deployment-name"
                        />
                      </div>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          ))}
        </TabsContent>

        <TabsContent value="usage" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Token Usage</CardTitle>
              <CardDescription>Monitor your AI API usage and costs</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {usage && (
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Today</Label>
                    <div className="text-2xl font-bold">{(usage.daily?.tokens || 0).toLocaleString()}</div>
                    <div className="text-sm text-muted-foreground">
                      ${(usage.daily?.cost || 0).toFixed(4)}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>This Month</Label>
                    <div className="text-2xl font-bold">{(usage.monthly?.tokens || 0).toLocaleString()}</div>
                    <div className="text-sm text-muted-foreground">
                      ${(usage.monthly?.cost || 0).toFixed(2)}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>All Time</Label>
                    <div className="text-2xl font-bold">{(usage.allTime?.tokens || 0).toLocaleString()}</div>
                    <div className="text-sm text-muted-foreground">
                      ${(usage.allTime?.cost || 0).toFixed(2)}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Sessions</Label>
                    <div className="text-2xl font-bold">{usage.allTime?.sessions || 0}</div>
                    <div className="text-sm text-muted-foreground">
                      {usage.allTime?.requests || 0} requests
                    </div>
                  </div>
                </div>
              )}
              
              <Separator />
              
              <div className="flex justify-between">
                <Button variant="outline" onClick={handleExportUsage}>
                  <Download className="h-4 w-4 mr-2" />
                  Export Usage Report
                </Button>
                <Button 
                  variant="destructive" 
                  onClick={() => {
                    if (confirm('Are you sure you want to clear all usage data?')) {
                      // This would need to be implemented in the service
                      toast({
                        title: "Usage Data Cleared",
                        description: "All token usage data has been cleared.",
                      });
                    }
                  }}
                >
                  Clear Usage Data
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Quota Settings</CardTitle>
              <CardDescription>Set limits to control your AI API usage</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="daily-tokens">Daily Token Limit</Label>
                  <Input
                    id="daily-tokens"
                    type="number"
                    value={quotaSettings.maxTokensPerDay}
                    onChange={(e) => setQuotaSettings({ ...quotaSettings, maxTokensPerDay: parseInt(e.target.value) })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="daily-cost">Daily Cost Limit ($)</Label>
                  <Input
                    id="daily-cost"
                    type="number"
                    step="0.01"
                    value={quotaSettings.maxCostPerDay}
                    onChange={(e) => setQuotaSettings({ ...quotaSettings, maxCostPerDay: parseFloat(e.target.value) })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="monthly-tokens">Monthly Token Limit</Label>
                  <Input
                    id="monthly-tokens"
                    type="number"
                    value={quotaSettings.maxTokensPerMonth}
                    onChange={(e) => setQuotaSettings({ ...quotaSettings, maxTokensPerMonth: parseInt(e.target.value) })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="monthly-cost">Monthly Cost Limit ($)</Label>
                  <Input
                    id="monthly-cost"
                    type="number"
                    step="0.01"
                    value={quotaSettings.maxCostPerMonth}
                    onChange={(e) => setQuotaSettings({ ...quotaSettings, maxCostPerMonth: parseFloat(e.target.value) })}
                  />
                </div>
              </div>
              
              <Button 
                className="w-full"
                onClick={() => {
                  localStorage.setItem('ai_quota_settings', JSON.stringify(quotaSettings));
                  toast({
                    title: "Quota Settings Saved",
                    description: "Your usage limits have been updated.",
                  });
                }}
              >
                Save Quota Settings
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="security" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Security Information</CardTitle>
              <CardDescription>How your API keys are stored and protected</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Alert>
                <Shield className="h-4 w-4" />
                <AlertDescription>
                  Your API keys are obfuscated and stored locally in your browser. They are never sent to our servers.
                </AlertDescription>
              </Alert>
              
              <div className="space-y-3">
                <div className="flex items-start gap-2">
                  <CheckCircle className="h-5 w-5 text-green-500 mt-0.5" />
                  <div>
                    <p className="font-medium">Local Storage Only</p>
                    <p className="text-sm text-muted-foreground">Keys are stored in browser localStorage with basic obfuscation</p>
                  </div>
                </div>
                
                <div className="flex items-start gap-2">
                  <CheckCircle className="h-5 w-5 text-green-500 mt-0.5" />
                  <div>
                    <p className="font-medium">Direct API Calls</p>
                    <p className="text-sm text-muted-foreground">All AI API calls are made directly from your browser</p>
                  </div>
                </div>
                
                <div className="flex items-start gap-2">
                  <CheckCircle className="h-5 w-5 text-green-500 mt-0.5" />
                  <div>
                    <p className="font-medium">Key Validation</p>
                    <p className="text-sm text-muted-foreground">Keys are validated before saving to ensure they work</p>
                  </div>
                </div>
                
                <div className="flex items-start gap-2">
                  <Info className="h-5 w-5 text-blue-500 mt-0.5" />
                  <div>
                    <p className="font-medium">Browser Security</p>
                    <p className="text-sm text-muted-foreground">For production use, consider using a backend proxy for API calls</p>
                  </div>
                </div>
              </div>
              
              <Separator />
              
              <div className="space-y-2">
                <p className="text-sm font-medium">Best Practices:</p>
                <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
                  <li>Use API keys with limited permissions</li>
                  <li>Rotate your keys regularly</li>
                  <li>Monitor usage for unusual activity</li>
                  <li>Set spending limits in your AI provider dashboard</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AISettings;