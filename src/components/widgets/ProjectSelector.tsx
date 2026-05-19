import React, { useMemo, useState } from 'react';
import { Check, FolderOpen, ChevronDown, Filter } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';

interface ProjectSelectorProps {
    reports: any[];
    selectedProject: string;
    onProjectChange: (project: string) => void;
    selectedCategories: string[];
    onCategoriesChange: (categories: string[]) => void;
    className?: string;
}

export const ProjectSelector: React.FC<ProjectSelectorProps> = ({
    reports,
    selectedProject,
    onProjectChange,
    selectedCategories,
    onCategoriesChange,
    className,
}) => {
    const [isOpen, setIsOpen] = useState(false);

    // Extract unique projects and their categories
    const projectStructure = useMemo(() => {
        const structure: Record<string, Set<string>> = {};

        reports.forEach(report => {
            const project = report.project || report.projectName || 'Unknown Project';
            const category = report.category || 'Uncategorized';

            if (!structure[project]) {
                structure[project] = new Set();
            }
            structure[project].add(category);
        });

        return Object.entries(structure).map(([project, categories]) => ({
            name: project,
            categories: Array.from(categories).sort()
        })).sort((a, b) => a.name.localeCompare(b.name));
    }, [reports]);

    const handleProjectSelect = (projectName: string) => {
        if (selectedProject !== projectName) {
            onProjectChange(projectName);
            // Reset categories when switching projects
            if (onCategoriesChange) {
                onCategoriesChange([]);
            }
        }
        // Keep popover open to allow category selection
    };

    const handleCategoryToggle = (category: string) => {
        if (!onCategoriesChange) return;

        const currentSelected = selectedCategories || [];
        if (currentSelected.includes(category)) {
            onCategoriesChange(currentSelected.filter(c => c !== category));
        } else {
            onCategoriesChange([...currentSelected, category]);
        }
    };

    const selectAllCategories = (projectCategories: string[]) => {
        if (!onCategoriesChange) return;

        if (selectedCategories?.length === projectCategories.length) {
            onCategoriesChange([]);
        } else {
            onCategoriesChange(projectCategories);
        }
    };

    return (
        <Popover open={isOpen} onOpenChange={setIsOpen}>
            <PopoverTrigger asChild>
                <Button
                    variant="outline"
                    role="combobox"
                    aria-expanded={isOpen}
                    className={cn("w-[220px] justify-between border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800", className)}
                >
                    <div className="flex items-center gap-2 truncate">
                        <FolderOpen className="h-4 w-4 text-purple-500 shrink-0" />
                        <span className="truncate">
                            {selectedProject === 'all' ? 'All Projects' : selectedProject}
                        </span>
                    </div>
                    <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[280px] p-0" align="start">
                <div className="p-2 border-b border-slate-100 dark:border-slate-800">
                    <Button
                        variant="ghost"
                        size="sm"
                        className={cn(
                            "w-full justify-start text-sm font-normal",
                            selectedProject === 'all' && "bg-slate-100 dark:bg-slate-800 font-medium"
                        )}
                        onClick={() => {
                            onProjectChange('all');
                            if (onCategoriesChange) onCategoriesChange([]);
                            setIsOpen(false);
                        }}
                    >
                        All Projects
                    </Button>
                </div>

                <ScrollArea className="h-[300px]">
                    <div className="p-1">
                        {projectStructure.map((project) => (
                            <div key={project.name} className="mb-1">
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className={cn(
                                        "w-full justify-start font-normal mb-1",
                                        selectedProject === project.name && "bg-slate-50 dark:bg-slate-800/50 font-medium"
                                    )}
                                    onClick={() => handleProjectSelect(project.name)}
                                >
                                    <div className="flex items-center w-full">
                                        <span className="flex-1 text-left truncate">{project.name}</span>
                                        {selectedProject === project.name && (
                                            <Check className="h-4 w-4 text-purple-600" />
                                        )}
                                    </div>
                                </Button>

                                {/* Sub-section Filters - Rendered INSIDE the list item */}
                                {selectedProject === project.name && project.categories.length > 0 && (
                                    <div className="ml-4 pl-3 border-l-2 border-purple-100 dark:border-slate-800 py-1 space-y-2 animate-in slide-in-from-top-2 duration-200">
                                        <div className="flex items-center justify-between px-2 mb-2">
                                            <span className="text-[10px] uppercase font-semibold text-slate-500 flex items-center gap-1">
                                                <Filter className="h-3 w-3" /> Categories
                                            </span>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                className="h-5 px-2 text-[10px] hover:bg-slate-200 dark:hover:bg-slate-700"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    selectAllCategories(project.categories);
                                                }}
                                            >
                                                {selectedCategories?.length === project.categories.length ? 'None' : 'All'}
                                            </Button>
                                        </div>
                                        {project.categories.map(cat => (
                                            <div key={cat} className="flex items-center space-x-2 px-2 py-1 rounded-sm hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors">
                                                <Checkbox
                                                    id={`${project.name}-${cat}`}
                                                    checked={selectedCategories?.includes(cat)}
                                                    onCheckedChange={() => handleCategoryToggle(cat)}
                                                    className="h-3.5 w-3.5"
                                                />
                                                <Label
                                                    htmlFor={`${project.name}-${cat}`}
                                                    className="text-sm cursor-pointer flex-1"
                                                >
                                                    {cat}
                                                </Label>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </ScrollArea>
            </PopoverContent>
        </Popover>
    );
};
