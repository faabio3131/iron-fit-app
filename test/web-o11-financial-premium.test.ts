import fs from 'node:fs';
const web = fs.readFileSync('src/web/CommercialWebApp.tsx', 'utf8');
const workspace = fs.readFileSync('src/web/FinancialWorkspace.tsx', 'utf8');
const charges = fs.readFileSync('src/components/AcademyChargesPanel.tsx', 'utf8');
test('O11 real academy finance workspace mounts only behind the existing protected module', () => {
  expect(web).toContain('<FinancialWorkspace key=');
  for(const route of ['/financial/accounts','/financial/charges','/financial/subscriptions','/financial/transactions']) expect(web).toContain(route);
  expect(web).toMatch(/const restrictedAdminModules: ModuleKey\[\] = \[[^\]]*\x27financial\x27/);
  expect(web).toContain('if (isRestrictedAdminModule(active) && !adminStepUpActive) return adminGateView()');
  expect(web).toContain("if (active === 'financial') return financialView()");
  expect(web).toContain("if (active === 'saasBilling') return <SaasBillingPanel");
  for(const marker of ['<AcademyFinanceOverview','<ReceptionDeskAdmin','<AcademyChargesPanel','Planos dos alunos','Histórico financeiro','Contas financeiras','positiveBrlToMinor']) expect(workspace).toContain(marker);
  expect(charges).toContain('/payment-session');
  expect(charges).toContain('/reconcile-payment');
  expect(workspace).not.toContain('gymId');
  expect(web).not.toMatch(/JSON\.stringify\([^\n]*gymId/);
});
