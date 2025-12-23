import { testDataService } from './testDataService';

export class ToolExecutionService {

    async executeTool(toolName: string, args: any): Promise<string> {
        console.log(`Executing tool: ${toolName} with args:`, args);

        try {
            switch (toolName) {
                case 'fetch_test_details':
                    return await this.fetchTestDetails(args.testName);
                case 'fetch_source_code':
                    return await this.fetchSourceCode(args.fileName);
                case 'fetch_error_logs':
                    return await this.fetchErrorLogs(args.testName);
                default:
                    return `Error: Tool '${toolName}' not found.`;
            }
        } catch (error) {
            console.error(`Error executing tool ${toolName}:`, error);
            return `Error executing tool: ${error.message}`;
        }
    }

    private async fetchTestDetails(testName: string): Promise<string> {
        if (!testName) return "Error: testName argument is required.";

        // In a real implementation, we would query the testDataService for specific test details
        // For now, we'll scan the summary to find the test
        const summary = await testDataService.getTestSummary();
        const allTests = [
            ...(summary?.overview?.topFailedTests || []),
            ...(summary?.overview?.slowestTests || [])
        ];

        const test = allTests.find((t: any) => t.name === testName || t.name.includes(testName));

        if (!test) {
            return `Test '${testName}' not found in the recent test summary. It might have passed or not run recently.`;
        }

        return JSON.stringify(test, null, 2);
    }

    private async fetchSourceCode(fileName: string): Promise<string> {
        if (!fileName) return "Error: fileName argument is required.";

        try {
            const API_BASE_URL = process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3000';
            const response = await fetch(`${API_BASE_URL}/api/test-source?fileName=${encodeURIComponent(fileName)}`);

            if (!response.ok) {
                const errorData = await response.json();
                return `Error fetching source code: ${errorData.error || response.statusText}`;
            }

            const data = await response.json();
            return `Source code for ${fileName}:\n\`\`\`typescript\n${data.content}\n\`\`\``;

        } catch (error) {
            return `Failed to fetch source code: ${error.message}`;
        }
    }

    private async fetchErrorLogs(testName: string): Promise<string> {
        if (!testName) return "Error: testName argument is required.";

        // Similar to fetchTestDetails, but focusing on error traces
        const summary = await testDataService.getTestSummary();
        const failedTest = summary?.overview?.topFailedTests?.find((t: any) => t.name === testName || t.name.includes(testName));

        if (!failedTest) {
            return `No failure logs found for '${testName}'. The test might have passed or is not in the top failures list.`;
        }

        let logs = `Error Logs for ${testName}:\n`;
        if (failedTest.errorMessage) {
            logs += `Message: ${failedTest.errorMessage}\n`;
        }
        // Note: In a real app, we would fetch the full stack trace from a dedicated endpoint or the Allure detail view
        // For now, we return what we have in the summary

        return logs;
    }
}

export const toolExecutionService = new ToolExecutionService();
