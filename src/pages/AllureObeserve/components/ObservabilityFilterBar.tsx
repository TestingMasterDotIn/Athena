import React from 'react';
import { Calendar, RefreshCw, X, Download } from 'lucide-react';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { ProjectSelector } from '@/components/widgets/ProjectSelector';
import { useData, useTestData } from '@/context/DataContext';
import { pwHistoryService } from '@/services/pwHistoryService';

export const ObservabilityFilterBar: React.FC = () => {
    const {
        testData,
        dateRange,
        setDateRange,
        projectFilter,
        setProjectFilter,
        selectedCategories,
        setSelectedCategories,
        isLoading,
        setIsLoading,
        setTestData
    } = useData();

    const handleRefreshData = async () => {
        try {
            setIsLoading(true);
            const data = await pwHistoryService.refreshAllureData();
            if (data) {
                setTestData(data);
                if (data.dateRange) {
                    setDateRange({
                        start: data.dateRange.earliest,
                        end: data.dateRange.latest
                    });
                }
            }
        } catch (error) {
            console.error("Failed to refresh data", error);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="flex flex-wrap items-center gap-3">
            {/* Project Filter */}
            <ProjectSelector
                reports={testData?.tests || []}
                selectedProject={projectFilter}
                onProjectChange={setProjectFilter}
                selectedCategories={selectedCategories}
                onCategoriesChange={setSelectedCategories}
                className="w-[220px]"
            />

            {/* Date Range */}
            <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
                <Popover>
                    <PopoverTrigger asChild>
                        <Button variant="ghost" className="h-10 px-4 rounded-none border-r border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800">
                            <Calendar className="mr-2 h-4 w-4 text-slate-500" />
                            {dateRange.start ? format(dateRange.start, "MMM dd") : "Start"}
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                        <CalendarComponent
                            mode="single"
                            selected={dateRange.start || undefined}
                            onSelect={(date) => setDateRange({ ...dateRange, start: date || null })}
                            disabled={(date) => date > new Date()}
                        />
                    </PopoverContent>
                </Popover>
                <Popover>
                    <PopoverTrigger asChild>
                        <Button variant="ghost" className="h-10 px-4 rounded-none hover:bg-slate-50 dark:hover:bg-slate-800">
                            {dateRange.end ? format(dateRange.end, "MMM dd") : "End"}
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                        <CalendarComponent
                            mode="single"
                            selected={dateRange.end || undefined}
                            onSelect={(date) => setDateRange({ ...dateRange, end: date || null })}
                            disabled={(date) => date > new Date()}
                        />
                    </PopoverContent>
                </Popover>
            </div>

            {/* Clear Filters */}
            {(projectFilter !== 'all' || dateRange.start || dateRange.end) && (
                <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                        setProjectFilter('all');
                        setDateRange({ start: null, end: null });
                        setSelectedCategories([]);
                    }}
                    className="h-10 w-10 text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                >
                    <X className="h-4 w-4" />
                </Button>
            )}

            <div className="h-8 w-px bg-slate-200 dark:bg-slate-800 mx-1" />

            {/* Refresh */}
            <TooltipProvider>
                <Tooltip>
                    <TooltipTrigger asChild>
                        <Button
                            variant="outline"
                            size="icon"
                            onClick={handleRefreshData}
                            disabled={isLoading}
                            className="h-10 w-10 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm"
                        >
                            <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin")} />
                        </Button>
                    </TooltipTrigger>
                    <TooltipContent>Refresh Data</TooltipContent>
                </Tooltip>
            </TooltipProvider>
        </div>
    );
};
