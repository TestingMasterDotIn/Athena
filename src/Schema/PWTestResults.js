import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class PWTestResults {
    constructor() {
        this.history = [];
    }

    /**
     * Adds a new test result to the history if it doesn't already exist.
     * Deduplication is based on the report's absolute path.
     * @param {Object} reportJson - The parsed JSON content of test-results.json
     * @param {string} sourcePath - The file path where this JSON was found
     */
    addResult(reportJson, sourcePath) {
        if (!reportJson || !reportJson.suites) return;

        // Check if we already have this report imported
        const existingIndex = this.history.findIndex(entry => entry.sourcePath === sourcePath);

        const entry = {
            id: Buffer.from(sourcePath).toString('base64'),
            sourcePath: sourcePath,
            importedAt: new Date().toISOString(),
            data: reportJson
        };

        if (existingIndex !== -1) {
            // Update existing entry with fresh data
            this.history[existingIndex] = entry;
        } else {
            // Add new entry
            this.history.push(entry);
            console.log(`[PWTestResults] Added new report from: ${sourcePath}`);
        }
    }

    /**
     * Returns the entire history array.
     */
    getHistory() {
        return this.history;
    }

    /**
     * Clear history
     */
    clear() {
        this.history = [];
    }

    /**
     * Synchronizes the history with the provided list of valid file paths.
     * Removes any entries whose sourcePath is not in the validPaths list.
     * @param {string[]} validPaths - List of absolute file paths that currently exist.
     */
    sync(validPaths) {
        if (!validPaths || !Array.isArray(validPaths)) return;

        const initialLength = this.history.length;
        // Keep only entries that are in the validPaths list
        this.history = this.history.filter(entry => validPaths.includes(entry.sourcePath));

        if (this.history.length !== initialLength) {
            console.log(`[PWTestResults] Pruned ${initialLength - this.history.length} stale entries.`);
        }
    }
}

export default new PWTestResults();
