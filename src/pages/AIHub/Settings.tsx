import React, { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { motion } from 'framer-motion';
import {
  Settings, CheckCircle2, XCircle, RefreshCw,
  Wifi, Sliders, Shield, Trash2, Download,
  Gauge, Thermometer, Hash, ArrowLeft
} from 'lucide-react';
import { useCopilotStatus } from '@/hooks/useCopilotStatus';
import { getAIHubService } from '@/services/ai/aiHubService';
import type { AIHubSettings } from '@/services/ai/aiHubTypes';
import { DEFAULT_AI_HUB_SETTINGS } from '@/services/ai/aiHubTypes';
import { useToast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';

const SETTINGS_KEY = 'Playwright-ai-hub-settings';

const Section = ({ children, title, description }: { children: React.ReactNode; title: string; description?: string }) => (
  <div className="space-y-6 mb-10">
    <div className="space-y-1">
      <h3 className="text-lg font-medium text-zinc-900 dark:text-zinc-100">{title}</h3>
      {description && <p className="text-sm text-zinc-500 dark:text-zinc-400">{description}</p>}
    </div>
    <div className="space-y-4">{children}</div>
    <Separator className="bg-zinc-200 dark:bg-zinc-800/50" />
  </div>
);

const AISettingsPage = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const { configured, checking, refresh } = useCopilotStatus();
  const service = getAIHubService();

  const [tab, setTab] = useState<'connection' | 'generation' | 'limits'>('connection');
  const [settings, setSettings] = useState<AIHubSettings>(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_KEY);
      return saved ? { ...DEFAULT_AI_HUB_SETTINGS, ...JSON.parse(saved) } : DEFAULT_AI_HUB_SETTINGS;
    } catch { return DEFAULT_AI_HUB_SETTINGS; }
  });
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const saveSettings = (updates: Partial<AIHubSettings>) => {
    const next = { ...settings, ...updates };
    setSettings(next);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    toast({ title: 'Settings saved' });
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      await refresh();
      // Small delay to let status update
      await new Promise(r => setTimeout(r, 500));
      setTestResult({ ok: true, message: 'GitHub Copilot is connected and ready.' });
    } catch (e) {
      setTestResult({ ok: false, message: 'Could not connect to GitHub Copilot. Check your GITHUB_COPILOT_TOKEN.' });
    } finally {
      setIsTesting(false);
    }
  };

  const handleClearAllData = () => {
    service.clearUsageRecords();
    // Clear sessions
    const sessions = service.getSessions();
    sessions.forEach(s => service.deleteSession(s.id));
    localStorage.removeItem(SETTINGS_KEY);
    setSettings(DEFAULT_AI_HUB_SETTINGS);
    toast({ title: 'All AI data cleared', description: 'Usage records, sessions, and settings have been reset.' });
  };

  const handleExportData = () => {
    const exportData = {
      settings,
      usageRecords: service.getUsageRecords(),
      sessions: service.getSessions(),
      analysisHistory: service.getAnalysisHistory(),
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Playwright-ai-settings-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tabs = [
    { id: 'connection' as const, label: 'Connection', icon: Wifi },
    { id: 'generation' as const, label: 'Generation', icon: Sliders },
    { id: 'limits' as const, label: 'Usage & Data', icon: Shield },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex items-center gap-3 mb-1">
          <button onClick={() => navigate('/AI/dashboard')} className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors">
            <ArrowLeft className="h-4 w-4 text-zinc-500" />
          </button>
          <h1 className="text-2xl font-semibold text-zinc-900 dark:text-white tracking-tight flex items-center gap-3">
            <Settings className="h-6 w-6 text-violet-500" />
            AI Settings
          </h1>
        </div>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 ml-10">
          Configure your GitHub Copilot integration
        </p>
      </motion.div>

      {/* Tab Bar */}
      <div className="flex gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-2">
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all',
              tab === t.id
                ? 'bg-violet-500/10 text-violet-700 dark:text-violet-300'
                : 'text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            )}
          >
            <t.icon className="h-4 w-4" />
            {t.label}
          </button>
        ))}
      </div>

      {/* Connection Tab */}
      {tab === 'connection' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-1">
          <Section title="GitHub Copilot Status" description="Your AI features are powered by GitHub Copilot through the server proxy.">
            <div className="p-5 rounded-xl bg-white/50 dark:bg-zinc-900/50 border border-white/20 dark:border-white/5 backdrop-blur-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className={cn(
                    'h-12 w-12 rounded-xl flex items-center justify-center',
                    configured ? 'bg-emerald-500/10' : 'bg-red-500/10'
                  )}>
                    {configured ? (
                      <CheckCircle2 className="h-6 w-6 text-emerald-500" />
                    ) : (
                      <XCircle className="h-6 w-6 text-red-500" />
                    )}
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-zinc-900 dark:text-white">
                      {configured ? 'Connected' : 'Not Connected'}
                    </h4>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {configured
                        ? 'GitHub Copilot is active and ready for AI analysis'
                        : 'GITHUB_COPILOT_TOKEN not configured on the server. Set it in your .env file.'}
                    </p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  onClick={handleTestConnection}
                  disabled={isTesting}
                  className="rounded-lg"
                >
                  {isTesting ? <RefreshCw className="h-4 w-4 animate-spin mr-2" /> : <Wifi className="h-4 w-4 mr-2" />}
                  Test
                </Button>
              </div>

              {testResult && (
                <div className={cn(
                  'mt-4 p-3 rounded-lg text-sm flex items-center gap-2',
                  testResult.ok ? 'bg-emerald-50 dark:bg-emerald-900/10 text-emerald-700 dark:text-emerald-300' : 'bg-red-50 dark:bg-red-900/10 text-red-700 dark:text-red-300'
                )}>
                  {testResult.ok ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                  {testResult.message}
                </div>
              )}
            </div>
          </Section>

          <Section title="How It Works" description="Understanding the Copilot integration architecture.">
            <div className="space-y-3">
              {[
                { step: '1', title: 'Server Proxy', desc: 'Your Express server proxies API calls to GitHub Models API (models.inference.ai.azure.com)' },
                { step: '2', title: 'Authentication', desc: 'GITHUB_COPILOT_TOKEN environment variable on the server authenticates with GitHub Models' },
                { step: '3', title: 'Model', desc: 'Uses gpt-4o model through GitHub Models for all AI features' },
                { step: '4', title: 'No Client Keys', desc: 'No API keys needed in the browser — everything goes through the secure server proxy' },
              ].map(item => (
                <div key={item.step} className="flex items-start gap-3 p-3 rounded-lg bg-zinc-50/50 dark:bg-zinc-800/30">
                  <span className="h-6 w-6 rounded-full bg-violet-500/10 text-violet-600 dark:text-violet-400 flex items-center justify-center text-xs font-bold flex-shrink-0">{item.step}</span>
                  <div>
                    <h5 className="text-sm font-medium text-zinc-800 dark:text-zinc-200">{item.title}</h5>
                    <p className="text-xs text-zinc-500 mt-0.5">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </Section>
        </motion.div>
      )}

      {/* Generation Tab */}
      {tab === 'generation' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-1">
          <Section title="Response Generation" description="Control how AI generates responses.">
            <div className="space-y-6">
              {/* Temperature */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
                    <Thermometer className="h-4 w-4 text-zinc-400" /> Temperature
                  </Label>
                  <span className="text-sm font-mono text-zinc-600 dark:text-zinc-400">{settings.temperature.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.1"
                  value={settings.temperature}
                  onChange={e => saveSettings({ temperature: parseFloat(e.target.value) })}
                  className="w-full h-1.5 bg-zinc-200 dark:bg-zinc-700 rounded-full appearance-none accent-violet-500"
                />
                <p className="text-xs text-zinc-500">Lower = more focused. Higher = more creative.</p>
              </div>

              {/* Max Tokens */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
                    <Hash className="h-4 w-4 text-zinc-400" /> Max Tokens
                  </Label>
                  <span className="text-sm font-mono text-zinc-600 dark:text-zinc-400">{settings.maxTokens}</span>
                </div>
                <input
                  type="range"
                  min="500"
                  max="4000"
                  step="100"
                  value={settings.maxTokens}
                  onChange={e => saveSettings({ maxTokens: parseInt(e.target.value) })}
                  className="w-full h-1.5 bg-zinc-200 dark:bg-zinc-700 rounded-full appearance-none accent-violet-500"
                />
                <p className="text-xs text-zinc-500">Maximum response length. Higher uses more tokens.</p>
              </div>
            </div>
          </Section>

          <Section title="Behavior" description="Control AI assistant behavior and features.">
            <div className="space-y-4">
              {[
                { key: 'streamResponses' as const, label: 'Stream Responses', desc: 'Show AI responses as they generate in real-time' },
                { key: 'includeTestContext' as const, label: 'Include Test Context', desc: 'Automatically include test data context in AI prompts' },
                { key: 'autoRetryOnError' as const, label: 'Auto-Retry on Error', desc: 'Automatically retry failed AI requests' },
              ].map(toggle => (
                <div key={toggle.key} className="flex items-center justify-between p-3 rounded-lg bg-zinc-50/50 dark:bg-zinc-800/30">
                  <div>
                    <Label className="text-sm font-medium text-zinc-800 dark:text-zinc-200">{toggle.label}</Label>
                    <p className="text-xs text-zinc-500 mt-0.5">{toggle.desc}</p>
                  </div>
                  <Switch
                    checked={settings[toggle.key]}
                    onCheckedChange={v => saveSettings({ [toggle.key]: v })}
                  />
                </div>
              ))}
            </div>
          </Section>
        </motion.div>
      )}

      {/* Limits & Data Tab */}
      {tab === 'limits' && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-1">
          <Section title="Usage Limits" description="Set guardrails for token consumption.">
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm text-zinc-700 dark:text-zinc-300">Daily Token Limit</Label>
                  <span className="text-sm font-mono text-zinc-600 dark:text-zinc-400">{settings.dailyTokenLimit.toLocaleString()}</span>
                </div>
                <input
                  type="range"
                  min="10000"
                  max="1000000"
                  step="10000"
                  value={settings.dailyTokenLimit}
                  onChange={e => saveSettings({ dailyTokenLimit: parseInt(e.target.value) })}
                  className="w-full h-1.5 bg-zinc-200 dark:bg-zinc-700 rounded-full appearance-none accent-violet-500"
                />
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg bg-zinc-50/50 dark:bg-zinc-800/30">
                <div>
                  <Label className="text-sm font-medium text-zinc-800 dark:text-zinc-200">Auto-Stop on Limit</Label>
                  <p className="text-xs text-zinc-500 mt-0.5">Prevent AI requests when daily limit is reached</p>
                </div>
                <Switch
                  checked={settings.autoStopOnLimit}
                  onCheckedChange={v => saveSettings({ autoStopOnLimit: v })}
                />
              </div>
            </div>
          </Section>

          <Section title="Data Management" description="Export or clear your AI data.">
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" onClick={handleExportData} className="rounded-lg">
                <Download className="h-4 w-4 mr-2" /> Export All Data
              </Button>
              <Button
                variant="outline"
                onClick={handleClearAllData}
                className="rounded-lg text-red-600 border-red-200 hover:bg-red-50 dark:border-red-800 dark:hover:bg-red-900/20"
              >
                <Trash2 className="h-4 w-4 mr-2" /> Clear All Data
              </Button>
            </div>
            <p className="text-xs text-zinc-500">
              Export includes settings, usage records, chat sessions, and analysis history.
              Clear removes all locally stored AI data.
            </p>
          </Section>

          <Section title="Current Usage" description="Overview of your AI usage.">
            <div className="grid grid-cols-2 gap-4">
              {(() => {
                const records = service.getUsageRecords();
                const sessions = service.getSessions();
                const analyses = service.getAnalysisHistory();
                const totalTokens = records.reduce((s, r) => s + r.promptTokens + r.completionTokens, 0);
                return [
                  { label: 'Total Tokens Used', value: totalTokens.toLocaleString() },
                  { label: 'API Calls', value: String(records.length) },
                  { label: 'Chat Sessions', value: String(sessions.length) },
                  { label: 'Analysis Reports', value: String(analyses.length) },
                ];
              })().map((stat, i) => (
                <div key={i} className="p-3 rounded-lg bg-zinc-50/50 dark:bg-zinc-800/30">
                  <span className="text-xs text-zinc-500 block">{stat.label}</span>
                  <span className="text-lg font-bold text-zinc-900 dark:text-white">{stat.value}</span>
                </div>
              ))}
            </div>
          </Section>
        </motion.div>
      )}
    </div>
  );
};

export default AISettingsPage;
