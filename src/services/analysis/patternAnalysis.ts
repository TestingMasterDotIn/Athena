import { TestBehavior } from '@/types/behaviors';

export interface FailurePattern {
    id: string;
    signature: string; // The sanitized error message (pattern)
    count: number;
    tests: TestBehavior[];
    commonFeatures: {
        browser?: string;
        platform?: string;
        specFile?: string;
    };
}

/**
 * sanitizes an error message by masking dynamic parts to identify the underlying pattern.
 */
const getErrorSignature = (message: string): string => {
    if (!message) return 'Unknown Error';

    // Truncate extremely long messages to avoid regex performance issues
    let pattern = message.length > 500 ? message.substring(0, 500) + '...' : message;

    // 1. Mask UUIDs/GUIDs
    pattern = pattern.replace(/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/g, '<GUID>');

    // 2. Mask Dates/Timestamps (ISO 8601-ish)
    pattern = pattern.replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?/g, '<TIMESTAMP>');

    // 3. Mask classic hex addresses (0x123abc)
    pattern = pattern.replace(/0x[0-9a-fA-F]+/g, '<MEM_ADDR>');

    // 4. Mask specific IDs often found in selectors (e.g., #user-123, .item-456)
    // Be careful not to mask all numbers, but potentially standalone large numbers
    // This regex looks for digits preceded by common ID delimiters
    pattern = pattern.replace(/([#._\-/])\d{3,}/g, '$1<ID>');

    // 5. Mask quoted strings that look like dynamic values (optional, can be aggressive)
    // pattern = pattern.replace(/'[^']*'/g, "'<VAL>'").replace(/"[^"]*"/g, '"<VAL>"');

    // Normalize whitespace
    return pattern.replace(/\s+/g, ' ').trim();
};

/**
 * Groups tests by their error message pattern.
 */
export const analyzeFailurePatterns = (tests: TestBehavior[]): FailurePattern[] => {
    const patterns = new Map<string, FailurePattern>();

    tests.forEach(test => {
        // Only analyze failed or broken tests with error details
        if (!['failed', 'broken'].includes(test.status) || !test.statusDetails?.message) {
            return;
        }

        const signature = getErrorSignature(test.statusDetails.message);

        if (!patterns.has(signature)) {
            patterns.set(signature, {
                id: Math.random().toString(36).substring(2, 15), // Simple random ID for browser compatibility
                signature,
                count: 0,
                tests: [],
                commonFeatures: {}
            });
        }

        const group = patterns.get(signature)!;
        group.count++;
        group.tests.push(test);
    });

    // Sort by frequency (highest first)
    return Array.from(patterns.values())
        .sort((a, b) => b.count - a.count);
};
