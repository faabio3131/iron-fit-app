import fs from 'node:fs';

const web = fs.readFileSync('src/web/CommercialWebApp.tsx', 'utf8');
const composer = fs.readFileSync('src/components/WorkoutComposer.tsx', 'utf8');
const accessCenter = fs.readFileSync('src/components/AccessCenterPanel.tsx', 'utf8');
const scheduleManagement = fs.readFileSync('src/components/ScheduleManagementPanel.tsx', 'utf8');
const scheduleCalendar = fs.readFileSync('src/components/ScheduleCalendarPanel.tsx', 'utf8');

test('commercial Web exposes canonical mutation paths for remaining operational parity', () => {
  expect(web + composer).toContain("'/workouts'");
  expect(scheduleManagement).toContain("api('/schedules'");
  expect(scheduleCalendar).toContain('/check-in');
  expect(composer).toContain('manual-workout-create');
  expect(composer).toContain("api('/workouts'");
  expect(scheduleManagement).toContain('schedule-book');
  expect(web).toContain('<ScheduleManagementPanel');
  expect(accessCenter).toContain("api('/access/credentials'");
  expect(accessCenter).toContain('access-credential-create');
  expect(web).toContain('<AccessCenterPanel');
  expect(web).not.toMatch(/JSON\.stringify\([^\n]*gymId/);
});

test('mutation refreshes authority before the guarded active-module effect', () => {
  expect(web).toContain('await loadShell();');
  expect(web).not.toMatch(/await loadShell\(\); await loadModule\(active\)/);
  expect(web).toContain('if (!shellReady || blocked) return undefined;');
  expect(web).toContain('void loadModule(active);');
  expect(web).toContain('!visible.some((item) => item.key === key)');
});
