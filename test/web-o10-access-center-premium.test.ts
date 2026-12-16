import fs from 'node:fs';
const web = fs.readFileSync('src/web/CommercialWebApp.tsx', 'utf8');
const workspace = fs.readFileSync('src/web/AccessCenterWorkspace.tsx', 'utf8');
const panel = fs.readFileSync('src/components/AccessCenterPanel.tsx', 'utf8');
test('O10 real route uses canonical domain panel including terminal and governed device enrollment', () => {
  expect(web).toContain('<AccessCenterWorkspace key=');
  expect(workspace).toContain('<AccessCenterPanel {...props}');
  for (const route of ['/access/events','/access/credentials','/access/devices','/access/hardware/attempts']) expect(web).toContain(route);
  expect(web).toContain("canManageDevices={can('SUPER_ADMIN', 'OWNER', 'MANAGER')}");
  expect(web).toContain("canEnrollDevices={can('SUPER_ADMIN', 'OWNER')}");
  expect(panel).toContain('<ReceptionAccessTerminal');
  expect(panel).toContain("'/access/credentials/' + encodeURIComponent(id) + '/revoke'");
  expect(panel).toContain("method: 'PATCH'");
  expect(panel).not.toContain('tokenHash');
  expect(panel).not.toContain('biometricHash');
});
