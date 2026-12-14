import fs from 'node:fs';

const storage = fs.readFileSync('src/storage/token-storage.ts', 'utf8');
const web = fs.readFileSync('src/web/CommercialWebApp.tsx', 'utf8');
const workflow = fs.readFileSync('.github/workflows/mobile-ci.yml', 'utf8');
const dependencyAudit = fs.readFileSync('scripts/dependency-audit.mjs', 'utf8');

test('Web auth survives reload only for the browser session and never uses localStorage', () => {
  expect(storage).toContain('sessionStorage');
  expect(storage).toContain('SESSION_STORAGE_KEY');
  expect(storage).not.toContain('localStorage');
  expect(storage).toMatch(/Platform\.OS !== 'web'/);
});

test('commercial shell does not hide authority failures and blocks invalid commercial state', () => {
  expect(web).toContain("api('/product-entitlements/tenant/features')");
  expect(web).toContain("api('/product-entitlements/tenant/current')");
  expect(web).toContain("api('/commercial/trial/status')");
  expect(web).not.toMatch(/product-entitlements\/tenant\/features'\)\.catch/);
  expect(web).not.toMatch(/commercial\/trial\/status'\)\.catch/);
  expect(web).toContain("!subscription || trial?.status === 'EXPIRED'");
  expect(web).toContain('subscription-blocked');
  expect(web).toContain('Acesso comercial limitado');
  expect(web).toContain('Seu acesso operacional está limitado');
});

test('CI keeps dependency high-severity audit and production exports', () => {
  expect(workflow).toContain('node scripts/dependency-audit.mjs');
  expect(workflow).toContain('node --test test/dependency-audit-report.mjs');
  expect(dependencyAudit).toContain('findBlockingAuditFindings(parseAuditProcess(result))');
  expect(dependencyAudit).not.toContain('GHSA-vfj7-8cjw-p6xm');
  expect(dependencyAudit).not.toContain('GHSA-86w9-cpqp-85rv');
  expect(workflow).toMatch(/expo export --platform android/);
  expect(workflow).toMatch(/expo export --platform web/);
});


test('restricted administration is owner-only and requires session step-up', () => {
  expect(web).toContain("restrictedAdminModules: ModuleKey[] = ['financial', 'fiscal', 'saasBilling', 'entitlements', 'integrations']");
  expect(web).toContain("{ key: 'financial', label: 'Financeiro', icon: 'lock-closed-outline', roles: ['SUPER_ADMIN', 'OWNER'] }");
  expect(web).toContain("{ key: 'saasBilling', label: 'Assinatura IRON', icon: 'card-outline', roles: ['SUPER_ADMIN', 'OWNER'] }");
  expect(web).toContain("api('/auth/step-up/status')");
  expect(web).toContain("api('/auth/step-up'");
  expect(web).toContain('Acesso administrativo protegido');
  expect(web).toContain('admin-step-up-submit');
  expect(web).toContain("can('SUPER_ADMIN', 'OWNER') && adminStepUpActive");
});

test('protected admin password field stays compact and responsive without changing security controls', () => {
  expect(web).toContain("adminGateForm: { width: '100%', maxWidth: 400,");
  expect(web).toContain("adminPasswordField: { width: '100%', minWidth: 0 }");
  expect(web).toContain('admin-password-visibility-toggle');
  expect(web).toContain('secureTextEntry={!adminPasswordVisible}');
  expect(web).toContain('Por segurança, o acesso administrativo expira automaticamente após 15 minutos.');
});
