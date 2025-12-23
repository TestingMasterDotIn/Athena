export interface ToolParameter {
  type: string;
  properties: Record<string, any>;
  required?: string[];
}

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: ToolParameter;
}

export const tools: ToolDefinition[] = [
  {
    name: "fetch_test_details",
    description: "Get detailed status, duration, and error message for a specific test.",
    parameters: {
      type: "object",
      properties: {
        testName: {
          type: "string",
          description: "The name of the test to fetch details for"
        }
      },
      required: ["testName"]
    }
  },
  {
    name: "fetch_source_code",
    description: "Get the source code snippet for a specific test file.",
    parameters: {
      type: "object",
      properties: {
        fileName: {
          type: "string",
          description: "The name of the test file (e.g., 'LoginTest.spec.ts')"
        }
      },
      required: ["fileName"]
    }
  },
  {
    name: "fetch_error_logs",
    description: "Get full stack trace and logs for a failed test.",
    parameters: {
      type: "object",
      properties: {
        testName: {
          type: "string",
          description: "The name of the test to fetch logs for"
        }
      },
      required: ["testName"]
    }
  }
];
