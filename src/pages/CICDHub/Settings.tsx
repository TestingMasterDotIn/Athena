import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Save,
  Activity,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Plus,
  Trash2,
  ExternalLink,
  Key,
  Search,
  RefreshCw,
  GitBranch,
  Server,
  Shield,
  LayoutGrid,
  ListFilter,
  ArrowRightLeft,
  Cloud,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import { githubService } from '@/services/githubService';
import { GitHubSettings } from '@/types/cicd';
import { cicdService } from '@/services/cicd/service';
import { CICDProviderType as CICDProvider, Repository } from '@/services/cicd/providers/base';

const ITEMS_PER_PAGE = 7;

const Settings = () => {
  const [settings, setSettings] = useState<GitHubSettings & {
    organizationUrl?: string;
    project?: string;
  }>({
    token: '',
    repositories: [],
    refreshInterval: 30,
    organizationUrl: '',
    project: ''
  });
  const [cicdProvider, setCicdProvider] = useState<CICDProvider>('github');
  const [newRepo, setNewRepo] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string; user?: { login: string; name: string; } } | null>(null);

  // New state for repository selection
  const [availableRepos, setAvailableRepos] = useState<Repository[]>([]);
  const [loadingRepos, setLoadingRepos] = useState(false);
  const [repoSearchTerm, setRepoSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState('monitored');

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    loadSettings();
  }, []);

  // Reset page when tab or search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, repoSearchTerm]);

  const loadSettings = () => {
    const stored = githubService.getSettings();
    if (stored) {
      setSettings(stored);
      if (stored.provider) {
        setCicdProvider(stored.provider as CICDProvider);
      }
    }
  };

  const validateSettings = () => {
    if (!settings.token) {
      setTestResult({ success: false, message: 'Access token required' });
      return false;
    }

    if (cicdProvider === 'azure-devops') {
      if (!settings.organizationUrl) {
        setTestResult({ success: false, message: 'Organization URL required' });
        return false;
      }
      if (!settings.project) {
        setTestResult({ success: false, message: 'Project name required' });
        return false;
      }
    }

    return true;
  };

  const handleSave = async () => {
    if (!validateSettings()) return;

    setIsSaving(true);
    try {
      const config = {
        provider: cicdProvider,
        apiKey: settings.token,
        refreshInterval: settings.refreshInterval,
        repositories: settings.repositories,
        organizationUrl: settings.organizationUrl,
        project: settings.project,
      };

      cicdService.setConfig(config);
      try {
        await cicdService.testConnection();
      } catch (error) {
        throw new Error(`Connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }

      const settingsWithProvider = {
        ...settings,
        provider: cicdProvider
      };
      githubService.saveSettings(settingsWithProvider);
      setTestResult({
        success: true,
        message: 'Configuration saved & verified'
      });

    } catch (error) {
      setTestResult({
        success: false,
        message: error instanceof Error ? error.message : 'Save failed'
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleTest = async () => {
    if (!validateSettings()) return;

    setIsTesting(true);
    try {
      const config = {
        provider: cicdProvider,
        apiKey: settings.token,
        refreshInterval: settings.refreshInterval,
        repositories: settings.repositories,
        organizationUrl: settings.organizationUrl,
        project: settings.project,
      };

      cicdService.setConfig(config);
      await cicdService.testConnection();

      setTestResult({
        success: true,
        message: 'System Operational'
      });

      if (cicdProvider === 'github') {
        await loadAvailableRepositories();
      }
    } catch (error) {
      setTestResult({
        success: false,
        message: error instanceof Error ? error.message : 'Connection Failed'
      });
    } finally {
      setIsTesting(false);
    }
  };

  const addRepository = () => {
    if (newRepo.trim() && !settings.repositories.includes(newRepo.trim())) {
      const repoPattern = /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/;
      const trimmedRepo = newRepo.trim();

      if (!repoPattern.test(trimmedRepo)) {
        setTestResult({
          success: false,
          message: 'Invalid format. Use: owner/repo'
        });
        return;
      }

      const newSettings = {
        ...settings,
        repositories: [...settings.repositories, trimmedRepo]
      };
      setSettings(newSettings);
      githubService.saveSettings(newSettings);
      setNewRepo('');
    }
  };

  const removeRepository = (repo: string) => {
    const newSettings = {
      ...settings,
      repositories: settings.repositories.filter(r => r !== repo)
    };
    setSettings(newSettings);
    githubService.saveSettings(newSettings);
  };

  const loadAvailableRepositories = async () => {
    if (!validateSettings()) return;

    setLoadingRepos(true);
    try {
      const config = {
        provider: cicdProvider,
        apiKey: settings.token,
        refreshInterval: settings.refreshInterval,
        repositories: settings.repositories,
        organizationUrl: settings.organizationUrl,
        project: settings.project,
      };

      cicdService.setConfig(config);
      const repos = await cicdService.getAllRepositories();
      setAvailableRepos(repos);
    } catch (error) {
      setTestResult({
        success: false,
        message: 'Failed to fetch repositories'
      });
      setAvailableRepos([]);
    } finally {
      setLoadingRepos(false);
    }
  };

  const toggleRepositorySelection = (repo: Repository) => {
    const isSelected = settings.repositories.includes(repo.full_name);
    let newRepositories;

    if (isSelected) {
      newRepositories = settings.repositories.filter(r => r !== repo.full_name);
    } else {
      newRepositories = [...settings.repositories, repo.full_name];
    }

    const newSettings = { ...settings, repositories: newRepositories };
    setSettings(newSettings);
    githubService.saveSettings(newSettings);
  };

  const filteredAvailableRepos = availableRepos.filter(repo =>
    !settings.repositories.includes(repo.full_name) &&
    (repo.name.toLowerCase().includes(repoSearchTerm.toLowerCase()) ||
      repo.full_name.toLowerCase().includes(repoSearchTerm.toLowerCase()))
  );

  const filteredMonitoredRepos = settings.repositories.filter(repo =>
    repo.toLowerCase().includes(repoSearchTerm.toLowerCase())
  );

  // Pagination Logic
  const currentList = activeTab === 'monitored' ? filteredMonitoredRepos : filteredAvailableRepos;
  const totalPages = Math.ceil(currentList.length / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const paginatedList = currentList.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-6 font-sans">
      <div className="max-w-7xl mx-auto space-y-6">

        {/* Header Section */}
        <div className="flex items-center justify-between bg-white dark:bg-slate-900 p-6 rounded-lg border border-slate-200 dark:border-slate-800 shadow-sm">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-3">
              <Server className="h-6 w-6 text-teal-600" />
              System Configuration
            </h1>
            <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">
              Manage integration endpoints and test scope definitions.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium border ${testResult?.success
                ? 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-900/20 dark:text-teal-400 dark:border-teal-800'
                : testResult
                  ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-900/20 dark:text-red-400 dark:border-red-800'
                  : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
              }`}>
              <Activity className="h-4 w-4" />
              {testResult?.success ? 'System Operational' : testResult ? 'Attention Required' : 'Status Unknown'}
            </div>
            <Button
              onClick={handleSave}
              disabled={isSaving}
              className="bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
            >
              <Save className={`h-4 w-4 mr-2 ${isSaving ? 'animate-spin' : ''}`} />
              Save Configuration
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-6">

          {/* Left Column: Integration Control */}
          <div className="col-span-12 lg:col-span-4">
            <Card className="h-full border-slate-200 dark:border-slate-800 shadow-sm flex flex-col">
              <CardHeader className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800 pb-4">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Shield className="h-4 w-4 text-slate-500" />
                  Integration Endpoint
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6 flex-1 flex flex-col gap-6">

                {/* Provider Selector */}
                <div className="space-y-3">
                  <Label className="text-xs font-semibold uppercase tracking-wider text-slate-500">Provider</Label>
                  <div className="grid grid-cols-2 gap-3">
                    <div
                      onClick={() => setCicdProvider('github')}
                      className={`cursor-pointer border rounded-md p-3 flex flex-col items-center justify-center gap-2 transition-all ${cicdProvider === 'github'
                          ? 'border-teal-500 bg-teal-50/50 dark:bg-teal-900/10 ring-1 ring-teal-500'
                          : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                        }`}
                    >
                      <div className="font-semibold text-sm">GitHub</div>
                    </div>
                    <div
                      onClick={() => setCicdProvider('azure-devops')}
                      className={`cursor-pointer border rounded-md p-3 flex flex-col items-center justify-center gap-2 transition-all ${cicdProvider === 'azure-devops'
                          ? 'border-teal-500 bg-teal-50/50 dark:bg-teal-900/10 ring-1 ring-teal-500'
                          : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                        }`}
                    >
                      <div className="font-semibold text-sm">Azure DevOps</div>
                    </div>
                  </div>
                </div>

                {/* Credentials */}
                <div className="space-y-4">
                  <Label className="text-xs font-semibold uppercase tracking-wider text-slate-500">Credentials</Label>

                  {cicdProvider === 'azure-devops' && (
                    <>
                      <div className="space-y-1.5">
                        <Label htmlFor="org" className="text-xs">Organization URL</Label>
                        <Input
                          id="org"
                          placeholder="https://dev.azure.com/org"
                          value={settings.organizationUrl}
                          onChange={(e) => setSettings(prev => ({ ...prev, organizationUrl: e.target.value }))}
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="proj" className="text-xs">Project Name</Label>
                        <Input
                          id="proj"
                          placeholder="Project"
                          value={settings.project}
                          onChange={(e) => setSettings(prev => ({ ...prev, project: e.target.value }))}
                          className="h-9 text-sm"
                        />
                      </div>
                    </>
                  )}

                  <div className="space-y-1.5">
                    <Label htmlFor="token" className="text-xs flex justify-between">
                      <span>Access Token</span>
                      <a href="#" className="text-teal-600 hover:underline flex items-center gap-1">Generate <ExternalLink className="h-3 w-3" /></a>
                    </Label>
                    <div className="relative">
                      <Key className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
                      <Input
                        id="token"
                        type="password"
                        placeholder="••••••••••••••••"
                        value={settings.token}
                        onChange={(e) => setSettings(prev => ({ ...prev, token: e.target.value }))}
                        className="pl-9 h-9 font-mono text-sm"
                      />
                    </div>
                  </div>
                </div>

                <Button
                  onClick={handleTest}
                  disabled={isTesting || !settings.token}
                  variant="outline"
                  className="w-full border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  {isTesting ? <RefreshCw className="h-4 w-4 animate-spin mr-2" /> : <Activity className="h-4 w-4 mr-2" />}
                  Verify Connection
                </Button>

                {testResult && (
                  <div className={`text-xs p-3 rounded border ${testResult.success
                      ? 'bg-teal-50 border-teal-200 text-teal-800 dark:bg-teal-900/20 dark:border-teal-800 dark:text-teal-300'
                      : 'bg-red-50 border-red-200 text-red-800 dark:bg-red-900/20 dark:border-red-800 dark:text-red-300'
                    }`}>
                    <div className="font-semibold mb-1 flex items-center gap-1">
                      {testResult.success ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                      {testResult.success ? 'Connection Verified' : 'Connection Failed'}
                    </div>
                    {testResult.message}
                  </div>
                )}

                <div className="mt-auto pt-6 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label className="text-sm font-medium">Auto-Refresh</Label>
                      <p className="text-xs text-slate-500">Interval in seconds</p>
                    </div>
                    <Input
                      type="number"
                      value={settings.refreshInterval}
                      onChange={(e) => setSettings(prev => ({ ...prev, refreshInterval: parseInt(e.target.value) || 30 }))}
                      className="w-20 h-8 text-right"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Column: Test Scope (Repository Manager) */}
          <div className="col-span-12 lg:col-span-8">
            <Card className="h-full border-slate-200 dark:border-slate-800 shadow-sm flex flex-col overflow-hidden">
              <CardHeader className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800 pb-0">
                <div className="flex items-center justify-between mb-4">
                  <CardTitle className="text-base font-semibold flex items-center gap-2">
                    <LayoutGrid className="h-4 w-4 text-slate-500" />
                    Test Scope Management
                  </CardTitle>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={loadAvailableRepositories}
                      disabled={loadingRepos}
                      className="h-8 text-xs"
                    >
                      <RefreshCw className={`h-3 w-3 mr-2 ${loadingRepos ? 'animate-spin' : ''}`} />
                      Sync Sources
                    </Button>
                  </div>
                </div>

                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                  <TabsList className="bg-transparent border-b border-transparent w-full justify-start h-auto p-0 space-x-6">
                    <TabsTrigger
                      value="monitored"
                      className="rounded-none border-b-2 border-transparent data-[state=active]:border-teal-600 data-[state=active]:text-teal-700 dark:data-[state=active]:text-teal-400 data-[state=active]:bg-transparent data-[state=active]:shadow-none px-0 py-2"
                    >
                      Active Scope <Badge className="ml-2 bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400">{settings.repositories.length}</Badge>
                    </TabsTrigger>
                    <TabsTrigger
                      value="available"
                      className="rounded-none border-b-2 border-transparent data-[state=active]:border-teal-600 data-[state=active]:text-teal-700 dark:data-[state=active]:text-teal-400 data-[state=active]:bg-transparent data-[state=active]:shadow-none px-0 py-2"
                    >
                      Available Sources <Badge className="ml-2 bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400">{availableRepos.length}</Badge>
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </CardHeader>

              <CardContent className="p-0 flex-1 flex flex-col min-h-[500px]">
                {/* Toolbar */}
                <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex gap-3 bg-white dark:bg-slate-950">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <Input
                      placeholder="Filter repositories..."
                      value={repoSearchTerm}
                      onChange={(e) => setRepoSearchTerm(e.target.value)}
                      className="pl-9 h-9 bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800"
                    />
                  </div>
                  {activeTab === 'monitored' && (
                    <div className="flex gap-2">
                      <Input
                        placeholder="Add manually (owner/repo)"
                        value={newRepo}
                        onChange={(e) => setNewRepo(e.target.value)}
                        className="w-64 h-9 text-sm"
                      />
                      <Button size="sm" onClick={addRepository} disabled={!newRepo} className="h-9">
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>

                {/* Content Area */}
                <ScrollArea className="flex-1 bg-slate-50/50 dark:bg-slate-900/20">
                  <div className="p-4 space-y-2">
                    {activeTab === 'monitored' ? (
                      paginatedList.length > 0 ? (
                        paginatedList.map(repo => (
                          <div key={repo} className="flex items-center justify-between p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md shadow-sm hover:border-teal-300 dark:hover:border-teal-700 transition-colors group">
                            <div className="flex items-center gap-3">
                              <div className="p-2 bg-teal-50 dark:bg-teal-900/20 rounded text-teal-600 dark:text-teal-400">
                                <GitBranch className="h-4 w-4" />
                              </div>
                              <span className="font-medium text-sm text-slate-700 dark:text-slate-200">{repo}</span>
                            </div>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => removeRepository(repo)}
                              className="text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        ))
                      ) : (
                        <div className="text-center py-12 text-slate-400">
                          <ListFilter className="h-12 w-12 mx-auto mb-3 opacity-20" />
                          <p>No repositories in active scope.</p>
                          <p className="text-sm mt-1">Switch to "Available Sources" to add repositories.</p>
                        </div>
                      )
                    ) : (
                      // Available Tab
                      loadingRepos ? (
                        <div className="text-center py-12 text-slate-500">
                          <RefreshCw className="h-8 w-8 animate-spin mx-auto mb-3" />
                          <p>Syncing repository list...</p>
                        </div>
                      ) : paginatedList.length > 0 ? (
                        paginatedList.map(repo => (
                          <div key={repo.id} className="flex items-center justify-between p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md shadow-sm hover:border-teal-300 dark:hover:border-teal-700 transition-colors">
                            <div className="flex items-center gap-3 overflow-hidden">
                              <Checkbox
                                checked={settings.repositories.includes(repo.full_name)}
                                onCheckedChange={() => toggleRepositorySelection(repo)}
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-medium text-sm text-slate-700 dark:text-slate-200 truncate">{repo.full_name}</span>
                                  {repo.private && <Badge variant="outline" className="text-[10px] h-4 px-1">Private</Badge>}
                                </div>
                                <div className="text-xs text-slate-500 truncate">{repo.description}</div>
                              </div>
                            </div>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => toggleRepositorySelection(repo)}
                              className="text-teal-600 hover:text-teal-700 hover:bg-teal-50 dark:hover:bg-teal-900/20"
                            >
                              <Plus className="h-4 w-4" />
                            </Button>
                          </div>
                        ))
                      ) : (
                        <div className="text-center py-12 text-slate-400">
                          <Cloud className="h-12 w-12 mx-auto mb-3 opacity-20" />
                          <p>No available repositories found.</p>
                          <p className="text-sm mt-1">Check your connection or search filters.</p>
                        </div>
                      )
                    )}
                  </div>
                </ScrollArea>

                {/* Pagination Controls */}
                {totalPages > 1 && (
                  <div className="p-3 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-950 flex items-center justify-between">
                    <div className="text-xs text-slate-500">
                      Showing {startIndex + 1}-{Math.min(startIndex + ITEMS_PER_PAGE, currentList.length)} of {currentList.length}
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                        className="h-8 w-8 p-0"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <span className="text-xs text-slate-500">
                        Page {currentPage} of {totalPages}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                        disabled={currentPage === totalPages}
                        className="h-8 w-8 p-0"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
