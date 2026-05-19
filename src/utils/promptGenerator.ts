import { TestBehavior } from '../types/behaviors';

const AI_INSTRUCTIONS = `
# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.
`.trim();

/**
 * Strips ANSI escape codes from a string.
 */
function stripANSI(text: string): string {
  if (!text) return '';
  // Regex to match ANSI escape codes
  return text.replace(/[\u001b\u009b][[()#;?]*(?:[0-9]{1,4}(?:;[0-9]{0,4})*)?[0-9A-ORZcf-nqry=><]/g, '');
}

export interface PromptData {
  instructions: string;
  metadata: string;
  errorDetails: string;
  testSource: string;
  stdout: string;
  errorContext: string;
}

/**
 * Extracts raw prompt data from a Playwright test result structure.
 */
export async function extractPromptData(
  testResult: TestBehavior,
  _metadata: any,
  fetchFileContent: (path: string) => Promise<string | null>
): Promise<PromptData> {
  const data: PromptData = {
    instructions: AI_INSTRUCTIONS,
    metadata: '',
    errorDetails: '',
    testSource: '',
    stdout: '',
    errorContext: ''
  };

  // 1. Test Metadata
  let metadata = `- Name: ${testResult.name}\n`;
  if (testResult.location) {
    metadata += `- File: ${testResult.location.file}:${testResult.location.line}\n`;
  }
  if (testResult.project) {
    metadata += `- Project: ${testResult.project}\n`;
  }
  data.metadata = metadata.trim();

  // 2. Error Message and Stack
  if (testResult.statusDetails?.message || testResult.statusDetails?.trace) {
    let errorDetails = '';
    if (testResult.statusDetails.message) {
      errorDetails += stripANSI(testResult.statusDetails.message) + '\n\n';
    }
    if (testResult.statusDetails.trace) {
      errorDetails += stripANSI(testResult.statusDetails.trace) + '\n';
    }
    data.errorDetails = errorDetails.trim();
  }

  // 3. Test Source (Codeframe or Step Snippets)
  const codeframe = testResult.statusDetails?.codeframe;
  let testSourceText = '';

  if (codeframe) {
    testSourceText = codeframe;
  } else if (testResult.statusDetails?.steps?.length) {
    // Fallback: look for the first available snippet in steps
    const stepWithSnippet = testResult.statusDetails.steps.find(s => s.snippet);
    if (stepWithSnippet) {
      testSourceText = stepWithSnippet.snippet;
    }
  }

  if (testSourceText) {
    data.testSource = stripANSI(testSourceText).trim();
  }

  // 4. Stdout
  const stdoutAttachment = testResult.attachments?.find(a => 
    a.name === 'stdout' || a.name === 'stdout.txt' || (a.name === 'stdout' && a.contentType === 'text/plain')
  );
  if (stdoutAttachment) {
    let stdoutText = '';
    if ('body' in stdoutAttachment && (stdoutAttachment as any).body) {
      stdoutText = String((stdoutAttachment as any).body);
    } else if (stdoutAttachment.path) {
      const fetched = await fetchFileContent(stdoutAttachment.path);
      if (fetched) stdoutText = fetched;
    }
    if (stdoutText) {
      data.stdout = stripANSI(stdoutText).trim();
    }
  }

  // 5. Error Context
  const contextAttachment = testResult.attachments?.find(a => a.name === 'error-context');
  if (contextAttachment) {
    let contextText = '';
    if ('body' in contextAttachment && (contextAttachment as any).body) {
      contextText = String((contextAttachment as any).body);
    } else if (contextAttachment.path) {
      const fetched = await fetchFileContent(contextAttachment.path);
      if (fetched) contextText = fetched;
    }

    if (contextText) {
      data.errorContext = stripANSI(contextText).trim();
    }
  }

  return data;
}

/**
 * Builds the full comprehensive prompt intended for clipboard copy.
 */
export function buildFullPrompt(data: PromptData): string {
  let prompt = data.instructions + '\n\n';
  
  if (data.metadata) prompt += '# Test Metadata\n\n' + data.metadata + '\n\n';
  if (data.errorDetails) prompt += '# Error details\n\n```\n' + data.errorDetails + '\n```\n\n';
  if (data.testSource) prompt += '# TestSource\n\n```typescript\n' + data.testSource + '\n```\n\n';
  if (data.stdout) prompt += '# Stdout\n\n```\n' + data.stdout + '\n```\n\n';
  if (data.errorContext) prompt += '# Error Context\n\n' + data.errorContext + '\n\n';
  
  return prompt.trim();
}

/**
 * Builds a tailored prompt intended for the AI Fix Suggestion request.
 */
export function buildAnalysisPrompt(data: PromptData): string {
  let prompt = data.instructions + '\n\n';
  
  if (data.metadata) prompt += '# Test Metadata\n\n' + data.metadata + '\n\n';
  if (data.errorDetails) prompt += '# Error details\n\n```\n' + data.errorDetails + '\n```\n\n';
  if (data.testSource) prompt += '# TestSource\n\n```typescript\n' + data.testSource + '\n```\n\n';
  if (data.stdout) prompt += '# Stdout\n\n```\n' + data.stdout + '\n```\n\n';
  
  return prompt.trim();
}


