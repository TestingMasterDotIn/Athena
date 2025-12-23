import React from 'react';
import { motion } from 'framer-motion';
import {
    Calendar as CalendarIcon,
    Search,
    FolderOpen,
    XCircle,
    ChevronDown,
    BarChart3,
    RefreshCw,
    Download
} from 'lucide-react';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';

interface FilterBarProps {
    dateFilterMode: 'single' | 'range';
    setDateFilterMode: (mode: 'single' | 'range') => void;
    selectedDate: Date | undefined;
    setSelectedDate: (date: Date | undefined) => void;
    startDate: Date | undefined;
    setStartDate: (date: Date | undefined) => void;
    endDate: Date | undefined;
    setEndDate: (date: Date | undefined) => void;
    selectedProject: string;
    setSelectedProject: (project: string) => void;
    searchQuery: string;
    setSearchQuery: (query: string) => void;
    projects: string[];
    reports: any[];
    filteredReports: any[];
    datesWithReports: Set<string>;
    clearAllDateFilters: () => void;
    singleDateOpen: boolean;
    setSingleDateOpen: (open: boolean) => void;
    startDateOpen: boolean;
    setStartDateOpen: (open: boolean) => void;
    endDateOpen: boolean;
    setEndDateOpen: (open: boolean) => void;
}

export const FilterBar: React.FC<FilterBarProps> = ({
    dateFilterMode,
    setDateFilterMode,
    selectedDate,
    setSelectedDate,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    selectedProject,
    setSelectedProject,
    searchQuery,
    setSearchQuery,
    projects,
    reports,
    filteredReports,
    datesWithReports,
    clearAllDateFilters,
    singleDateOpen,
    setSingleDateOpen,
    startDateOpen,
    setStartDateOpen,
    endDateOpen,
    setEndDateOpen,
}) => {
    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="flex flex-col md:flex-row items-center justify-end gap-3 w-full"
        >
            {/* Project Filter */}
            <div className="w-full md:w-48">
                <Select value={selectedProject} onValueChange={setSelectedProject}>
                    <SelectTrigger className="w-full h-9 bg-white dark:bg-slate-800 border-gray-200 dark:border-gray-700">
                        <div className="flex items-center gap-2 truncate">
                            <FolderOpen className="h-4 w-4 text-purple-500 shrink-0" />
                            <SelectValue placeholder="All Projects" />
                        </div>
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">All Projects</SelectItem>
                        {projects.map(project => (
                            <SelectItem key={project} value={project}>{project}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>

            {/* Date Filter */}
            <div className="flex items-center gap-2 w-full md:w-auto">
                <div className="flex bg-gray-100 dark:bg-slate-800 rounded-md p-1 border border-gray-200 dark:border-gray-700">
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                            setDateFilterMode('single');
                            setStartDate(undefined);
                            setEndDate(undefined);
                        }}
                        className={cn(
                            "h-7 px-3 text-xs rounded-sm",
                            dateFilterMode === 'single' ? "bg-white dark:bg-slate-700 shadow-sm text-blue-600 dark:text-blue-400" : "text-muted-foreground"
                        )}
                    >
                        Single
                    </Button>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                            setDateFilterMode('range');
                            setSelectedDate(undefined);
                        }}
                        className={cn(
                            "h-7 px-3 text-xs rounded-sm",
                            dateFilterMode === 'range' ? "bg-white dark:bg-slate-700 shadow-sm text-blue-600 dark:text-blue-400" : "text-muted-foreground"
                        )}
                    >
                        Range
                    </Button>
                </div>

                {dateFilterMode === 'single' ? (
                    <Popover open={singleDateOpen} onOpenChange={setSingleDateOpen}>
                        <PopoverTrigger asChild>
                            <Button
                                variant="outline"
                                size="sm"
                                className={cn(
                                    "h-9 justify-start text-left font-normal w-full md:w-40 bg-white dark:bg-slate-800 border-gray-200 dark:border-gray-700",
                                    !selectedDate && "text-muted-foreground"
                                )}
                            >
                                <CalendarIcon className="mr-2 h-4 w-4 opacity-50" />
                                {selectedDate ? format(selectedDate, "MMM dd, yyyy") : <span>Select date</span>}
                            </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="end">
                            <Calendar
                                mode="single"
                                selected={selectedDate}
                                onSelect={(date) => {
                                    setSelectedDate(date);
                                    setSingleDateOpen(false);
                                }}
                                disabled={(date) => date > new Date()}
                                modifiers={{
                                    hasReports: (date) => datesWithReports.has(format(date, 'yyyy-MM-dd'))
                                }}
                                modifiersStyles={{
                                    hasReports: {
                                        fontWeight: 'bold',
                                        backgroundColor: '#3b82f6',
                                        color: 'white',
                                        borderRadius: '4px'
                                    }
                                }}
                            />
                        </PopoverContent>
                    </Popover>
                ) : (
                    <div className="flex items-center gap-2">
                        <Popover open={startDateOpen} onOpenChange={setStartDateOpen}>
                            <PopoverTrigger asChild>
                                <Button variant="outline" size="sm" className="h-9 w-28 justify-start text-left font-normal bg-white dark:bg-slate-800 border-gray-200 dark:border-gray-700">
                                    <span className="truncate">{startDate ? format(startDate, "MMM dd") : "Start"}</span>
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="end">
                                <Calendar
                                    mode="single"
                                    selected={startDate}
                                    onSelect={(date) => {
                                        setStartDate(date);
                                        setStartDateOpen(false);
                                    }}
                                    disabled={(date) => {
                                        const today = new Date();
                                        if (date > today) return true;
                                        if (endDate && date > endDate) return true;
                                        return false;
                                    }}
                                    modifiers={{
                                        hasReports: (date) => datesWithReports.has(format(date, 'yyyy-MM-dd'))
                                    }}
                                    modifiersStyles={{
                                        hasReports: {
                                            fontWeight: 'bold',
                                            backgroundColor: '#3b82f6',
                                            color: 'white',
                                            borderRadius: '4px'
                                        }
                                    }}
                                />
                            </PopoverContent>
                        </Popover>
                        <span className="text-muted-foreground">-</span>
                        <Popover open={endDateOpen} onOpenChange={setEndDateOpen}>
                            <PopoverTrigger asChild>
                                <Button variant="outline" size="sm" className="h-9 w-28 justify-start text-left font-normal bg-white dark:bg-slate-800 border-gray-200 dark:border-gray-700">
                                    <span className="truncate">{endDate ? format(endDate, "MMM dd") : "End"}</span>
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-auto p-0" align="end">
                                <Calendar
                                    mode="single"
                                    selected={endDate}
                                    onSelect={(date) => {
                                        setEndDate(date);
                                        setEndDateOpen(false);
                                    }}
                                    disabled={(date) => {
                                        const today = new Date();
                                        if (date > today) return true;
                                        if (startDate && date < startDate) return true;
                                        return false;
                                    }}
                                    modifiers={{
                                        hasReports: (date) => datesWithReports.has(format(date, 'yyyy-MM-dd'))
                                    }}
                                    modifiersStyles={{
                                        hasReports: {
                                            fontWeight: 'bold',
                                            backgroundColor: '#3b82f6',
                                            color: 'white',
                                            borderRadius: '4px'
                                        }
                                    }}
                                />
                            </PopoverContent>
                        </Popover>
                    </div>
                )}
            </div>

            {/* Search Filter */}
            <div className="relative w-full md:w-64">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="Search reports..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 h-9 bg-white dark:bg-slate-800 border-gray-200 dark:border-gray-700"
                />
                {searchQuery && (
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSearchQuery('')}
                        className="absolute right-1 top-1 h-7 w-7 p-0 hover:bg-muted"
                    >
                        <XCircle className="h-3 w-3" />
                    </Button>
                )}
            </div>

            {/* Filter Results Badge */}
            <Badge variant="outline" className="h-9 px-3 bg-white dark:bg-slate-800 border-gray-200 dark:border-gray-700 text-muted-foreground whitespace-nowrap">
                {filteredReports.length} / {reports.length}
            </Badge>

            {/* Clear Filters Button (only if filters active) */}
            {(selectedProject !== 'all' || selectedDate || startDate || endDate || searchQuery) && (
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                        setSelectedProject('all');
                        clearAllDateFilters();
                        setSearchQuery('');
                    }}
                    className="h-9 px-3 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                >
                    Clear
                </Button>
            )}
        </motion.div>
    );
};
