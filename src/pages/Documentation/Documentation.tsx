
import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Book,
    Layout,
    Database,
    Server,
    Cpu,
    GitBranch,
    Activity,
    Menu,
    X,
    ArrowLeft,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';

// Content Components
import ExecutiveSummary from './ExecutiveSummary';
import ReportHubInfo from './ReportHubInfo';
import ObservabilityHubInfo from './ObservabilityHubInfo';
import ApiReferenceContent from './ApiReferenceContent';
import AIHubInfo from './AIHubInfo';
import QTestHubInfo from './QTestHubInfo';
import DesignSystemInfo from './DesignSystemInfo';
import CopilotSDKInfo from './CopilotSDKInfo';

// Navigation Structure
const navigation = [
    {
        title: 'Overview',
        items: [
            { id: 'executive-summary', title: 'Executive Summary', icon: Book }
        ]
    },
    {
        title: 'Hub Analysis',
        items: [
            { id: 'reporthub-analysis', title: 'ReportHub', icon: Database },
            { id: 'observabilityhub-analysis', title: 'ObservabilityHub', icon: Activity },
            { id: 'aihub-analysis', title: 'AI Hub', icon: Cpu },
            { id: 'qtesthub-analysis', title: 'QTest Hub', icon: GitBranch }
        ]
    },
    {
        title: 'Guides',
        items: [
            { id: 'copilot-sdk', title: 'Copilot SDK Integration', icon: Cpu },
            { id: 'design-guide', title: 'Design System', icon: Layout },
            { id: 'api-dependencies', title: 'API Dependencies', icon: Server }
        ]
    }
];

const Documentation = () => {
    const navigate = useNavigate();
    const [activeSection, setActiveSection] = useState('executive-summary');
    const location = useLocation();

    // Handle deep linking from other pages (via state or query param)
    React.useEffect(() => {
        const queryParams = new URLSearchParams(location.search);
        const sectionParam = queryParams.get('section');

        if (location.state && location.state.section) {
            setActiveSection(location.state.section);
        } else if (sectionParam) {
            setActiveSection(sectionParam);
        }
    }, [location]);
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);

    const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);

    const renderContent = () => {
        switch (activeSection) {
            case 'executive-summary':
                return <ExecutiveSummary />;
            case 'reporthub-analysis':
                return <ReportHubInfo />;
            case 'observabilityhub-analysis':
                return <ObservabilityHubInfo />;
            case 'api-dependencies':
                return <ApiReferenceContent />;
            case 'design-guide':
                return <DesignSystemInfo />;
            case 'aihub-analysis':
                return <AIHubInfo />;
            case 'qtesthub-analysis':
                return <QTestHubInfo />;
            case 'copilot-sdk':
                return <CopilotSDKInfo />;
            default:
                return <div className="p-8 text-center text-gray-500">Content for {activeSection} is coming soon...</div>;
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex overflow-hidden">
            {/* Sidebar */}
            <motion.div
                initial={{ width: 280 }}
                animate={{ width: isSidebarOpen ? 280 : 0 }}
                className="bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex-shrink-0 relative z-20"
            >
                <div className="h-full flex flex-col">
                    <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
                        <Button variant="ghost" size="icon" onClick={() => navigate('/')} title="Back to Home" className="-ml-2">
                            <ArrowLeft className="h-5 w-5" />
                        </Button>
                        <div className="flex items-center gap-2 font-semibold text-lg text-slate-900 dark:text-white">
                            <Book className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                            <span>Docs</span>
                        </div>
                    </div>
                    <ScrollArea className="flex-1 py-4">
                        <div className="px-3 space-y-6">
                            {navigation.map((group, idx) => (
                                <div key={idx}>
                                    <h4 className="mb-2 px-4 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                        {group.title}
                                    </h4>
                                    <div className="space-y-1">
                                        {group.items.map((item) => (
                                            <Button
                                                key={item.id}
                                                variant={activeSection === item.id ? "secondary" : "ghost"}
                                                className={`w-full justify-start ${activeSection === item.id ? 'bg-purple-50 text-purple-700 dark:bg-purple-900/20 dark:text-purple-300' : ''}`}
                                                onClick={() => setActiveSection(item.id)}
                                            >
                                                <item.icon className="mr-2 h-4 w-4" />
                                                {item.title}
                                            </Button>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </ScrollArea>
                    <div className="p-4 border-t border-slate-200 dark:border-slate-800">
                        <Button
                            variant="outline"
                            className="w-full justify-start gap-2"
                            onClick={() => navigate('/')}
                        >
                            <ArrowLeft className="h-4 w-4" />
                            Back to Home
                        </Button>
                    </div>
                </div>
            </motion.div>

            {/* Main Content */}
            <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-slate-50 dark:bg-slate-950 relative">
                {/* Mobile/Collapse Header */}
                <div className="flex items-center p-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 lg:hidden">
                    <Button variant="ghost" size="icon" onClick={toggleSidebar}>
                        <Menu className="h-5 w-5" />
                    </Button>
                    <span className="ml-4 font-semibold">Documentation</span>
                </div>

                {/* Content Area */}
                <ScrollArea className="flex-1">
                    <div className="max-w-5xl mx-auto p-6 lg:p-10">
                        <AnimatePresence mode="wait">
                            <motion.div
                                key={activeSection}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -10 }}
                                transition={{ duration: 0.2 }}
                            >
                                {renderContent()}
                            </motion.div>
                        </AnimatePresence>
                    </div>
                </ScrollArea>
            </div>
        </div>
    );
};

export default Documentation;

