import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAuditProcess, validateAuditReport } from '../scripts/audit-report-validation.mjs';

const empty = () => ({ auditReportVersion: 2, vulnerabilities: {}, metadata: {
  vulnerabilities: { info: 0, low: 0, moderate: 0, high: 0, critical: 0, total: 0 }
} });
const result = (report, status = 0) => ({ stdout: JSON.stringify(report), status, signal: null });
test('audit rejects unavailable, error-only, incomplete, or inconsistent reports', () => {
  for (const report of [{}, { error: { code: 'NETWORK_ERROR' } },
    { ...empty(), metadata: {} }, { ...empty(), vulnerabilities: { x: { severity: 'high', via: [] } } }]) {
    assert.throws(() => validateAuditReport(report));
  }
  for (const r of [{ stdout: '', status: 0 }, { ...result(empty()), error: new Error('spawn failed') },
    { ...result(empty()), signal: 'SIGTERM' }, result(empty(), 2), result(empty(), 1)]) {
    assert.throws(() => parseAuditProcess(r));
  }
  assert.deepEqual(parseAuditProcess(result(empty())), empty());
});
test('a valid finding report remains visible even when npm exits nonzero', () => {
  const report = empty();
  report.vulnerabilities.fixture = { severity: 'high', via: [{ severity: 'high' }] };
  report.metadata.vulnerabilities.high = 1;
  report.metadata.vulnerabilities.total = 1;
  assert.deepEqual(parseAuditProcess(result(report, 1)), report);
});
