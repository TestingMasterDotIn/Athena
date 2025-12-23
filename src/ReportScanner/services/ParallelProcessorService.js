import { Worker } from 'worker_threads';
import * as path from 'path';
import * as os from 'os';
import { fileURLToPath } from 'url';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class ParallelProcessorService {
    constructor() {
        this.workerPool = [];
        this.taskQueue = [];
        this.pendingCallbacks = new Map();
        // Use number of CPU cores minus 1, with a minimum of 2 and maximum of 8
        this.maxWorkers = Math.min(8, Math.max(2, os.cpus().length - 1));
        this.workerScript = path.resolve(__dirname, '../workers/allureParser.worker.js');
        console.log(`Parallel processor initialized with ${this.maxWorkers} workers`);
    }
    static getInstance() {
        if (!ParallelProcessorService.instance) {
            ParallelProcessorService.instance = new ParallelProcessorService();
        }
        return ParallelProcessorService.instance;
    }
    async initializeWorker(workerId) {
        return new Promise((resolve, reject) => {
            try {
                console.log(`[ParallelProcessor] Initializing worker ${workerId} with script: ${this.workerScript}`);
                const worker = new Worker(this.workerScript);
                const workerPoolEntry = {
                    worker,
                    busy: false,
                    id: workerId
                };
                worker.on('error', (error) => {
                    console.error(`[ParallelProcessor] Worker ${workerId} error:`, error);
                    this.handleWorkerError(workerPoolEntry, error);
                });
                worker.on('exit', (code) => {
                    if (code !== 0) {
                        console.error(`[ParallelProcessor] Worker ${workerId} exited with code ${code}`);
                        this.removeWorker(workerPoolEntry);
                    } else {
                        console.log(`[ParallelProcessor] Worker ${workerId} exited cleanly`);
                    }
                });
                worker.on('message', (message) => {
                    // console.log(`[ParallelProcessor] Received message from worker ${workerId}:`, message.success ? 'Success' : 'Failure');
                    this.handleWorkerMessage(workerPoolEntry, message);
                });
                worker.on('online', () => {
                    console.log(`[ParallelProcessor] Worker ${workerId} is online`);
                });
                resolve(workerPoolEntry);
            }
            catch (error) {
                console.error(`[ParallelProcessor] Failed to initialize worker ${workerId}:`, error);
                reject(error);
            }
        });
    }
    async ensureWorkerPool() {
        if (this.workerPool.length < this.maxWorkers) {
            const promises = [];
            for (let i = this.workerPool.length; i < this.maxWorkers; i++) {
                promises.push(this.initializeWorker(i));
            }
            const newWorkers = await Promise.all(promises);
            this.workerPool.push(...newWorkers);
        }
    }
    getAvailableWorker() {
        return this.workerPool.find(w => !w.busy) || null;
    }
    handleWorkerMessage(workerEntry, message) {
        workerEntry.busy = false;
        // Find the task callback
        const taskId = message.taskId;
        const callback = this.pendingCallbacks.get(taskId);
        if (callback) {
            this.pendingCallbacks.delete(taskId);
            if (message.success) {
                callback.resolve(message.result);
            }
            else {
                callback.reject(new Error(message.error));
            }
        }
        // Process next task in queue
        this.processNextTask();
    }
    handleWorkerError(workerEntry, error) {
        workerEntry.busy = false;
        // Reject all pending tasks for this worker
        this.pendingCallbacks.forEach((callback, taskId) => {
            callback.reject(error);
            this.pendingCallbacks.delete(taskId);
        });
        // Remove the failed worker
        this.removeWorker(workerEntry);
        // Create a replacement worker
        this.initializeWorker(workerEntry.id).then(newWorker => {
            const index = this.workerPool.findIndex(w => w.id === workerEntry.id);
            if (index !== -1) {
                this.workerPool[index] = newWorker;
            }
            else {
                this.workerPool.push(newWorker);
            }
        });
    }
    removeWorker(workerEntry) {
        const index = this.workerPool.indexOf(workerEntry);
        if (index !== -1) {
            this.workerPool.splice(index, 1);
        }
        workerEntry.worker.terminate();
    }
    async processNextTask() {
        if (this.taskQueue.length === 0)
            return;
        const worker = this.getAvailableWorker();
        if (!worker)
            return;
        const task = this.taskQueue.shift();
        if (!task)
            return;
        worker.busy = true;
        worker.worker.postMessage({ ...task.data, taskId: task.id });
    }
    async processFolders(folders) {
        await this.ensureWorkerPool();
        const tasks = folders.map(folder => {
            return this.addTask({
                type: 'parseFolder',
                folderPath: folder.path,
                folderName: folder.name
            });
        });
        const results = await Promise.allSettled(tasks);
        return results
            .filter(result => result.status === 'fulfilled' && result.value !== null)
            .map(result => result.value);
    }
    async processFiles(files) {
        await this.ensureWorkerPool();
        const tasks = files.map(file => {
            return this.addTask({
                type: 'parseFile',
                filePath: file.path,
                isReportData: file.isReportData
            });
        });
        const results = await Promise.allSettled(tasks);
        return results
            .filter(result => result.status === 'fulfilled' && result.value !== null)
            .map(result => result.value);
    }
    addTask(data) {
        return new Promise((resolve, reject) => {
            const taskId = `task-${Date.now()}-${Math.random()}`;
            const task = {
                id: taskId,
                type: data.type,
                data: { ...data, taskId }
            };
            this.pendingCallbacks.set(taskId, { resolve, reject });
            this.taskQueue.push(task);
            this.processNextTask();
        });
    }
    async shutdown() {
        // Clear the task queue
        this.taskQueue = [];
        // Reject all pending callbacks
        this.pendingCallbacks.forEach(callback => {
            callback.reject(new Error('Service shutting down'));
        });
        this.pendingCallbacks.clear();
        // Terminate all workers
        await Promise.all(this.workerPool.map(workerEntry => {
            return workerEntry.worker.terminate();
        }));
        this.workerPool = [];
        console.log('Parallel processor service shut down');
    }
    getStats() {
        return {
            workers: this.workerPool.length,
            maxWorkers: this.maxWorkers,
            busyWorkers: this.workerPool.filter(w => w.busy).length,
            queuedTasks: this.taskQueue.length,
            pendingTasks: this.pendingCallbacks.size
        };
    }
}
export const parallelProcessor = ParallelProcessorService.getInstance();
