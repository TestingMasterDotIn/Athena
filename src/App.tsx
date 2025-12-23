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
import AIHub from "./pages/AIHub/Index";
import AISettingsPage from "./pages/AIHub/Settings";
import NotFound from "./pages/NotFound";
import AllureObserveLayout from "./pages/AllureObeserve/Layout";
import AllureObserveHome from "./pages/AllureObeserve/Home";
import AllureObserveDashboard from "./pages/AllureObeserve/Dashboard";
import AllureObserveTestExplorer from "./pages/AllureObeserve/TestExplorer";
import AllureObserveFailures from "./pages/AllureObeserve/Failures";
import AllureObserveFlakyInsights from "./pages/AllureObeserve/FlakyInsights";
import AllureObserveTimeline from "./pages/AllureObeserve/Timeline";
import AllureObserveHistory from "./pages/AllureObeserve/History";
import CICDHubLayout from "./pages/CICDHub/Layout";
import CICDHubHome from "./pages/CICDHub/Home";
import CICDHubPipelines from "./pages/CICDHub/Pipelines";
import CICDHubWorkflows from "./pages/CICDHub/Workflows";
import CICDHubDeployments from "./pages/CICDHub/Deployments";
import CICDHubArtifacts from "./pages/CICDHub/Artifacts";
import CICDHubAnalytics from "./pages/CICDHub/Analytics";
import CICDHubSettings from "./pages/CICDHub/Settings";
import CICDHubTestResults from "./pages/CICDHub/TestResults";
import ApiReference from "./pages/ApiReference/ApiReference";
import Documentation from "./pages/Documentation/Documentation";
import ComparePage from "./pages/Compare/ComparePage";

const queryClient = new QueryClient();

const App = () => {
  // For deployment in /Reports/ subfolder, set basename to /Reports
  // This should match the base path in vite.config.ts
  const basename = '/Reports';

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
        <DataProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <BrowserRouter basename={basename}>
              <Routes>
                <Route path="/" element={<Index />} />
                <Route path="/Hub" element={<Hub />} />
                <Route path="/compare" element={<ComparePage />} />
                <Route path="/api-reference" element={<ApiReference />} />
                <Route path="/documentation" element={<Documentation />} />
                <Route path="/AI" element={<AIHubLayout />}>
                  <Route index element={<AIHub />} />
                  <Route path="chat" element={<AIHub />} />
                  <Route path="agents" element={<AIHub />} />
                  <Route path="insights" element={<AIHub />} />
                  <Route path="history" element={<AIHub />} />
                  <Route path="usage" element={<AIHub />} />
                  <Route path="settings" element={<AISettingsPage />} />
                </Route>
                <Route path="/AllureObserve" element={<AllureObserveLayout />}>
                  <Route index element={<AllureObserveHome />} />
                  <Route path="Dashboard" element={<AllureObserveDashboard />} />
                  <Route path="TestExplorer" element={<AllureObserveTestExplorer />} />
                  <Route path="Failures" element={<AllureObserveFailures />} />
                  <Route path="FlakyInsights" element={<AllureObserveFlakyInsights />} />
                  <Route path="Timeline" element={<AllureObserveTimeline />} />
                  <Route path="History" element={<AllureObserveHistory />} />
                </Route>
                <Route path="/cicdhub" element={<CICDHubLayout />}>
                  <Route index element={<CICDHubHome />} />
                  <Route path="pipelines" element={<CICDHubPipelines />} />
                  <Route path="workflows" element={<CICDHubWorkflows />} />
                  <Route path="deployments" element={<CICDHubDeployments />} />
                  <Route path="artifacts" element={<CICDHubArtifacts />} />
                  <Route path="analytics" element={<CICDHubAnalytics />} />
                  <Route path="tests" element={<CICDHubTestResults />} />
                  <Route path="settings" element={<CICDHubSettings />} />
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
