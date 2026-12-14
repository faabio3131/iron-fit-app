// npm audit failure is not evidence of zero vulnerabilities.
export function validateAuditReport(report) {
  if (!report || typeof report !== 'object' || Array.isArray(report) ||
      report.error || report.auditReportVersion !== 2 ||
      !report.vulnerabilities || typeof report.vulnerabilities !== 'object' ||
      Array.isArray(report.vulnerabilities)) {
    throw new Error('AUDIT_REPORT_INVALID');
  }
  const counts = report.metadata?.vulnerabilities;
  const levels = ['info', 'low', 'moderate', 'high', 'critical'];
  if (!counts || [...levels, 'total'].some(k => !Number.isSafeInteger(counts[k]) || counts[k] < 0)) {
    throw new Error('AUDIT_COUNTS_INVALID');
  }
  const actual = Object.fromEntries(levels.map(k => [k, 0]));
  for (const item of Object.values(report.vulnerabilities)) {
    if (!item || !levels.includes(item.severity) || !Array.isArray(item.via)) {
      throw new Error('AUDIT_FINDING_INVALID');
    }
    actual[item.severity]++;
  }
  if (levels.some(k => counts[k] !== actual[k]) ||
      counts.total !== levels.reduce((total, k) => total + actual[k], 0)) {
    throw new Error('AUDIT_COUNTS_MISMATCH');
  }
  return report;
}

export function parseAuditProcess(result) {
  if (result.error || result.signal || ![0, 1].includes(result.status) ||
      typeof result.stdout !== 'string' || !result.stdout.trim()) {
    throw new Error('AUDIT_PROCESS_FAILED');
  }
  const report = validateAuditReport(JSON.parse(result.stdout));
  if (result.status === 1 && report.metadata.vulnerabilities.total === 0) {
    throw new Error('AUDIT_EXIT_UNEXPLAINED');
  }
  return report;
}

// No high/critical exception remains approved: the previous temporary waivers
// expired on 2026-11-15. Treat even inconsistent nested advisory severity as
// blocking rather than trusting a weaker aggregate severity.
export function findBlockingAuditFindings(report) {
  validateAuditReport(report);
  const blocking = new Set(['high', 'critical']);
  return Object.entries(report.vulnerabilities).flatMap(([name, finding]) => {
    const nested = finding.via.filter(via => via && typeof via === 'object');
    const severity = [finding.severity, ...nested.map(via => String(via.severity ?? '').toLowerCase())]
      .find(level => level === 'critical')
      ?? [finding.severity, ...nested.map(via => String(via.severity ?? '').toLowerCase())]
        .find(level => blocking.has(level));
    return severity ? [{ name, severity, reason: 'no active high/critical waiver' }] : [];
  });
}
