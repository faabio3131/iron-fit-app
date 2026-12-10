import { spawnSync } from "node:child_process";
import { parseAuditProcess } from "./audit-report-validation.mjs";

const APPROVED = new Map([
  ["GHSA-vfj7-8cjw-p6xm", {
    packageName: "braces",
    url: "https://github.com/advisories/GHSA-vfj7-8cjw-p6xm",
    expires: "2026-11-15T00:00:00Z"
  }],
  ["GHSA-86w9-cpqp-85rv", {
    packageName: "node-forge",
    url: "https://github.com/advisories/GHSA-86w9-cpqp-85rv",
    expires: "2026-11-15T00:00:00Z"
  }]
  // GHSA-mrhx-c7xc-m3w5 (zod) removida em 2026-11-15: resolvida na raiz
  // forçando zod@^4.6.6 via package.json#overrides (ver commit da mesma
  // data). zod não aparece mais em `npm audit` nesta árvore; não há mais
  // exceção temporária a manter para essa advisory.
]);

const result = spawnSync("npm", ["audit", "--json"], {
  encoding: "utf8",
  timeout: 120000,
  maxBuffer: 16 * 1024 * 1024,
  shell: process.platform === "win32"
});

let audit;
try {
  audit = parseAuditProcess(result);
} catch {
  console.error("DEPENDENCY_AUDIT_FAIL npm audit unavailable or invalid report");
  process.exit(1);
}

const vulnerabilities = audit.vulnerabilities;

function rootAdvisories(name, seen = new Set()) {
  if (seen.has(name)) return [];
  seen.add(name);
  const finding = vulnerabilities[name];
  if (!finding || !Array.isArray(finding.via)) return [];

  const roots = [];
  for (const via of finding.via) {
    if (typeof via === "string") {
      roots.push(...rootAdvisories(via, seen));
      continue;
    }
    if (via && typeof via === "object") {
      roots.push({
        sourcePackage: name,
        severity: String(via.severity ?? finding.severity ?? "").toLowerCase(),
        url: String(via.url ?? ""),
        title: String(via.title ?? "")
      });
    }
  }
  return roots;
}

const blockers = [];
const approvedRoots = new Map();

for (const [name, finding] of Object.entries(vulnerabilities)) {
  const severity = String(finding.severity ?? "").toLowerCase();
  if (severity !== "high" && severity !== "critical") continue;

  const roots = rootAdvisories(name);
  if (!roots.length) {
    blockers.push({ name, severity, reason: "high/critical dependency has no resolvable advisory root" });
    continue;
  }

  for (const root of roots) {
    if (root.severity !== "high" && root.severity !== "critical") continue;
    if (root.severity === "critical") {
      blockers.push({ name, severity, root, reason: "critical findings are never excepted" });
      continue;
    }

    const approved = [...APPROVED.entries()].find(([, rule]) => rule.url === root.url);
    if (!approved) {
      blockers.push({ name, severity, root, reason: "root advisory is not approved" });
      continue;
    }

    const [ghsa, rule] = approved;
    if (Date.now() >= Date.parse(rule.expires)) {
      blockers.push({ name, severity, root, reason: "temporary exception expired" });
      continue;
    }

    approvedRoots.set(ghsa, {
      packageName: rule.packageName,
      expires: rule.expires,
      url: rule.url
    });
  }
}

if (blockers.length) {
  console.error("DEPENDENCY_AUDIT_FAIL");
  console.error(JSON.stringify(blockers, null, 2));
  process.exit(1);
}

for (const [ghsa, rule] of approvedRoots) {
  console.warn(
    `DEPENDENCY_AUDIT_TEMP_EXCEPTION package=${rule.packageName} advisory=${ghsa} expires=${rule.expires}`
  );
}

console.log(
  `DEPENDENCY_AUDIT_PASS high_or_critical_unapproved=0 temporary_tooling_exception_roots=${approvedRoots.size}`
);
