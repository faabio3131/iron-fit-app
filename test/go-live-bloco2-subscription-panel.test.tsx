import React from 'react';
import { render, waitFor, within } from '@testing-library/react-native';
import { SaasBillingPanel, sortOffers, trialSummaryFrom } from '../src/components/SaasBillingPanel';

const mockApi = jest.fn();
jest.mock('../src/services/api', () => ({ api: (...args: unknown[]) => mockApi(...args) }));

const authority = {
  billingAuthority: 'FM_COMMAND', productCode: 'IRON_FIT_CORE',
  localMutationsEnabled: false, providerWebhooksAccepted: false, mode: 'COMMAND_CENTRALIZED',
};
const noContract = { source: 'FM_COMMAND_CANONICAL', authority: 'FM_COMMAND',
  checkedAt: '2026-12-24T10:00:00.000Z', settlementConfirmedByThisView: false,
  subscription: null, invoices: [] };
const offer = (tier: string, interval: 'monthly' | 'yearly', amountMinor: number) => ({
  planCode: 'IRON_' + tier.toUpperCase() + (interval === 'yearly' ? '_ANNUAL' : ''),
  name: 'Iron Fit ' + tier, interval, amountMinor, currency: 'BRL',
});
// Ordem propositalmente embaralhada, como pode vir do serviço de cobrança.
const shuffled = [
  offer('Enterprise', 'yearly', 896400), offer('Scale', 'monthly', 49700), offer('Start', 'yearly', 142800),
  offer('Growth', 'monthly', 29700), offer('Enterprise', 'monthly', 89700), offer('Start', 'monthly', 14700),
  offer('Scale', 'yearly', 500400), offer('Growth', 'yearly', 296400),
];
const trialing = { status: 'TRIALING', subscriptionId: 'sub-1', planCode: 'IRON_V1_TRIAL',
  trialEndsAt: '2027-01-23T03:00:00.000Z', trialDaysRemaining: 30 };
const current = { id: 'sub-1', status: 'ACTIVE', trial: {
  endsAt: '2027-01-23T03:00:00.000Z', daysRemaining: 30,
  limits: [
    { featureKey: 'commercial.trial_students_max', value: 15 },
    { featureKey: 'ai.workout_monthly_max', value: 10 },
    { featureKey: 'ai.advisory_monthly_max', value: 20 },
    { featureKey: 'content.private_items_max', value: 0 },
  ],
} };

function install(trialStatus: unknown, tenantCurrent: unknown) {
  mockApi.mockReset();
  mockApi.mockImplementation(async (path: string) => {
    if (path === '/saas-billing/authority') return authority;
    if (path === '/saas-billing/current') return { authority, projection: 'LEGACY_READ_ONLY', invoices: [] };
    if (path === '/commercial/billing/current') return noContract;
    if (path === '/commercial/billing/offers') return { plans: shuffled };
    if (path === '/commercial/trial/status') return trialStatus;
    if (path === '/product-entitlements/tenant/current') return tenantCurrent;
    throw new Error('unexpected API path: ' + path);
  });
}

test('mostra término, dias restantes e limites efetivos do teste vindos do backend', async () => {
  install(trialing, current);
  const view = render(<SaasBillingPanel canPurchase />);
  await waitFor(() => expect(view.getByTestId('iron-trial-summary')).toBeTruthy());
  expect(view.getByTestId('iron-trial-status').props.children).toBe('Em andamento');
  expect(view.getByTestId('iron-trial-ends-at').props.children).toBe('23/01/2027');
  expect(view.getByTestId('iron-trial-days-remaining').props.children).toBe('30 dias');
  expect(view.getByTestId('iron-trial-limit-commercial.trial_students_max').props.children).toBe('Até 15');
  expect(view.getByTestId('iron-trial-limit-ai.workout_monthly_max').props.children).toBe('Até 10');
  expect(view.getByTestId('iron-trial-limit-ai.advisory_monthly_max').props.children).toBe('Até 20');
  expect(view.queryByTestId('iron-trial-limit-content.private_items_max')).toBeNull();
});

test('planos aparecem em ordem crescente Start → Growth → Scale → Enterprise', async () => {
  install(trialing, current);
  const view = render(<SaasBillingPanel canPurchase />);
  await waitFor(() => expect(view.getByTestId('iron-cakto-buy-IRON_START')).toBeTruthy());
  const titles = view.getAllByText(/^Iron Fit (Start|Growth|Scale|Enterprise) · (Mensal|Anual)$/)
    .map((node) => [node.props.children].flat().join(''));
  expect(titles).toEqual([
    'Iron Fit Start · Mensal', 'Iron Fit Start · Anual',
    'Iron Fit Growth · Mensal', 'Iron Fit Growth · Anual',
    'Iron Fit Scale · Mensal', 'Iron Fit Scale · Anual',
    'Iron Fit Enterprise · Mensal', 'Iron Fit Enterprise · Anual',
  ]);
  expect(view.getByTestId('iron-plan-change-guidance').props.children.join(''))
    .toMatch(/pagamento é feito na Cakto/);
});

test('a tela de assinatura não mostra termos internos de engenharia', async () => {
  install(trialing, current);
  const view = render(<SaasBillingPanel canPurchase />);
  await waitFor(() => expect(view.getByTestId('iron-trial-summary')).toBeTruthy());
  const panel = within(view.getByTestId('saas-billing-panel'));
  for (const jargon of [/FM Command/, /readback/i, /webhook/i, /entitlement/i, /backend/i, /S2S/, /tenant/i, /canônic/i]) {
    expect(panel.queryAllByText(jargon)).toHaveLength(0);
  }
});

test('teste encerrado mostra zero dias e convida a escolher um plano', () => {
  const summary = trialSummaryFrom({ status: 'EXPIRED', trialEndsAt: '2026-12-01T03:00:00.000Z', trialDaysRemaining: 0 }, { id: 'sub-1', trial: null });
  expect(summary).toMatchObject({ status: 'EXPIRED', endsAt: '2026-12-01T03:00:00.000Z', daysRemaining: 0 });
  expect(summary!.limits.every((limit) => limit.value === null)).toBe(true);
});

test('assinatura paga ou leitura indisponível não mostra quadro de teste', async () => {
  expect(trialSummaryFrom({ status: 'ACTIVE', trialEndsAt: null, trialDaysRemaining: null }, { id: 'sub-1', trial: null })).toBeNull();
  install(null, null);
  const view = render(<SaasBillingPanel canPurchase />);
  await waitFor(() => expect(view.getByTestId('iron-cakto-buy-IRON_START')).toBeTruthy());
  expect(view.queryByTestId('iron-trial-summary')).toBeNull();
});

test('ordenação usa o nome do plano e não depende do código interno', () => {
  const rows = sortOffers([
    { planCode: 'IRON_C', name: 'Enterprise', interval: 'monthly' as const, amountMinor: 1 },
    { planCode: 'IRON_A', name: 'Growth', interval: 'monthly' as const, amountMinor: 3 },
    { planCode: 'IRON_B', name: 'Start', interval: 'monthly' as const, amountMinor: 2 },
  ]);
  expect(rows.map((row) => row.name)).toEqual(['Start', 'Growth', 'Enterprise']);
});
