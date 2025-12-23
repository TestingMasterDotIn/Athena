import { Request, Response } from 'express';
import * as fs from 'fs';
import * as path from 'path';

export async function scanReports(req: Request, res: Response) {
  try {
    console.log('API: Starting directory scan...');
    
    // Get the parent directory of the current working directory
    const currentDir = process.cwd();
    const parentDir = path.resolve(currentDir, '..');
    
    console.log('API: Current directory:', currentDir);
    console.log('API: Parent directory to scan:', parentDir);
    
    // Read the parent directory
    const folders = fs.readdirSync(parentDir, { withFileTypes: true })
      .filter(dirent => dirent.isDirectory())
      .map(dirent => dirent.name);
    
    console.log('API: All folders in parent directory:', folders);
    
    // Filter folders that match the TestAutomation pattern
    const testAutomationFolders = folders.filter(folder => 
      folder.includes('TestAutomation') || folder.includes('-TestAutomation-')
    );
    
    console.log('API: TestAutomation folders found:', testAutomationFolders);
    
    // Convert folders to report objects
    const reports = testAutomationFolders.map(folderName => {
      // Extract project name, date, and run index from folder name
      // Pattern: ProjectName-TestAutomation-YYYYMMDD.RunIndex
      const parts = folderName.split('-');
      let project = 'Unknown';
      let date = new Date().toISOString().split('T')[0];
      let runIndex = 1;
      
      if (parts.length >= 3) {
        project = parts[0];
        // Try to extract date and run index from the last part
        const lastPart = parts[parts.length - 1];
        const dateMatch = lastPart.match(/(\d{8})\.(\d+)/);
        if (dateMatch) {
          const dateStr = dateMatch[1];
          runIndex = parseInt(dateMatch[2]);
          // Convert YYYYMMDD to YYYY-MM-DD
          date = `${dateStr.substr(0, 4)}-${dateStr.substr(4, 2)}-${dateStr.substr(6, 2)}`;
        }
      }
      
      // Check if folder contains report files to determine status
      const folderPath = path.join(parentDir, folderName);
      let status = 'warning';
      let tests = { total: 0, passed: 0, failed: 0, skipped: 0 };
      let duration = 'Unknown';
      
      try {
        const folderContents = fs.readdirSync(folderPath);
        console.log(`API: Contents of ${folderName}:`, folderContents);
        
        // Look for common report files
        if (folderContents.some(file => file.toLowerCase().includes('index.html'))) {
          status = 'passed'; // Assume passed if index.html exists
        }
        
        // You can add more logic here to parse actual report files
        // and extract real test statistics
        
      } catch (error) {
        console.error(`API: Error reading folder ${folderName}:`, error.message);
      }
      
      return {
        project,
        name: folderName,
        date,
        runIndex,
        status,
        tests,
        duration
      };
    });
    
    console.log('API: Final report objects:', reports);
    
    res.json({
      success: true,
      folders: folders,
      testAutomationFolders: testAutomationFolders,
      reports: reports,
      scannedDirectory: parentDir
    });
    
  } catch (error) {
    console.error('API: Error scanning directory:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      folders: [],
      reports: []
    });
  }
}
