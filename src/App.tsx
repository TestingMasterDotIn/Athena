import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { DataProvider } from "@/context/DataContext";
import Index from "./pages/Index";
import Hub from "./pages/Hub";
import AIHubLayout from "./pages/AIHub/Layout";
import AIHubDashboard from "./pages/AIHub/Dashboard";
import AIHubChat from "./pages/AIHub/Chat";
import AIHubAgents from "./pages/AIHub/Agents";
import AIHubInsights from "./pages/AIHub/Insights";
import AIHubHistory from "./pages/AIHub/History";
import AIHubUsage from "./pages/AIHub/Usage";
import AISettingsPage from "./pages/AIHub/Settings";
import NotFound from "./pages/NotFound";
import ObservabilityHubLayout from "./pages/ObservabilityHub/Layout";
import ObservabilityHubHome from "./pages/ObservabilityHub/Home";
import ObservabilityHubDashboard from "./pages/ObservabilityHub/Dashboard";
import ObservabilityHubTestExplorer from "./pages/ObservabilityHub/TestExplorer";
import ObservabilityHubFailures from "./pages/ObservabilityHub/Failures";
import ObservabilityHubFlakyInsights from "./pages/ObservabilityHub/FlakyInsights";
import ObservabilityHubTimeline from "./pages/ObservabilityHub/Timeline";
import ObservabilityHubHistory from "./pages/ObservabilityHub/History";
import ObservabilityHubReleaseReadiness from "./pages/ObservabilityHub/ReleaseReadiness";
import ObservabilityHubSkippedTests from "./pages/ObservabilityHub/SkippedTests";
import QTestHubLayout from "./pages/QTestHub/Layout";
import QTestHubProjects from "./pages/QTestHub/Projects";
import QTestHubTestCases from "./pages/QTestHub/TestCases";
import QTestHubAnalytics from "./pages/QTestHub/Analytics";
import JiraHubLayout from "./pages/JiraHub/Layout";
import JiraHubSearch from "./pages/JiraHub/Search";
import AzHubLayout from "./pages/AzHub/Layout";
import AzHubSearch from "./pages/AzHub/Search";
import CICDHubLayout from "./pages/CICDHub/Layout";
import CICDHubPullRequests from "./pages/CICDHub/PullRequests";
import AgentSessions from "./pages/CICDHub/AgentSessions";

import Documentation from "./pages/Documentation/Documentation";
import ComparePage from "./pages/ReportHub/ComparePage";
import ScrollToTop from "@/components/ScrollToTop";

const queryClient = new QueryClient();

const App = () => {
  // For deployment in /Reports/ subfolder, set basename to /Reports
  // This should match the base path in vite.config.ts
  const basename = '/Reports';

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} storageKey="playwright-clarity-theme">
        <DataProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <BrowserRouter basename={basename}>
              <ScrollToTop />
              <Routes>
                <Route path="/" element={<Index />} />
                <Route path="/Hub" element={<Hub />} />
                <Route path="/compare" element={<ComparePage />} />

                <Route path="/documentation" element={<Documentation />} />
                <Route path="/AI" element={<AIHubLayout />}>
                  <Route index element={<AIHubDashboard />} />
                  <Route path="dashboard" element={<AIHubDashboard />} />
                  <Route path="chat" element={<AIHubChat />} />
                  <Route path="agents" element={<AIHubAgents />} />
                  <Route path="insights" element={<AIHubInsights />} />
                  <Route path="history" element={<AIHubHistory />} />
                  <Route path="usage" element={<AIHubUsage />} />
                  <Route path="settings" element={<AISettingsPage />} />
                </Route>
                <Route path="/ObservabilityHub" element={<ObservabilityHubLayout />}>
                  <Route index element={<ObservabilityHubHome />} />
                  <Route path="Dashboard" element={<ObservabilityHubDashboard />} />
                  <Route path="TestExplorer" element={<ObservabilityHubTestExplorer />} />
                  <Route path="Failures" element={<ObservabilityHubFailures />} />
                  <Route path="FlakyInsights" element={<ObservabilityHubFlakyInsights />} />
                  <Route path="Timeline" element={<ObservabilityHubTimeline />} />
                  <Route path="History" element={<ObservabilityHubHistory />} />
                  <Route path="ReleaseReadiness" element={<ObservabilityHubReleaseReadiness />} />
                  <Route path="SkippedTests" element={<ObservabilityHubSkippedTests />} />
                </Route>
                <Route path="/qtesthub" element={<QTestHubLayout />}>
                  <Route index element={<QTestHubProjects />} />
                  <Route path="test-cases" element={<QTestHubTestCases />} />
                  <Route path="analytics" element={<QTestHubAnalytics />} />
                </Route>
                <Route path="/jirahub" element={<JiraHubLayout />}>
                  <Route index element={<JiraHubSearch />} />
                </Route>
                <Route path="/azhub" element={<AzHubLayout />}>
                  <Route index element={<AzHubSearch />} />
                </Route>
                <Route path="/cicdhub" element={<CICDHubLayout />}>
                  <Route index element={<CICDHubPullRequests />} />
                  <Route path="pull-requests" element={<CICDHubPullRequests />} />
                  <Route path="agents" element={<AgentSessions />} />
                </Route>
                {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                <Route path="*" element={<NotFound />} />
              </Routes>
            </BrowserRouter>
          </TooltipProvider>
        </DataProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
};

export default App;
