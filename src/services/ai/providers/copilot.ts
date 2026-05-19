import { AIProvider, AIMessage, AICompletionOptions, AIResponse, TokenUsage } from '../types';

const ACCEPTABLE_MODELS = [
  'gpt-4.1', 'gpt-5.4', 'gpt-5.4-mini', 'claude-sonnet-4.6',
  'claude-3-5-sonnet', 'claude-3-5-haiku',
  'gemini-1.5-pro', 'gemini-1.5-flash',
  'local-llama-3', 'local-mistral'
];

/**
 * CopilotProvider — AI provider that uses GitHub Copilot via a server-side proxy.
 * The actual GitHub token lives on the server (GITHUB_COPILOT_TOKEN env var);
 * the client never sees it. All requests go through /api/copilot/*.
 */
export class CopilotProvider implements AIProvider {
  name = 'GitHub Copilot';
  private baseUrl: string;

  constructor(_apiKey?: string, config?: { baseUrl?: string }) {
    // apiKey is ignored — token is server-side only.
    this.baseUrl = config?.baseUrl || '';
  }

  /**
   * Parse retry-after hint from a rate-limit error message.
   * Looks for patterns like "Please wait 38 seconds" in the error body.
   */
  private parseRetryAfter(errBody: any): number {
    const msg = typeof errBody?.error === 'string' ? errBody.error : JSON.stringify(errBody);
    const match = msg?.match(/wait\s+(\d+)\s*seconds?/i);
    return match ? parseInt(match[1], 10) : 0;
  }

  private validateModel(model: string) {
    if (!ACCEPTABLE_MODELS.includes(model)) {
      console.warn(`[AI Provider] Warning: Model "${model}" is not in the recognized list of acceptable models. Please use one of the following: \n- ${ACCEPTABLE_MODELS.join('\n- ')}`);
    }
  }

  async complete(messages: AIMessage[], options?: AICompletionOptions): Promise<AIResponse> {
    const model = import.meta.env.VITE_COPILOT_MODEL || options?.model || 'gpt-4.1';
    this.validateModel(model);

    const requestBody = {
      messages: messages.map(msg => ({
        role: msg.role,
        content: msg.content,
        ...(msg.toolCalls ? { toolCalls: msg.toolCalls } : {}),
        ...(msg.toolCallId ? { toolCallId: msg.toolCallId } : {}),
      })),
      model,
      temperature: options?.temperature ?? 0.4,
      maxTokens: options?.maxTokens ?? 2000,
      sessionId: options?.sessionId,
    };

    const MAX_RETRIES = 3;
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      const response = await fetch(`${this.baseUrl}/api/copilot/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });

      if (response.ok) {
        return this.parseResponse(response, options);
      }

      const errBody = await response.json().catch(() => ({}));
      const status = response.status;
      const isRateLimit = status === 429 || (status === 502 && JSON.stringify(errBody).includes('429'));

      if (isRateLimit && attempt < MAX_RETRIES) {
        const retryAfterHint = this.parseRetryAfter(errBody);
        const backoff = retryAfterHint > 0
          ? (retryAfterHint + 2) * 1000                       // use server hint + 2s buffer
          : Math.min(5000 * Math.pow(2, attempt), 60000);     // exponential: 5s, 10s, 20s
        console.warn(`[Copilot] Rate limited (attempt ${attempt + 1}/${MAX_RETRIES}). Retrying in ${(backoff / 1000).toFixed(0)}s...`);
        await new Promise(r => setTimeout(r, backoff));
        continue;
      }

      lastError = new Error(
        `Copilot API error (${status}): ${(errBody as any)?.error || response.statusText}`
      );
      break;
    }

    throw lastError ?? new Error('Copilot API request failed after retries');
  }

  private async parseResponse(response: Response, options?: AICompletionOptions): Promise<AIResponse> {

    const data = await response.json();

    const tokenUsage: TokenUsage = {
      promptTokens: data.usage?.prompt_tokens ?? 0,
      completionTokens: data.usage?.completion_tokens ?? 0,
      totalTokens: data.usage?.total_tokens ?? 0,
      estimatedCost: 0,
    };

    return {
      content: data.content ?? data.choices?.[0]?.message?.content ?? '',
      tokenUsage,
      finishReason: data.finishReason ?? data.choices?.[0]?.finish_reason ?? 'stop',
      model: data.model ?? import.meta.env.VITE_COPILOT_MODEL ?? options?.model ?? 'gpt-4.1',
      toolCalls: data.toolCalls ?? data.choices?.[0]?.message?.tool_calls,
    };
  }

  /**
   * Stream a completion — returns a ReadableStream of text chunks.
   * Useful for real-time UI feedback (typing effect).
   */
  async completeStream(
    messages: AIMessage[],
    options?: AICompletionOptions,
    onChunk?: (chunk: string) => void
  ): Promise<AIResponse> {
    const model = import.meta.env.VITE_COPILOT_MODEL || options?.model || 'gpt-4.1';
    this.validateModel(model);

    const requestBody = {
      messages: messages.map(msg => ({
        role: msg.role,
        content: msg.content,
      })),
      model,
      temperature: options?.temperature ?? 0.4,
      maxTokens: options?.maxTokens ?? 2000,
      sessionId: options?.sessionId,
    };

    const response = await fetch(`${this.baseUrl}/api/copilot/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      const errBody = await response.json().catch(() => ({}));
      throw new Error(
        `Copilot stream error (${response.status}): ${(errBody as any)?.error || response.statusText}`
      );
    }

    const reader = response.body?.getReader();
    const decoder = new TextDecoder();
    let fullContent = '';
    let buffer = '';          // Accumulates partial SSE lines across chunks
    let finishReason = 'stop';
    let promptTokens = 0;
    let completionTokens = 0;

    if (reader) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        // SSE lines are separated by double-newline; individual lines by \n
        const lines = buffer.split('\n');
        // Keep the last (possibly incomplete) line in the buffer
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith(':')) continue;          // skip empty / comment
          if (trimmed === 'data: [DONE]') continue;                   // stream end sentinel

          if (trimmed.startsWith('data: ')) {
            try {
              const json = JSON.parse(trimmed.slice(6));
              const delta = json.choices?.[0]?.delta;
              if (delta?.content) {
                fullContent += delta.content;
                onChunk?.(delta.content);
              }
              // Capture metadata
              if (json.choices?.[0]?.finish_reason) finishReason = json.choices[0].finish_reason;
              if (json.usage) {
                promptTokens = json.usage.prompt_tokens ?? promptTokens;
                completionTokens = json.usage.completion_tokens ?? completionTokens;
              }
            } catch {
              // Partial JSON or non-JSON line — ignore
            }
          }
        }
      }
    }

    return {
      content: fullContent,
      tokenUsage: {
        promptTokens,
        completionTokens,
        totalTokens: promptTokens + completionTokens,
        estimatedCost: 0,
      },
      finishReason,
      model,
    };
  }

  async validateApiKey(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/api/copilot/status`);
      if (!response.ok) return false;
      const data = await response.json();
      return data.configured === true;
    } catch {
      return false;
    }
  }

  async getModels(): Promise<string[]> {
    return ACCEPTABLE_MODELS;
  }

  estimateCost(_tokens: number, _model?: string): number {
    // Copilot is subscription-based — no per-token cost to the user.
    return 0;
  }
}
