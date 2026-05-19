import React from 'react';
import { TestBehavior } from '@/types/behaviors';
import { Card, CardContent } from '@/components/ui/card';
import { FolderOpen, Layout, CheckCircle, XCircle, AlertCircle } from 'lucide-react';

interface ProjectCardsProps {
    tests: TestBehavior[];
    onProjectClick?: (projectName: string) => void;
}

const ProjectCards: React.FC<ProjectCardsProps> = ({ tests, onProjectClick }) => {
    const processData = () => {
        if (!tests || tests.length === 0) return [];

        const projectMap = new Map<string, {
            name: string;
            passed: number;
            failed: number;
            broken: number;
            skipped: number;
            total: number;
            environments: Set<string>;
        }>();

        tests.forEach(test => {
            // Prioritize 'project' field
            const projectName = test.project || test.packageName || 'Unknown';

            if (!projectMap.has(projectName)) {
                projectMap.set(projectName, {
                    name: projectName,
                    passed: 0,
                    failed: 0,
                    broken: 0,
                    skipped: 0,
                    total: 0,
                    environments: new Set()
                });
            }

            const stats = projectMap.get(projectName)!;
            stats.total++;

            if (test.status === 'passed') stats.passed++;
            else if (test.status === 'failed') stats.failed++;
            else if (test.status === 'broken') stats.broken++;
            else if (test.status === 'skipped') stats.skipped++;

            // Extract environment from parameters
            if (test.parameters) {
                const envParam = test.parameters.find(p =>
                    p.name.toLowerCase() === 'environment' ||
                    p.name.toLowerCase() === 'env' ||
                    p.name.toLowerCase() === 'browser' // Sometimes browser is treated as env
                );
                if (envParam) {
                    stats.environments.add(envParam.value);
                }
            }
        });

        return Array.from(projectMap.values())
            .map(p => ({
                ...p,
                envCount: p.environments.size
            }))
            .sort((a, b) => b.total - a.total)
            .slice(0, 10); // Top 10 projects by volume
    };

    const projects = processData();

    if (projects.length === 0) {
        return (
            <div className="flex items-center justify-center p-8 text-slate-400">
                <p>No project data available</p>
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-4 gap-4">
            {projects.map((project) => (
                <Card
                    key={project.name}
                    className={`overflow-hidden border-slate-200 dark:border-slate-800 hover:shadow-md transition-all duration-200${onProjectClick ? ' cursor-pointer hover:ring-2 hover:ring-blue-400/50' : ''}`}
                    onClick={onProjectClick ? () => onProjectClick(project.name) : undefined}
                >                    <CardContent className="p-5">
                        <div className="flex justify-between items-start mb-4">
                            <div className="space-y-1 overflow-hidden">
                                <h4 className="font-semibold text-slate-900 dark:text-slate-100 truncate" title={project.name}>
                                    {project.name}
                                </h4>
                                <div className="flex items-center gap-2 text-xs text-slate-500">
                                    <span className="flex items-center gap-1">
                                        <Layout className="h-3 w-3" />
                                        {project.envCount} Env{project.envCount !== 1 ? 's' : ''}
                                    </span>
                                </div>
                            </div>
                            <div className="h-8 w-8 rounded-lg bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center shrink-0">
                                <FolderOpen className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                            </div>
                        </div>

                        <div className="space-y-3">
                            <div className="flex justify-between items-baseline">
                                <span className="text-2xl font-bold text-slate-900 dark:text-white">{project.total}</span>
                                <span className="text-xs text-slate-500 font-medium">tests</span>
                            </div>

                            {/* Mini Status Bar */}
                            <div className="h-2 w-full flex rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800">
                                <div style={{ width: `${(project.passed / project.total) * 100}%` }} className="bg-emerald-500" />
                                <div style={{ width: `${(project.failed / project.total) * 100}%` }} className="bg-rose-500" />
                                <div style={{ width: `${(project.broken / project.total) * 100}%` }} className="bg-amber-500" />
                                <div style={{ width: `${(project.skipped / project.total) * 100}%` }} className="bg-slate-400" />
                            </div>

                            {/* Status Counts */}
                            <div className="flex justify-between text-xs text-slate-500 pt-1">
                                <div className="flex items-center gap-1">
                                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                    <span>{project.passed}</span>
                                </div>
                                <div className="flex items-center gap-1">
                                    <div className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                                    <span>{project.failed}</span>
                                </div>
                                <div className="flex items-center gap-1">
                                    <div className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                    <span>{project.broken}</span>
                                </div>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            ))}
        </div>
    );
};

export default ProjectCards;
