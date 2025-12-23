import React from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { Download, FileText, FileSpreadsheet, FileImage } from 'lucide-react';
import { TestData, TestBehavior } from '../../types/behaviors';

interface ExportButtonsProps {
  testData: TestData;
  filteredTests: TestBehavior[];
}

const ExportButtons: React.FC<ExportButtonsProps> = ({ testData, filteredTests }) => {
  const exportToCSV = () => {
    const headers = [
      'Name',
      'Status',
      'Duration (ms)',
      'Start Time',
      'Package',
      'Suite',
      'Thread',
      'Retry Count',
      'Error Message'
    ];

    const csvData = filteredTests.map(test => [
      test.name || test.fullName || '',
      test.status || '',
      test.duration || 0,
      test.time?.start ? new Date(test.time.start).toISOString() : '',
      test.packageName || '',
      test.suiteName || '',
      test.threadId || '',
      test.retryCount || 0,
      test.statusDetails?.message || ''
    ]);

    const csvContent = [
      headers.join(','),
      ...csvData.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `test-results-${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportToJSON = () => {
    const exportData = {
      metadata: {
        exportDate: new Date().toISOString(),
        totalTests: testData.totalTests,
        filteredTests: filteredTests.length,
        dateRange: testData.dateRange,
      },
      summary: {
        passed: testData.passedTests,
        failed: testData.failedTests,
        broken: testData.brokenTests,
        skipped: testData.skippedTests,
        duration: testData.totalDuration,
      },
      analytics: {
        flakiness: testData.flakiness,
        retryAnalysis: testData.retryAnalysis,
        failureClusters: testData.failureClusters,
        performanceMetrics: testData.performanceMetrics,
      },
      tests: filteredTests,
    };

    const jsonContent = JSON.stringify(exportData, null, 2);
    const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `test-results-${new Date().toISOString().split('T')[0]}.json`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportToPDF = async () => {
    // Create a comprehensive HTML report
    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Test Results Report</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; margin: 40px; color: #1e293b; }
          .header { border-bottom: 2px solid #e2e8f0; padding-bottom: 20px; margin-bottom: 30px; }
          h1 { margin: 0 0 10px 0; color: #0f172a; font-size: 24px; }
          .meta { color: #64748b; font-size: 14px; }
          .summary { display: grid; grid-template-columns: repeat(4, 1fr); gap: 20px; margin-bottom: 40px; }
          .summary-card { border: 1px solid #e2e8f0; padding: 20px; border-radius: 8px; background: #f8fafc; }
          .summary-card h3 { margin: 0 0 10px 0; color: #64748b; font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; }
          .summary-card .value { font-size: 28px; font-weight: bold; margin-bottom: 5px; color: #0f172a; }
          .passed { color: #10b981; }
          .failed { color: #ef4444; }
          .broken { color: #f59e0b; }
          .skipped { color: #64748b; }
          
          h2 { font-size: 18px; margin-top: 40px; margin-bottom: 20px; color: #0f172a; }
          
          table { width: 100%; border-collapse: collapse; font-size: 13px; }
          th { text-align: left; padding: 12px; background: #f1f5f9; color: #475569; font-weight: 600; border-bottom: 1px solid #e2e8f0; }
          td { padding: 12px; border-bottom: 1px solid #e2e8f0; color: #334155; }
          tr:last-child td { border-bottom: none; }
          
          .status-badge { padding: 4px 8px; border-radius: 4px; color: white; font-size: 11px; font-weight: 500; text-transform: capitalize; display: inline-block; }
          .status-passed { background-color: #10b981; }
          .status-failed { background-color: #ef4444; }
          .status-broken { background-color: #f59e0b; }
          .status-skipped { background-color: #94a3b8; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>Test Results Report</h1>
          <div class="meta">
            Generated on ${new Date().toLocaleString()} • Total Tests: ${filteredTests.length}
          </div>
        </div>

        <div class="summary">
          <div class="summary-card">
            <h3>Passed</h3>
            <div class="value passed">${testData.passedTests}</div>
            <div class="meta">${Math.round((testData.passedTests / testData.totalTests) * 100)}%</div>
          </div>
          <div class="summary-card">
            <h3>Failed</h3>
            <div class="value failed">${testData.failedTests}</div>
            <div class="meta">${Math.round((testData.failedTests / testData.totalTests) * 100)}%</div>
          </div>
          <div class="summary-card">
            <h3>Broken</h3>
            <div class="value broken">${testData.brokenTests}</div>
            <div class="meta">${Math.round((testData.brokenTests / testData.totalTests) * 100)}%</div>
          </div>
          <div class="summary-card">
            <h3>Duration</h3>
            <div class="value">${Math.round(testData.totalDuration / 1000 / 60)}m</div>
            <div class="meta">Avg: ${Math.round(testData.totalDuration / testData.totalTests / 1000)}s</div>
          </div>
        </div>

        ${testData.flakiness && testData.flakiness.flakyTests.length > 0 ? `
        <h2>Flaky Tests (${testData.flakiness.flakyTests.length})</h2>
        <table>
          <thead>
            <tr>
              <th>Test Name</th>
              <th>Pass Count</th>
              <th>Fail Count</th>
              <th>Flakiness Score</th>
            </tr>
          </thead>
          <tbody>
            ${testData.flakiness.flakyTests.slice(0, 10).map(test => `
              <tr>
                <td>${test.testName}</td>
                <td>${test.passCount}</td>
                <td>${test.failCount}</td>
                <td>${(test.flakinessScore * 100).toFixed(1)}%</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        ` : ''}

        <h2>Test Execution Details</h2>
        <table>
          <thead>
            <tr>
              <th style="width: 40%">Name</th>
              <th style="width: 10%">Status</th>
              <th style="width: 10%">Duration</th>
              <th style="width: 20%">Package</th>
              <th style="width: 20%">Suite</th>
            </tr>
          </thead>
          <tbody>
            ${filteredTests.slice(0, 100).map(test => `
              <tr>
                <td>${test.name || test.fullName || 'Unknown'}</td>
                <td><span class="status-badge status-${test.status}">${test.status}</span></td>
                <td>${test.duration ? (test.duration / 1000).toFixed(2) + 's' : 'N/A'}</td>
                <td>${test.packageName || 'N/A'}</td>
                <td>${test.suiteName || 'N/A'}</td>
              </tr>
            `).join('')}
            ${filteredTests.length > 100 ? `
              <tr>
                <td colspan="5" style="text-align: center; font-style: italic; color: #64748b; padding: 20px;">
                  ... and ${filteredTests.length - 100} more tests
                </td>
              </tr>
            ` : ''}
          </tbody>
        </table>
      </body>
      </html>
    `;

    // Create a new window and print
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(htmlContent);
      printWindow.document.close();
      printWindow.focus();
      setTimeout(() => {
        printWindow.print();
        printWindow.close();
      }, 500);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className="h-10 w-10 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm"
        >
          <Download className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onClick={exportToCSV} className="cursor-pointer">
          <FileSpreadsheet className="mr-2 h-4 w-4 text-emerald-500" />
          <span>Export CSV</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={exportToJSON} className="cursor-pointer">
          <FileText className="mr-2 h-4 w-4 text-blue-500" />
          <span>Export JSON</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={exportToPDF} className="cursor-pointer">
          <FileImage className="mr-2 h-4 w-4 text-rose-500" />
          <span>Export PDF Report</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default ExportButtons;
