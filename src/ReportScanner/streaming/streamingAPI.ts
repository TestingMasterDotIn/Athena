import { Request, Response } from 'express';
import { Transform, Readable } from 'stream';
import * as fs from 'fs';
import * as path from 'path';
import { cacheManager } from '../cache/CacheManager';

interface StreamOptions {
  batchSize: number;
  delayMs: number;
  format: 'json' | 'ndjson' | 'csv';
}

// JSON Array Stream Transformer
class JSONArrayStream extends Transform {
  private isFirst = true;
  private format: string;

  constructor(format: 'json' | 'ndjson' | 'csv' = 'json') {
    super({ objectMode: true });
    this.format = format;
  }

  _transform(chunk: any, encoding: string, callback: Function) {
    try {
      if (this.format === 'ndjson') {
        // Newline-delimited JSON
        this.push(JSON.stringify(chunk) + '\n');
      } else if (this.format === 'csv') {
        // CSV format (simplified)
        if (this.isFirst) {
          const headers = Object.keys(chunk).join(',') + '\n';
          this.push(headers);
          this.isFirst = false;
        }
        const values = Object.values(chunk).map(v => 
          typeof v === 'string' ? `"${v.replace(/"/g, '""')}"` : v
        ).join(',') + '\n';
        this.push(values);
      } else {
        // Standard JSON array
        if (this.isFirst) {
          this.push('[');
          this.isFirst = false;
        } else {
          this.push(',');
        }
        this.push(JSON.stringify(chunk));
      }
      callback();
    } catch (error) {
      callback(error);
    }
  }

  _final(callback: Function) {
    if (this.format === 'json') {
      this.push(']');
    }
    callback();
  }
}

// Stream all test results with batching
export async function streamAllureTests(req: Request, res: Response) {
  try {
    const format = (req.query.format as 'json' | 'ndjson' | 'csv') || 'json';
    const batchSize = parseInt(req.query.batchSize as string) || 100;
    const projectFilter = req.query.project as string;
    const statusFilter = req.query.status as string;
    
    // Set appropriate headers
    if (format === 'csv') {
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="allure-tests.csv"');
    } else if (format === 'ndjson') {
      res.setHeader('Content-Type', 'application/x-ndjson');
    } else {
      res.setHeader('Content-Type', 'application/json');
    }
    
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Transfer-Encoding', 'chunked');
    
    // Get data from cache or load it
    const cacheKey = 'allure-reports-all';
    let fullData = cacheManager.get(cacheKey);
    
    if (!fullData) {
      // If not cached, return error (should be cached by now)
      return res.status(503).json({ 
        error: 'Data not ready. Please try again in a few seconds.' 
      });
    }
    
    // Create readable stream from data
    const testStream = new Readable({ objectMode: true });
    const jsonStream = new JSONArrayStream(format);
    
    // Pipe streams to response
    testStream
      .pipe(jsonStream)
      .pipe(res)
      .on('error', (error) => {
        console.error('Streaming error:', error);
        if (!res.headersSent) {
          res.status(500).json({ error: 'Streaming failed' });
        }
      });
    
    // Push data in batches
    let pushedCount = 0;
    
    for (const report of (fullData as any).reports) {
      if (!report.tests) continue;
      
      for (const test of report.tests) {
        // Apply filters
        if (projectFilter && report.projectName !== projectFilter) continue;
        if (statusFilter && test.status !== statusFilter) continue;
        
        // Push test data
        testStream.push({
          project: report.projectName,
          report: report.folderName,
          date: report.date,
          ...test
        });
        
        pushedCount++;
        
        // Batch delay to prevent overwhelming the client
        if (pushedCount % batchSize === 0) {
          await new Promise(resolve => setTimeout(resolve, 10));
        }
      }
    }
    
    // End the stream
    testStream.push(null);
    
  } catch (error: any) {
    console.error('Stream error:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: error.message });
    }
  }
}

// Stream report updates using Server-Sent Events
export async function streamReportUpdates(req: Request, res: Response) {
  // Set SSE headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');
  
  // Send initial connection message
  res.write('event: connected\n');
  res.write('data: {"status": "connected"}\n\n');
  
  // Import file watcher
  const { fileWatcherService } = await import('../services/FileWatcherService');
  
  // Listen for file changes
  const updateHandler = (updatedFolders: string[]) => {
    const event = {
      type: 'report-update',
      folders: updatedFolders,
      timestamp: new Date().toISOString()
    };
    
    res.write(`event: update\n`);
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  };
  
  fileWatcherService.on('reports-updated', updateHandler);
  
  // Send heartbeat every 30 seconds
  const heartbeat = setInterval(() => {
    res.write('event: heartbeat\n');
    res.write('data: {"status": "alive"}\n\n');
  }, 30000);
  
  // Clean up on client disconnect
  req.on('close', () => {
    fileWatcherService.off('reports-updated', updateHandler);
    clearInterval(heartbeat);
    res.end();
  });
}

// Stream large files efficiently
export async function streamReportFile(req: Request, res: Response) {
  try {
    const { reportId, fileName } = req.params;
    
    // Construct file path
    const currentDir = process.cwd();
    const parentDir = path.resolve(currentDir, '..');
    const scanDir = path.resolve(parentDir, 'AutomationReports');
    const filePath = path.join(scanDir, reportId, fileName);
    
    // Security check - prevent path traversal
    if (!filePath.startsWith(scanDir)) {
      return res.status(403).json({ error: 'Access denied' });
    }
    
    // Check if file exists
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File not found' });
    }
    
    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const range = req.headers.range;
    
    if (range) {
      // Support range requests for large files
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunkSize = (end - start) + 1;
      
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': 'application/json'
      });
      
      const stream = fs.createReadStream(filePath, { start, end });
      stream.pipe(res);
    } else {
      // Stream entire file
      res.writeHead(200, {
        'Content-Length': fileSize,
        'Content-Type': 'application/json'
      });
      
      const stream = fs.createReadStream(filePath);
      stream.pipe(res);
    }
    
  } catch (error: any) {
    console.error('File streaming error:', error);
    res.status(500).json({ error: error.message });
  }
}