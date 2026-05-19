import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Search as SearchIcon,
  AlertCircle,
  Loader2,
  Wand2,
} from 'lucide-react';
import { createIssue, assignIssue, getRepoTree } from '@/services/cicd/githubService';

const Search: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTicket, setActiveTicket] = useState('');
  
  // Automate Dialog
  const [showAutomateDialog, setShowAutomateDialog] = useState(false);
  const [automateForm, setAutomateForm] = useState({ prompt: '' });
  const [automateLoading, setAutomateLoading] = useState(false);
  const [automateSuccessUrl, setAutomateSuccessUrl] = useState<string | null>(null);
  const [automateError, setAutomateError] = useState<string | null>(null);
  const [specfilesLoading, setSpecfilesLoading] = useState(false);
  const [specfiles, setSpecfiles] = useState<string[]>([]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setActiveTicket(searchQuery.trim());
  };

  const openAutomateDialog = async () => {
    setShowAutomateDialog(true);
    setAutomateSuccessUrl(null);
    setAutomateError(null);
    if (specfiles.length === 0) {
      setSpecfilesLoading(true);
      try {
        const files = await getRepoTree();
        setSpecfiles(files);
      } catch (e) {
        console.error('Failed to load specfiles', e);
      } finally {
        setSpecfilesLoading(false);
      }
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Card className="bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
        <CardHeader>
          <CardTitle className="text-xl font-light text-gray-900 dark:text-white flex items-center gap-2">
            <SearchIcon className="h-5 w-5 text-blue-500" />
            Search Azure DevOps Work Items
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSearch} className="flex gap-4">
            <div className="relative flex-1">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Enter Work Item ID (e.g., 12345)..."
                className="pl-10 h-12 text-lg bg-white/50 dark:bg-slate-800/50 focus-visible:ring-blue-500"
              />
            </div>
            <Button type="submit" className="h-12 px-8 bg-blue-600 hover:bg-blue-700 text-white">
              Search
            </Button>
          </form>
        </CardContent>
      </Card>

      {activeTicket && (
        <Card className="bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50 animate-in fade-in slide-in-from-bottom-4">
          <CardContent className="pt-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h3 className="text-2xl font-semibold text-gray-900 dark:text-white">Work Item {activeTicket}</h3>
                <p className="text-gray-500 dark:text-gray-400 mt-1">
                  Ready for automation configuration. Click the Automate button to start assigning an AI agent to this issue.
                </p>
              </div>
              <Button
                size="lg"
                className="bg-blue-600 hover:bg-blue-700 text-white gap-2"
                onClick={openAutomateDialog}
              >
                <Wand2 className="h-5 w-5" />
                Automate
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Automate Dialog */}
      <Dialog open={showAutomateDialog} onOpenChange={(open) => {
        if (!open) {
          setShowAutomateDialog(false);
        }
      }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wand2 className="h-5 w-5 text-blue-500" /> Automate Azure Work Item
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {automateSuccessUrl ? (
              <Alert className="bg-green-50 text-green-800 border-green-200">
                <AlertTitle>Success</AlertTitle>
                <AlertDescription className="space-y-2 mt-2">
                  <p>The automation agent has been invoked for Work Item {activeTicket}.</p>
                  <a href={automateSuccessUrl} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline font-medium block">
                    View GitHub Issue →
                  </a>
                </AlertDescription>
              </Alert>
            ) : (
              <>
                <p className="text-sm text-gray-500">
                  Provide the environment details to invoke the AI automation agent for Work Item <strong>{activeTicket}</strong>.
                </p>
                {automateError && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>Error</AlertTitle>
                    <AlertDescription>{automateError}</AlertDescription>
                  </Alert>
                )}
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-medium text-gray-700 dark:text-gray-300">Prompt Instructions</label>
                    <Textarea
                      placeholder="Paste your prompt, URL, credentials, and environment details here..."
                      value={automateForm.prompt}
                      onChange={e => setAutomateForm({ ...automateForm, prompt: e.target.value })}
                      className="min-h-[120px] focus-visible:ring-blue-500"
                    />
                  </div>
                </div>
                <div className="flex justify-end pt-4">
                  <Button
                    disabled={automateLoading || !automateForm.prompt}
                    onClick={async () => {
                      if (!activeTicket) return;
                      setAutomateLoading(true);
                      setAutomateError(null);
                      try {
                        const azUrl = import.meta.env.VITE_AZHUB_URL || 'https://dev.azure.com/your-org';
                        const body = `@Playwright-agent I need to automate testing for Azure Work Item ${activeTicket}.

**Test Details:**
- Work Item URL: ${azUrl}/_workitems/edit/${activeTicket}
- Ticket ID: ${activeTicket}

**Prompt Information:**
${automateForm.prompt}`;

                        const res = await createIssue(`[Automation Action] Trigger AI Agent for Work Item ${activeTicket}`, body, ['copilot']);
                        await assignIssue(res.number, ['copilot', 'Playwright-agent']);
                        setAutomateSuccessUrl(res.html_url);
                      } catch (err) {
                        setAutomateError(err instanceof Error ? err.message : String(err));
                      } finally {
                        setAutomateLoading(false);
                      }
                    }}
                    className="bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    {automateLoading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Wand2 className="h-4 w-4 mr-2" />}
                    Start Automation
                  </Button>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Search;
