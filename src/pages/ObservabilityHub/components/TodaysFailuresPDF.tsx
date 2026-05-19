import React from 'react';
import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer';

export interface PDFFailureItem {
  name: string;
  suite: string;
  packageName: string;
  status: string;
  errorMessage: string;
  recurrenceLabel: string;
  totalRuns: number;
  totalFailures: number;
  failureRate: number;
  insight: string;
  lastFailedDate: string | null;
}

export interface TodaysFailuresPDFProps {
  date: string;
  projectFilter: string;
  totalFailures: number;
  recurringCount: number;
  newCount: number;
  overallFailureRate: string;
  failures: PDFFailureItem[];
}

const styles = StyleSheet.create({
  page: {
    padding: 40,
    fontSize: 10,
    fontFamily: 'Helvetica',
    color: '#1e293b',
  },
  header: {
    marginBottom: 24,
    borderBottomWidth: 2,
    borderBottomColor: '#e2e8f0',
    paddingBottom: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#0f172a',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 11,
    color: '#64748b',
  },
  summaryRow: {
    flexDirection: 'row',
    marginBottom: 20,
    gap: 12,
  },
  summaryCard: {
    flex: 1,
    padding: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  summaryLabel: {
    fontSize: 8,
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#0f172a',
    marginBottom: 10,
    marginTop: 8,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 4,
    marginBottom: 4,
  },
  tableHeaderText: {
    fontWeight: 'bold',
    fontSize: 8,
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  colName: { flex: 3 },
  colSuite: { flex: 2 },
  colStatus: { flex: 1 },
  colRecurrence: { flex: 1.5 },
  colRate: { flex: 1 },
  statusBadge: {
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 4,
    fontSize: 8,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  failedBadge: {
    backgroundColor: '#fef2f2',
    color: '#dc2626',
  },
  brokenBadge: {
    backgroundColor: '#fff7ed',
    color: '#ea580c',
  },
  recurringBadge: {
    color: '#dc2626',
    fontWeight: 'bold',
  },
  newBadge: {
    color: '#2563eb',
    fontWeight: 'bold',
  },
  regressionBadge: {
    color: '#d97706',
    fontWeight: 'bold',
  },
  insightSection: {
    marginTop: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  insightItem: {
    marginBottom: 10,
    padding: 8,
    backgroundColor: '#f8fafc',
    borderRadius: 4,
    borderLeftWidth: 3,
    borderLeftColor: '#3b82f6',
  },
  insightTestName: {
    fontSize: 9,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 3,
  },
  insightText: {
    fontSize: 8,
    color: '#475569',
    lineHeight: 1.4,
  },
  errorMessage: {
    fontSize: 7,
    color: '#94a3b8',
    fontFamily: 'Courier',
    marginTop: 3,
    maxLines: 2,
  },
  footer: {
    position: 'absolute',
    bottom: 30,
    left: 40,
    right: 40,
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingTop: 8,
  },
  footerText: {
    fontSize: 7,
    color: '#94a3b8',
  },
  noData: {
    textAlign: 'center',
    padding: 40,
    fontSize: 14,
    color: '#94a3b8',
  },
});

const getRecurrenceStyle = (label: string) => {
  if (label.startsWith('Recurring')) return styles.recurringBadge;
  if (label === 'Regression') return styles.regressionBadge;
  return styles.newBadge;
};

const TodaysFailuresPDF: React.FC<TodaysFailuresPDFProps> = ({
  date,
  projectFilter,
  totalFailures,
  recurringCount,
  newCount,
  overallFailureRate,
  failures,
}) => (
  <Document>
    <Page size="A4" style={styles.page}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Playwright Clarity — Today&apos;s Failure Report</Text>
        <Text style={styles.subtitle}>
          {date} {projectFilter !== 'all' ? `| Project: ${projectFilter}` : '| All Projects'}
        </Text>
      </View>

      {/* Summary Cards */}
      <View style={styles.summaryRow}>
        <View style={[styles.summaryCard, { backgroundColor: '#fef2f2' }]}>
          <Text style={styles.summaryLabel}>Total Failures</Text>
          <Text style={[styles.summaryValue, { color: '#dc2626' }]}>{totalFailures}</Text>
        </View>
        <View style={[styles.summaryCard, { backgroundColor: '#fef2f2' }]}>
          <Text style={styles.summaryLabel}>Recurring Issues</Text>
          <Text style={[styles.summaryValue, { color: '#ea580c' }]}>{recurringCount}</Text>
        </View>
        <View style={[styles.summaryCard, { backgroundColor: '#eff6ff' }]}>
          <Text style={styles.summaryLabel}>New Issues</Text>
          <Text style={[styles.summaryValue, { color: '#2563eb' }]}>{newCount}</Text>
        </View>
        <View style={[styles.summaryCard, { backgroundColor: '#f8fafc' }]}>
          <Text style={styles.summaryLabel}>Failure Rate</Text>
          <Text style={[styles.summaryValue, { color: '#475569' }]}>{overallFailureRate}%</Text>
        </View>
      </View>

      {failures.length === 0 ? (
        <Text style={styles.noData}>No failures detected today. All tests are passing!</Text>
      ) : (
        <>
          {/* Failures Table */}
          <Text style={styles.sectionTitle}>Failed Tests ({failures.length})</Text>
          <View style={styles.tableHeader}>
            <Text style={[styles.tableHeaderText, styles.colName]}>Test Name</Text>
            <Text style={[styles.tableHeaderText, styles.colSuite]}>Suite</Text>
            <Text style={[styles.tableHeaderText, styles.colStatus]}>Status</Text>
            <Text style={[styles.tableHeaderText, styles.colRecurrence]}>Recurrence</Text>
            <Text style={[styles.tableHeaderText, styles.colRate]}>Fail Rate</Text>
          </View>
          {failures.map((f, idx) => (
            <View key={idx} style={styles.tableRow} wrap={false}>
              <View style={styles.colName}>
                <Text style={{ fontSize: 9 }}>{f.name}</Text>
                <Text style={{ fontSize: 7, color: '#94a3b8', marginTop: 1 }}>{f.packageName}</Text>
              </View>
              <Text style={[{ fontSize: 8, color: '#64748b' }, styles.colSuite]}>{f.suite}</Text>
              <View style={styles.colStatus}>
                <Text style={[
                  styles.statusBadge,
                  f.status === 'failed' ? styles.failedBadge : styles.brokenBadge,
                ]}>
                  {f.status.toUpperCase()}
                </Text>
              </View>
              <Text style={[{ fontSize: 8 }, styles.colRecurrence, getRecurrenceStyle(f.recurrenceLabel)]}>
                {f.recurrenceLabel}
              </Text>
              <Text style={[{ fontSize: 9, fontWeight: 'bold' }, styles.colRate]}>
                {f.failureRate}%
              </Text>
            </View>
          ))}

          {/* Insights Section */}
          <View style={styles.insightSection}>
            <Text style={styles.sectionTitle}>Failure Insights</Text>
            {failures.map((f, idx) => (
              <View key={idx} style={styles.insightItem} wrap={false}>
                <Text style={styles.insightTestName}>{f.name}</Text>
                <Text style={styles.insightText}>{f.insight}</Text>
                {f.errorMessage ? (
                  <Text style={styles.errorMessage}>
                    Error: {f.errorMessage.substring(0, 200)}
                    {f.errorMessage.length > 200 ? '...' : ''}
                  </Text>
                ) : null}
              </View>
            ))}
          </View>
        </>
      )}

      {/* Footer */}
      <View style={styles.footer} fixed>
        <Text style={styles.footerText}>Generated by Playwright Clarity</Text>
        <Text style={styles.footerText}>{date}</Text>
      </View>
    </Page>
  </Document>
);

export default TodaysFailuresPDF;
