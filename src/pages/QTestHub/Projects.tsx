import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  FolderKanban,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ArrowRight,
  FlaskConical,
  Settings,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { qtestService } from '@/services/qtest';
import type { QTestProject } from '@/types/qtest';

const Projects: React.FC = () => {
  const navigate = useNavigate();
  const [projects, setProjects] = useState<QTestProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(qtestService.getProjectId());

  const fetchProjects = useCallback(async () => {
    if (!qtestService.isConfigured()) {
      setError('QTest is not configured. Please set your bearer token in Settings.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await qtestService.getProjects();
      setProjects(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchProjects(); }, [fetchProjects]);

  const selectProject = (id: number) => {
    setSelectedId(id);
    qtestService.saveSettings({ projectId: id });
  };

  // ─── Not configured state ──────────────────────────────────────
  if (!qtestService.isConfigured()) {
    return (
      <div className="max-w-xl mx-auto mt-20 text-center space-y-6">
        <div className="p-4 bg-cyan-100 dark:bg-cyan-900/30 rounded-full inline-flex">
          <AlertCircle className="h-10 w-10 text-cyan-600 dark:text-cyan-400" />
        </div>
        <h2 className="text-2xl font-light text-gray-900 dark:text-white">QTest Token Missing</h2>
        <p className="text-gray-500 dark:text-gray-400">Please provide your QTest bearer token as VITE_QTEST_TOKEN in your .env file.</p>
      </div>
    );
  }

  // ─── Loading state ─────────────────────────────────────────────
  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-3xl font-light text-gray-900 dark:text-white">Projects</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i} className="bg-white/70 dark:bg-slate-900/70 animate-pulse h-40" />
          ))}
        </div>
      </div>
    );
  }

  // ─── Error state ───────────────────────────────────────────────
  if (error) {
    return (
      <div className="space-y-6">
        <h2 className="text-3xl font-light text-gray-900 dark:text-white">Projects</h2>
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Button variant="outline" onClick={fetchProjects}>
          <RefreshCw className="h-4 w-4 mr-2" /> Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-light text-gray-900 dark:text-white">QTest Projects</h2>
          <p className="text-gray-500 dark:text-gray-400 mt-1">
            Select a project to explore test cases, executions, and more.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchProjects}>
          <RefreshCw className="h-4 w-4 mr-2" /> Refresh
        </Button>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl border-gray-200/50 dark:border-gray-700/50">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-xl bg-cyan-100 dark:bg-cyan-900/40">
              <FolderKanban className="h-5 w-5 text-cyan-600 dark:text-cyan-400" />
            </div>
            <div>
              <p className="text-2xl font-semibold text-gray-900 dark:text-white">{projects.length}</p>
              <p className="text-xs text-gray-500">Total Projects</p>
            </div>
          </CardContent>
        </Card>
        {selectedId && (
          <Card className="bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl border-cyan-200/50 dark:border-cyan-700/50">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="p-2 rounded-xl bg-green-100 dark:bg-green-900/40">
                <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-white truncate max-w-[140px]">
                  {projects.find((p) => p.id === selectedId)?.name ?? `#${selectedId}`}
                </p>
                <p className="text-xs text-gray-500">Active Project</p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Project grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {projects.map((project) => {
          const isSelected = project.id === selectedId;
          return (
            <Card
              key={project.id}
              className={`bg-white/70 dark:bg-slate-900/70 backdrop-blur-xl border transition-all duration-200 cursor-pointer hover:shadow-lg hover:scale-[1.02] ${
                isSelected
                  ? 'border-cyan-400 dark:border-cyan-500 ring-2 ring-cyan-200 dark:ring-cyan-800'
                  : 'border-gray-200/50 dark:border-gray-700/50'
              }`}
              onClick={() => selectProject(project.id)}
            >
              <CardContent className="p-6 space-y-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-xl ${isSelected ? 'bg-cyan-100 dark:bg-cyan-900/40' : 'bg-gray-100 dark:bg-gray-800'}`}>
                      <FolderKanban className={`h-5 w-5 ${isSelected ? 'text-cyan-600 dark:text-cyan-400' : 'text-gray-500'}`} />
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900 dark:text-white">{project.name}</h3>
                      <Badge variant="outline" className="text-xs font-mono mt-1">ID: {project.id}</Badge>
                    </div>
                  </div>
                  {isSelected && (
                    <Badge className="bg-cyan-600 text-white text-xs">Active</Badge>
                  )}
                </div>

                {project.description && (
                  <p className="text-sm text-gray-500 dark:text-gray-400 line-clamp-2">{project.description}</p>
                )}

                {isSelected && (
                  <div className="flex gap-2 pt-2">
                    <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); navigate('/qtesthub/test-cases'); }}>
                      <FlaskConical className="h-3.5 w-3.5 mr-1" /> Test Cases
                    </Button>
                    <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); navigate('/qtesthub/executions'); }}>
                      <ArrowRight className="h-3.5 w-3.5 mr-1" /> Executions
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
};

export default Projects;
