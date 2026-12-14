import { spawnSync } from "node:child_process";
import { parseAuditProcess, findBlockingAuditFindings } from "./audit-report-validation.mjs";

const result = spawnSync("npm", ["audit", "--json"], {
  encoding: "utf8",
  timeout: 120000,
  maxBuffer: 16 * 1024 * 1024,
  shell: process.platform === "win32"
});

let blockers;
try {
  blockers = findBlockingAuditFindings(parseAuditProcess(result));
} catch {
  console.error("DEPENDENCY_AUDIT_FAIL npm audit unavailable or invalid report");
  process.exit(1);
}

if (blockers.length) {
  console.error("DEPENDENCY_AUDIT_FAIL");
  console.error(JSON.stringify(blockers, null, 2));
  process.exit(1);
}

console.log("DEPENDENCY_AUDIT_PASS high_or_critical_unapproved=0 temporary_tooling_exception_roots=0");
