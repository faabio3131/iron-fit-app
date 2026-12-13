import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { CommercialWebApp } from '../src/web/CommercialWebApp';

const mockApi = jest.fn();
const mockLogout = jest.fn();
let mockRole = 'OWNER';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({
    profile: {
      id: 'owner-1',
      name: 'Owner IRON',
      email: 'owner@example.com',
      roles: [mockRole],
      permissions: ['gym.read'],
    },
    activeTenantId: 'gym-1',
    logout: mockLogout,
  }),
}));
jest.mock('../src/services/api', () => ({
  api: (...args: unknown[]) => mockApi(...args),
}));

function payloadFor(path: string) {
  if (path === '/product-entitlements/tenant/features') {
    return [
      { featureKey: 'equipment.catalog', kind: 'FEATURE', value: true, source: 'PLAN_ENTITLEMENT' },
      { featureKey: 'equipment.inventory', kind: 'FEATURE', value: true, source: 'PLAN_ENTITLEMENT' },
      { featureKey: 'ai.workout_generation', kind: 'FEATURE', value: true, source: 'PLAN_ENTITLEMENT' },
      { featureKey: 'content.tenant_private', kind: 'FEATURE', value: false, source: 'PLAN_ENTITLEMENT' },
    ];
  }
  if (path === '/product-entitlements/tenant/current') return { id: 'sub-1', status: 'ACTIVE' };
  if (path === '/commercial/trial/status') return { status: 'TRIALING' };
  if (path === '/commercial/onboarding') return { status: 'IN_PROGRESS', completedSteps: [], nextStep: 'ACADEMY_PROFILE' };
  if (path === '/dashboard/summary') return { students: { total: 2 } };
  if (path.startsWith('/dashboard/')) return [];
  if (path === '/gyms/gym-1') return { id: 'gym-1', name: 'Academia Teste', timezone: 'America/Sao_Paulo' };
  return [];
}

describe('commercial web shell', () => {
  beforeEach(() => {
    mockApi.mockReset();
    mockLogout.mockReset();
    mockApi.mockImplementation(async (path: string) => payloadFor(path));
  });

  test('renders owner shell and entitlement-gated modules from canonical responses', async () => {
    const view = render(<CommercialWebApp />);
    await waitFor(() => expect(view.getByTestId('commercial-web-app')).toBeTruthy());
    await waitFor(() => expect(view.getByTestId('onboarding-workspace')).toBeTruthy());
    await waitFor(() => expect(view.getByTestId('onboarding-academy-name').props.value).toBe('Academia Teste'));
    expect(view.getByTestId('nav-equipment')).toBeTruthy();
    expect(view.queryByTestId('nav-creator')).toBeNull();
    expect(mockApi).toHaveBeenCalledWith('/product-entitlements/tenant/features');
    expect(mockApi).toHaveBeenCalledWith('/commercial/trial/status');
  });
});

test('official trial OWNER lands in canonical onboarding with gym profile prefilled', async () => {
  mockApi.mockReset();
  mockApi.mockImplementation(async (path: string) => payloadFor(path));
  const view = render(<CommercialWebApp />);
  await waitFor(() => expect(view.getByTestId('onboarding-workspace')).toBeTruthy());
  expect(view.getByTestId('onboarding-academy-name').props.value).toBe('Academia Teste');
  expect(view.getByTestId('onboarding-academy-timezone').props.value).toBe('America/Sao_Paulo');
  expect(mockApi).toHaveBeenCalledWith('/commercial/trial/status');
  expect(mockApi).toHaveBeenCalledWith('/commercial/onboarding');
  expect(mockApi).toHaveBeenCalledWith('/gyms/gym-1');
  expect(view.getByTestId('nav-onboarding')).toBeTruthy();
  expect(view.getByTestId('nav-overview')).toBeTruthy();
  expect(view.queryByTestId('subscription-blocked')).toBeNull();
});

test('paid OWNER with completed onboarding stays in the standard cockpit', async () => {
  mockApi.mockReset();
  mockApi.mockImplementation(async (path: string) => {
    if (path === '/commercial/trial/status') return { status: 'ACTIVE' };
    if (path === '/commercial/onboarding') {
      return { status: 'COMPLETED', completedSteps: ['ACADEMY_PROFILE', 'EQUIPMENT_INVENTORY', 'TEAM_REVIEW', 'FINISH'], nextStep: null };
    }
    return payloadFor(path);
  });
  const view = render(<CommercialWebApp />);
  await waitFor(() => expect(view.getByText('Academia Teste')).toBeTruthy());
  expect(view.queryByTestId('onboarding-workspace')).toBeNull();
  expect(mockApi).toHaveBeenCalledWith('/dashboard/summary');
});

test('C03 suspended tenant exposes only recovery navigation and requires owner step-up before SaaS billing', async () => {
  mockApi.mockReset();
  mockApi.mockImplementation(async (path: string) => {
    if (path === '/product-entitlements/tenant/features') return [];
    if (path === '/product-entitlements/tenant/current') return { status: 'SUSPENDED' };
    if (path === '/commercial/trial/status') return { status: 'TRIALING' };
    if (path === '/commercial/onboarding') return { nextStep: 'FINISH' };
    if (path === '/auth/step-up/status') return { active: false, expiresAt: null };
    throw new Error('Unexpected suspended-state call: ' + path);
  });
  const view = render(<CommercialWebApp />);
  await waitFor(() => expect(view.getByTestId('subscription-blocked')).toBeTruthy());
  expect(view.queryByTestId('nav-students')).toBeNull();
  expect(view.getByTestId('nav-saasBilling')).toBeTruthy();
  expect(view.queryByTestId('saas-billing-panel')).toBeNull();
  fireEvent.press(view.getByTestId('nav-saasBilling'));
  await waitFor(() => expect(view.getByTestId('admin-step-up-submit')).toBeTruthy());
  expect(view.queryByTestId('saas-billing-panel')).toBeNull();
  expect(mockApi.mock.calls.some(([path]) => path.startsWith('/saas-billing'))).toBe(false);
});


test('TRAINER starts on a permitted module without fetching the restricted cockpit', async () => {
  mockRole = 'TRAINER';
  mockApi.mockReset();
  mockApi.mockImplementation(async (path: string) => payloadFor(path));
  try {
    const view = render(<CommercialWebApp />);
    await waitFor(() => expect(mockApi).toHaveBeenCalledWith('/students'));
    expect(view.queryByTestId('nav-overview')).toBeNull();
    expect(view.getByTestId('nav-students').props.accessibilityState.selected).toBe(true);
    expect(mockApi.mock.calls.some(([path]) => path.startsWith('/dashboard/'))).toBe(false);
    view.unmount();
  } finally { mockRole = 'OWNER'; }
});

test('entitlement refresh closes a now-unavailable module before loading again', async () => {
  let granted = true;
  mockApi.mockReset();
  mockApi.mockImplementation(async (path: string) => {
    if (path === '/product-entitlements/tenant/features' && !granted) return [];
    return payloadFor(path);
  });
  const view = render(<CommercialWebApp />);
  await waitFor(() => expect(view.getByTestId('nav-equipment')).toBeTruthy());
  fireEvent.press(view.getByTestId('nav-equipment'));
  await waitFor(() => expect(mockApi).toHaveBeenCalledWith('/equipments'));
  granted = false;
  mockApi.mockClear();
  fireEvent.press(view.getByText('Atualizar'));
  await waitFor(() => expect(view.queryByTestId('nav-equipment')).toBeNull());
  await waitFor(() => expect(view.getByTestId('nav-overview').props.accessibilityState.selected).toBe(true));
  expect(mockApi.mock.calls.some(([path]) => path.startsWith('/equipments'))).toBe(false);
});


test('D-02 reception cannot navigate to health assessments', async () => {
  mockRole = 'RECEPTION';
  mockApi.mockReset();
  mockApi.mockImplementation(async (path: string) => payloadFor(path));
  try {
    const view = render(<CommercialWebApp />);
    await waitFor(() => expect(view.getByTestId('nav-students')).toBeTruthy());
    expect(view.queryByTestId('nav-assessments')).toBeNull();
    expect(mockApi.mock.calls.some(([path]) => String(path).includes('/assessments'))).toBe(false);
    view.unmount();
  } finally { mockRole = 'OWNER'; }
});


test('APP-03 retries failed initial read without enabling unverified modules', async () => {
  let failed = true;
  mockApi.mockReset();
  mockApi.mockImplementation(async (path: string) => {
    if (path === '/product-entitlements/tenant/features' && failed) throw new Error('Conexão indisponível');
    return payloadFor(path);
  });
  const view = render(<CommercialWebApp />);
  await waitFor(() => expect(view.getByTestId('shell-retry')).toBeTruthy());
  expect(view.queryByTestId('nav-students')).toBeNull();
  failed = false;
  fireEvent.press(view.getByTestId('shell-retry'));
  await waitFor(() => expect(view.getByTestId('nav-students')).toBeTruthy());
  expect(view.queryByTestId('shell-load-error')).toBeNull();
  expect(mockApi.mock.calls.filter(([path]) => path === '/product-entitlements/tenant/features')).toHaveLength(2);
});

test('APP-03 successful student creation followed by failed readback only retries reads', async () => {
  let writes = 0;
  let failReadback = false;
  mockApi.mockReset();
  mockApi.mockImplementation(async (path: string, _token?: string, options?: {method?: string}) => {
    if (path === '/students' && options?.method === 'POST') {
      writes++;
      failReadback = true;
      return { id: 'created-student', name: 'Aluno Teste' };
    }
    if (path === '/product-entitlements/tenant/features' && failReadback) throw new Error('Falha de leitura');
    return payloadFor(path);
  });
  const view = render(<CommercialWebApp />);
  await waitFor(() => expect(view.getByTestId('nav-students')).toBeTruthy());
  fireEvent.press(view.getByTestId('nav-students'));
  await waitFor(() => expect(view.getByTestId('student-create')).toBeTruthy());
  fireEvent.changeText(view.getByLabelText('Nome'), 'Aluno Teste');
  fireEvent.changeText(view.getByLabelText('E-mail'), 'aluno@example.test');
  fireEvent.press(view.getByTestId('student-create'));
  await waitFor(() => expect(view.getByTestId('shell-refresh-notice')).toBeTruthy());
  expect(writes).toBe(1);
  failReadback = false;
  fireEvent.press(view.getByTestId('shell-retry'));
  await waitFor(() => expect(view.getByTestId('student-create')).toBeTruthy());
  expect(writes).toBe(1);
  expect(view.getByLabelText('Nome').props.value).toBe('');
});

test('ARQ-01 communication route mounts real workspace for RECEPTION without administrative reads', async () => {
  mockRole = 'RECEPTION';
  mockApi.mockReset();
  mockApi.mockImplementation(async (path: string) => payloadFor(path));
  const view = render(<CommercialWebApp />);
  try {
    await waitFor(() => expect(view.getByTestId('nav-communication')).toBeTruthy());
    fireEvent.press(view.getByTestId('nav-communication'));
    await waitFor(() => expect(view.getByTestId('communication-center')).toBeTruthy());
    expect(view.queryByTestId('communication-automations')).toBeNull();
    expect(mockApi.mock.calls.map(([path]) => path)).not.toContain('/integrations/connections');
    expect(mockApi.mock.calls.map(([path]) => path)).not.toContain('/communication/automations');
  } finally { view.unmount(); mockRole = 'OWNER'; }
});

test('ARQ-01 real route mounts schedule and access workspaces for RECEPTION without device administration',async()=>{
  mockRole='RECEPTION';mockApi.mockReset();mockApi.mockImplementation(async(path:string)=>payloadFor(path));
  const view=render(<CommercialWebApp />);
  try{
    await waitFor(()=>expect(view.getByTestId('nav-schedule')).toBeTruthy());
    fireEvent.press(view.getByTestId('nav-schedule'));
    await waitFor(()=>expect(view.getByTestId('schedule-workspace')).toBeTruthy());
    expect(view.getByTestId('schedule-management-panel')).toBeTruthy();
    expect(view.queryByTestId('schedule-create-slot')).toBeNull();
    fireEvent.press(view.getByTestId('nav-access'));
    await waitFor(()=>expect(view.getByTestId('access-center-workspace')).toBeTruthy());
    expect(view.queryByText('Dispositivos de acesso')).toBeNull();
    expect(mockApi.mock.calls.some(([path])=>path==='/access/devices')).toBe(false);
    expect(view.queryByTestId('nav-financial')).toBeNull();
  }finally{view.unmount();mockRole='OWNER';}
});
test('ARQ-01 finance workspace mounts after step-up and reads canonical history/plans',async()=>{
  mockRole='OWNER';mockApi.mockReset();mockApi.mockImplementation(async(path:string)=>{
    if(path==='/auth/step-up/status')return {active:true,expiresAt:new Date(Date.now()+900000).toISOString()};
    return payloadFor(path);
  });
  const view=render(<CommercialWebApp />);
  try{
    await waitFor(()=>expect(view.getByTestId('nav-financial')).toBeTruthy());
    fireEvent.press(view.getByTestId('nav-financial'));
    await waitFor(()=>expect(view.getByTestId('financial-workspace')).toBeTruthy());
    expect(mockApi).toHaveBeenCalledWith('/financial/subscriptions');
    expect(mockApi).toHaveBeenCalledWith('/financial/transactions');
    expect(view.queryByTestId('saas-billing-panel')).toBeNull();
  }finally{view.unmount();}
});
