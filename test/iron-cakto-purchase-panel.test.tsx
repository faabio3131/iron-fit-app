import React from 'react';
import { Linking } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { SaasBillingPanel, validCaktoCheckout, commercialOffersErrorMessage } from '../src/components/SaasBillingPanel';

const mockApi = jest.fn();
jest.mock('../src/services/api', () => ({ api: (...args: unknown[]) => mockApi(...args) }));
const authority = {
  billingAuthority: 'FM_COMMAND', productCode: 'IRON_FIT_CORE',
  localMutationsEnabled: false, providerWebhooksAccepted: false, mode: 'COMMAND_CENTRALIZED',
};
const url = 'https://pay.cakto.com.br/offer-official?sck=fa9c7a11-5725-4495-bc16-f09a86c52d3e';
const offer = { planCode: 'IRON_PRO', name: 'IRON Pro', interval: 'monthly', amountMinor: 26900, currency: 'BRL' };
const startOffer = { planCode: 'IRON_START', name: 'IRON Start', interval: 'monthly', amountMinor: 14700, currency: 'BRL' };
const noContract = { source: 'FM_COMMAND_CANONICAL', authority: 'FM_COMMAND',
  checkedAt: '2026-12-09T10:00:00.000Z', settlementConfirmedByThisView: false,
  subscription: null, invoices: [] };
beforeEach(() => {
  mockApi.mockReset();
  mockApi.mockImplementation(async (path: string) => {
    if (path === '/saas-billing/authority') return authority;
    if (path === '/saas-billing/current') return { authority, projection: 'LEGACY_READ_ONLY', invoices: [] };
    if (path === '/commercial/billing/current') return noContract;
    if (path === '/commercial/billing/offers') return { plans: [offer] };
    if (path === '/commercial/billing/checkout') return {
      checkoutUrl: url, provider: 'CAKTO', productCode: 'IRON_FIT_CORE', pendingConfirmation: true,
    };
    throw new Error('unexpected API path: ' + path);
  });
});

test('does not expose checkout outside OWNER purchasing mode', async () => {
  const view = render(<SaasBillingPanel />);
  await waitFor(() => expect(view.getByTestId('saas-billing-command-authority')).toBeTruthy());
  expect(view.queryByTestId('iron-cakto-buy-IRON_PRO')).toBeNull();
  expect(mockApi).not.toHaveBeenCalledWith('/commercial/billing/offers');
});

test('OWNER sees canonical offer and starts invoice-scoped Cakto checkout, no payment trust on redirect', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  try {
    const view = render(<SaasBillingPanel canPurchase />);
    await waitFor(() => expect(view.getByTestId('iron-cakto-buy-IRON_PRO')).toBeTruthy());
    expect(view.getByText(/R\$\s*269,00/)).toBeTruthy();
    fireEvent.press(view.getByTestId('iron-cakto-buy-IRON_PRO'));
    await waitFor(() => expect(open).toHaveBeenCalledWith(url));
    const checkout = mockApi.mock.calls.find(([path]) => path === '/commercial/billing/checkout');
    expect(checkout).toBeTruthy();
    expect(checkout[2].method).toBe('POST');
    const body = JSON.parse(checkout[2].body);
    expect(body.planCode).toBe('IRON_PRO');
    expect(body.requestId).toMatch(/^[0-9a-f]{8}-[0-9a-f-]{27}$/i);
    expect(body.amountMinor).toBeUndefined();
    expect(body.gymId).toBeUndefined();
    expect(view.getByTestId('iron-cakto-await-webhook')).toBeTruthy();
    expect(view.queryByText(/pagamento confirmado/i)).toBeNull();
  } finally { open.mockRestore(); }
});

test('invalid Cakto URL or conflicting response fails closed', async () => {
  for (const input of [
    'https://pay.cakto.com.br.evil.example/purchase?sck=fa9c7a11-5725-4495-bc16-f09a86c52d3e',
    'https://pay.cakto.com.br/offer?sck=forged',
    'http://pay.cakto.com.br/offer?sck=fa9c7a11-5725-4495-bc16-f09a86c52d3e',
    'javascript:alert(1)',
  ]) expect(validCaktoCheckout(input)).toBe(false);
  mockApi.mockImplementation(async (path: string) => {
    if (path === '/saas-billing/authority') return authority;
    if (path === '/saas-billing/current') return { authority };
    if (path === '/commercial/billing/current') return noContract;
    if (path === '/commercial/billing/offers') return { plans: [offer] };
    if (path === '/commercial/billing/checkout') return {
      checkoutUrl: 'https://evil.example/checkout', provider: 'CAKTO',
      productCode: 'IRON_FIT_CORE', pendingConfirmation: true,
    };
  });
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  try {
    const view = render(<SaasBillingPanel canPurchase />);
    await waitFor(() => expect(view.getByTestId('iron-cakto-buy-IRON_PRO')).toBeTruthy());
    fireEvent.press(view.getByTestId('iron-cakto-buy-IRON_PRO'));
    await waitFor(() => expect(view.getByText(/não confirmou um checkout válido/i)).toBeTruthy());
    expect(open).not.toHaveBeenCalled();
  } finally { open.mockRestore(); }
});

test('configured commercial authority absent means no fake purchasable offers', async () => {
  mockApi.mockImplementation(async (path: string) => {
    if (path === '/saas-billing/authority') return authority;
    if (path === '/saas-billing/current') return { authority };
    if (path === '/commercial/billing/offers') throw new Error('service unavailable');
  });
  const view = render(<SaasBillingPanel canPurchase />);
  await waitFor(() => expect(view.getByTestId('iron-cakto-offers-unavailable')).toBeTruthy());
  expect(view.queryByTestId('iron-cakto-buy-IRON_PRO')).toBeNull();
});

test('commercial offer failures are classified without inventing a missing plan configuration', () => {
  expect(commercialOffersErrorMessage(Object.assign(new Error('expired'), { status: 401 })))
    .toMatch(/sessão não está válida/i);
  expect(commercialOffersErrorMessage(Object.assign(new Error('step-up'), { status: 403 })))
    .toMatch(/reautenticação/i);
  expect(commercialOffersErrorMessage(Object.assign(new Error('down'), { status: 503 })))
    .toMatch(/temporariamente indisponível/i);
  expect(commercialOffersErrorMessage(new Error('INVALID_COMMERCIAL_CATALOG')))
    .toMatch(/catálogo inválido/i);
  expect(commercialOffersErrorMessage(new Error('network')))
    .toMatch(/não foi possível consultar/i);
});

test('legacy read-model absence does not imply no FM Command subscription', async () => {
  mockApi.mockImplementation(async (path: string) => {
    if (path === '/saas-billing/authority') return authority;
    if (path === '/saas-billing/current') return { authority, projection: 'LEGACY_READ_ONLY', invoices: [] };
    if (path === '/commercial/billing/current') throw new Error('Command indisponível');
    if (path === '/commercial/billing/offers') return { plans: [offer] };
    throw new Error('Unexpected path ' + path);
  });
  const view = render(<SaasBillingPanel canPurchase />);
  await waitFor(() => expect(view.getByTestId('saas-billing-legacy-absence')).toBeTruthy());
  expect(view.getByText(/não significa que sua academia não tenha assinatura no FM Command/i)).toBeTruthy();
  expect(view.queryByText('Não registrado')).toBeNull();
  expect(view.getByTestId('iron-cakto-readback-required')).toBeTruthy();
  const button = view.getByTestId('iron-cakto-buy-IRON_PRO');
  expect(button.props.accessibilityState.disabled).toBe(true);
  fireEvent.press(button);
  expect(mockApi.mock.calls.some(([path]) => path === '/commercial/billing/checkout')).toBe(false);
});

test('OWNER with expired step-up sees authorization reason instead of fake missing plans', async () => {
  mockApi.mockImplementation(async (path: string) => {
    if (path === '/saas-billing/authority') return authority;
    if (path === '/saas-billing/current') return { authority, projection: 'LEGACY_READ_ONLY' };
    if (path === '/commercial/billing/offers')
      throw Object.assign(new Error('forbidden'), { status: 403 });
    throw new Error('Unexpected path ' + path);
  });
  const view = render(<SaasBillingPanel canPurchase />);
  await waitFor(() => expect(view.getByTestId('iron-cakto-offers-unavailable')).toBeTruthy());
  expect(view.getByText(/necessário acesso de proprietário e reautenticação/i)).toBeTruthy();
  expect(view.queryByTestId('iron-cakto-buy-IRON_PRO')).toBeNull();
});

test('OWNER sees canonical FM Command subscription and invoices instead of mistaking legacy for current', async () => {
  mockApi.mockImplementation(async (path: string) => {
    if (path === '/saas-billing/authority') return authority;
    if (path === '/saas-billing/current') return { authority, projection: 'LEGACY_READ_ONLY', invoices: [] };
    if (path === '/commercial/billing/current') return {
      source: 'FM_COMMAND_CANONICAL', authority: 'FM_COMMAND',
      checkedAt: '2026-11-17T15:00:00.000Z', settlementConfirmedByThisView: false,
      subscription: { planCode: 'IRON_PRO_MONTHLY', planName: 'IRON Pro',
        interval: 'monthly', status: 'pending', paidThrough: null },
      historyTruncated: true,
      invoices: [{ status: 'pending', amountMinor: 26900, currency: 'BRL', periodEnd: null,
        createdAt: '2026-11-17T14:00:00.000Z', recordedPaymentStatus: 'received', paymentRecordedAt: '2026-11-17T14:30:00.000Z' }],
    };
    if (path === '/commercial/billing/offers') return { plans: [offer] };
    throw new Error('Unexpected path ' + path);
  });
  const view = render(<SaasBillingPanel canPurchase />);
  await waitFor(() => expect(view.getByTestId('saas-billing-canonical-plan')).toBeTruthy());
  expect(view.getAllByText(/IRON Pro/).length).toBeGreaterThan(0);
  expect(view.getByTestId('saas-billing-canonical-status')).toBeTruthy();
  expect(view.getByText('Faturas no FM Command')).toBeTruthy();
  expect(view.getByText('Exibindo as 24 faturas mais recentes.')).toBeTruthy();
  expect(view.getByTestId('iron-invoice-payment-0')).toBeTruthy();
  expect(view.getByText(/Recebimento registrado/)).toBeTruthy();
  expect(view.queryByText('Não registrado')).toBeNull();
  expect(view.queryByTestId('saas-billing-legacy-absence')).toBeNull();
  expect(view.getByTestId('iron-cakto-buy-IRON_PRO')).toBeTruthy();
});

test('Command status mismatch fails closed with explicit warning and no fictional license', async () => {
  mockApi.mockImplementation(async (path: string) => {
    if (path === '/saas-billing/authority') return authority;
    if (path === '/saas-billing/current') return { authority, projection: 'LEGACY_READ_ONLY', invoices: [] };
    if (path === '/commercial/billing/current') return {
      source: 'FORGED_SOURCE', authority: 'FM_COMMAND', checkedAt:'2026-11-17T15:00:00.000Z',
      settlementConfirmedByThisView: true, subscription: null, invoices: [],
    };
    if (path === '/commercial/billing/offers') return { plans: [] };
    throw new Error('Unexpected path ' + path);
  });
  const view = render(<SaasBillingPanel canPurchase />);
  await waitFor(() => expect(view.getByTestId('saas-billing-command-unavailable')).toBeTruthy());
  expect(view.queryByTestId('saas-billing-canonical-status')).toBeNull();
  expect(view.queryByText(/licença ativa/i)).toBeNull();
});


test('P3 uncertain checkout HTTP retry preserves the original invoice idempotency key', async () => {
  let requests = 0;
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  mockApi.mockImplementation(async (path: string) => {
    if (path === '/saas-billing/authority') return authority;
    if (path === '/saas-billing/current') return { authority, projection: 'LEGACY_READ_ONLY' };
    if (path === '/commercial/billing/current') return noContract;
    if (path === '/commercial/billing/offers') return { plans: [offer] };
    if (path === '/commercial/billing/checkout') {
      requests++;
      if (requests === 1) throw Object.assign(new Error('Resposta indisponível'), { status: 503 });
      return { checkoutUrl: url, provider: 'CAKTO', productCode: 'IRON_FIT_CORE',
        pendingConfirmation: true };
    }
    throw new Error('unexpected API path: ' + path);
  });
  try {
    const view = render(<SaasBillingPanel canPurchase />);
    await waitFor(() => expect(view.getByTestId('iron-cakto-buy-IRON_PRO')).toBeTruthy());
    fireEvent.press(view.getByTestId('iron-cakto-buy-IRON_PRO'));
    await waitFor(() => expect(view.getByText(/Resposta indisponível/)).toBeTruthy());
    fireEvent.press(view.getByTestId('iron-cakto-buy-IRON_PRO'));
    await waitFor(() => expect(open).toHaveBeenCalledWith(url));
    const calls = mockApi.mock.calls.filter(([path]) => path === '/commercial/billing/checkout');
    expect(calls).toHaveLength(2);
    const [first, second] = calls.map(([, , options]) => JSON.parse(options.body));
    expect(first.requestId).toMatch(/^[0-9a-f]{8}-[0-9a-f-]{27}$/i);
    expect(second.requestId).toBe(first.requestId);
    expect(second.planCode).toBe(first.planCode);
    expect(second.amountMinor).toBeUndefined();
    expect(view.getByText('Retomar checkout na Cakto')).toBeTruthy();
  } finally { open.mockRestore(); }
});

test('P3 synchronous double press creates only one Command checkout request', async () => {
  let resolveCheckout!: (value: unknown) => void;
  const response = new Promise((resolve) => { resolveCheckout = resolve; });
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  mockApi.mockImplementation(async (path: string) => {
    if (path === '/saas-billing/authority') return authority;
    if (path === '/saas-billing/current') return { authority };
    if (path === '/commercial/billing/current') return noContract;
    if (path === '/commercial/billing/offers') return { plans: [offer] };
    if (path === '/commercial/billing/checkout') return response;
    throw new Error('unexpected API path: ' + path);
  });
  try {
    const view = render(<SaasBillingPanel canPurchase />);
    await waitFor(() => expect(view.getByTestId('iron-cakto-buy-IRON_PRO')).toBeTruthy());
    const button = view.getByTestId('iron-cakto-buy-IRON_PRO');
    fireEvent.press(button);
    fireEvent.press(button);
    expect(mockApi.mock.calls.filter(([path]) => path === '/commercial/billing/checkout')).toHaveLength(1);
    resolveCheckout({ checkoutUrl: url, provider: 'CAKTO', productCode: 'IRON_FIT_CORE', pendingConfirmation: true });
    await waitFor(() => expect(open).toHaveBeenCalledTimes(1));
  } finally { open.mockRestore(); }
});

test('P3 different offers have distinct invoice keys and retrying a completed checkout reuses its key', async () => {
  const other = { ...offer, planCode: 'IRON_SCALE', name: 'IRON Scale', interval: 'yearly' as const,
    amountMinor: 149900 };
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  mockApi.mockImplementation(async (path: string) => {
    if (path === '/saas-billing/authority') return authority;
    if (path === '/saas-billing/current') return { authority };
    if (path === '/commercial/billing/current') return noContract;
    if (path === '/commercial/billing/offers') return { plans: [offer, other] };
    if (path === '/commercial/billing/checkout') return {
      checkoutUrl: url, provider: 'CAKTO', productCode: 'IRON_FIT_CORE', pendingConfirmation: true,
    };
    throw new Error('unexpected API path: ' + path);
  });
  try {
    const view = render(<SaasBillingPanel canPurchase />);
    await waitFor(() => expect(view.getByTestId('iron-cakto-buy-IRON_PRO')).toBeTruthy());
    fireEvent.press(view.getByTestId('iron-cakto-buy-IRON_PRO'));
    await waitFor(() => expect(open).toHaveBeenCalledTimes(1));
    fireEvent.press(view.getByTestId('iron-cakto-buy-IRON_SCALE'));
    await waitFor(() => expect(open).toHaveBeenCalledTimes(2));
    fireEvent.press(view.getByTestId('iron-cakto-buy-IRON_PRO'));
    await waitFor(() => expect(open).toHaveBeenCalledTimes(3));
    const requests = mockApi.mock.calls.filter(([path]) => path === '/commercial/billing/checkout')
      .map(([, , options]) => JSON.parse(options.body));
    expect(requests).toHaveLength(3);
    expect(requests[0].requestId).toBe(requests[2].requestId);
    expect(requests[0].requestId).not.toBe(requests[1].requestId);
    expect(requests.map((x) => x.planCode)).toEqual(['IRON_PRO', 'IRON_SCALE', 'IRON_PRO']);
  } finally { open.mockRestore(); }
});

test('legacy projection outage does not hide authoritative subscription or validated checkout offers', async () => {
  mockApi.mockImplementation(async (path: string) => {
    if (path === '/saas-billing/authority') return authority;
    if (path === '/saas-billing/current') throw Object.assign(new Error('legacy unavailable'), { status: 503 });
    if (path === '/commercial/billing/current') return {
      source: 'FM_COMMAND_CANONICAL', authority: 'FM_COMMAND',
      checkedAt: '2026-11-18T15:00:00.000Z', settlementConfirmedByThisView: false,
      subscription: { planCode: 'IRON_PRO', planName: 'IRON Pro', interval: 'monthly', status: 'pending', paidThrough: null },
      invoices: [],
    };
    if (path === '/commercial/billing/offers') return { plans: [offer] };
    throw new Error('unexpected path ' + path);
  });
  const view = render(<SaasBillingPanel canPurchase />);
  await waitFor(() => expect(view.getByTestId('saas-billing-canonical-plan')).toBeTruthy());
  expect(view.getByTestId('iron-cakto-buy-IRON_PRO')).toBeTruthy();
  expect(view.queryByTestId('saas-billing-legacy-absence')).toBeNull();
});

test('when both readbacks fail, unavailable historical data is not reported as absent', async () => {
  mockApi.mockImplementation(async (path: string) => {
    if (path === '/saas-billing/authority') return authority;
    throw Object.assign(new Error('unavailable'), { status: 503 });
  });
  const view = render(<SaasBillingPanel canPurchase />);
  await waitFor(() => expect(view.getByTestId('saas-billing-legacy-unavailable')).toBeTruthy());
  expect(view.queryByTestId('saas-billing-legacy-absence')).toBeNull();
  expect(view.queryByTestId('iron-cakto-buy-IRON_PRO')).toBeNull();
});

test('conflicting authority still blocks commercial actions', async () => {
  mockApi.mockImplementation(async (path: string) => {
    if (path === '/saas-billing/authority') return authority;
    if (path === '/saas-billing/current') return { authority: { ...authority, localMutationsEnabled: true } };
    throw new Error('unexpected path ' + path);
  });
  const view = render(<SaasBillingPanel canPurchase />);
  await waitFor(() => expect(view.getByTestId('saas-billing-authority-error')).toBeTruthy());
  expect(view.queryByTestId('iron-cakto-buy-IRON_PRO')).toBeNull();
  expect(mockApi).not.toHaveBeenCalledWith('/commercial/billing/offers');
});


test('active subscription cannot be replaced by a second initial checkout', async () => {
  mockApi.mockImplementation(async (path: string) => {
    if (path === '/saas-billing/authority') return authority;
    if (path === '/saas-billing/current') return { authority };
    if (path === '/commercial/billing/current') return {
      source: 'FM_COMMAND_CANONICAL', authority: 'FM_COMMAND',
      checkedAt: '2026-11-18T15:00:00.000Z', settlementConfirmedByThisView: false,
      subscription: { planCode: 'IRON_PRO', planName: 'IRON Pro', interval: 'monthly', status: 'active', paidThrough: '2026-12-18T00:00:00.000Z' },
      invoices: [], historyTruncated: false,
    };
    if (path === '/commercial/billing/offers') return { plans: [offer] };
    throw new Error('unexpected path ' + path);
  });
  const view = render(<SaasBillingPanel canPurchase />);
  await waitFor(() => expect(view.getByTestId('iron-existing-contract')).toBeTruthy());
  const button = view.getByTestId('iron-cakto-buy-IRON_PRO');
  expect(button.props.accessibilityState.disabled).toBe(true);
  fireEvent.press(button);
  expect(mockApi.mock.calls.some(([path]) => path === '/commercial/billing/checkout')).toBe(false);
});


test('OWNER can open the official buyer subscription portal without mutating local billing', async () => {
  mockApi.mockImplementation(async (path: string) => {
    if (path === '/saas-billing/authority') return authority;
    if (path === '/saas-billing/current') return { authority };
    if (path === '/commercial/billing/current') return {
      source: 'FM_COMMAND_CANONICAL', authority: 'FM_COMMAND',
      checkedAt: '2026-11-18T15:00:00.000Z', settlementConfirmedByThisView: false,
      subscription: { planCode: 'IRON_PRO', planName: 'IRON Pro', interval: 'monthly', status: 'active', paidThrough: '2026-12-18T00:00:00.000Z',
        nextPaymentAt: '2026-12-20T00:00:00.000Z', scheduleObservedAt: '2026-11-18T15:00:00.000Z',
        caktoManagementAvailable: true },
      invoices: [], historyTruncated: false,
    };
    if (path === '/commercial/billing/offers') return { plans: [offer] };
    throw new Error('unexpected path ' + path);
  });
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  try {
    const view = render(<SaasBillingPanel canPurchase />);
    await waitFor(() => expect(view.getByTestId('iron-cakto-manage-subscription')).toBeTruthy());
    expect(view.getByTestId('iron-next-renewal').props.children).toBe('20/12/2026');
    fireEvent.press(view.getByTestId('iron-cakto-manage-subscription'));
    await waitFor(() => expect(open).toHaveBeenCalledWith('https://assinatura.cakto.com.br/'));
    expect(mockApi.mock.calls.some(([, , opts]) => opts?.method === 'POST')).toBe(false);
    expect(view.queryByText('Cancelada')).toBeNull();
    view.unmount();
    const readonly = render(<SaasBillingPanel />);
    await waitFor(() => expect(readonly.getByTestId('saas-billing-canonical-status')).toBeTruthy());
    expect(readonly.queryByTestId('iron-cakto-manage-subscription')).toBeNull();
  } finally { open.mockRestore(); }
});


test('OWNER resends the original receipt only for an eligible paid invoice; no recipient or settlement trust',async()=>{
  const reference='fa9c7a11-5725-4495-bc16-f09a86c52d3e';
  mockApi.mockImplementation(async(path:string)=>{
    if(path==='/saas-billing/authority')return authority;
    if(path==='/saas-billing/current')return{authority};
    if(path==='/commercial/billing/current')return{
      source:'FM_COMMAND_CANONICAL',authority:'FM_COMMAND',checkedAt:'2026-11-18T15:00:00.000Z',
      settlementConfirmedByThisView:false,subscription:null,
      invoices:[{status:'paid',amountMinor:26900,currency:'BRL',periodEnd:null,recordedPaymentStatus:'received',receiptReference:reference},
        {status:'refunded',amountMinor:26900,currency:'BRL',periodEnd:null,recordedPaymentStatus:'refunded'}],
    };
    if(path==='/commercial/billing/offers')return{plans:[offer]};
    if(path==='/commercial/billing/receipt/resend')return{provider:'CAKTO',status:'EMAIL_RESEND_ACCEPTED',deliveryConfirmed:false};
    throw new Error('unexpected');
  });
  const view=render(<SaasBillingPanel canPurchase/>);
  await waitFor(()=>expect(view.getByTestId('iron-receipt-resend-0')).toBeTruthy());
  expect(view.queryByTestId('iron-receipt-resend-1')).toBeNull();
  fireEvent.press(view.getByTestId('iron-receipt-resend-0'));
  await waitFor(()=>expect(view.getByText(/entrega ainda não foi confirmada/)).toBeTruthy());
  const calls=mockApi.mock.calls.filter(([path])=>path==='/commercial/billing/receipt/resend');
  expect(calls).toHaveLength(1);
  expect(Object.keys(JSON.parse(calls[0][2].body)).sort()).toEqual(['invoiceId','requestId']);
  expect(JSON.parse(calls[0][2].body).invoiceId).toBe(reference);
  view.unmount();
  const readonly=render(<SaasBillingPanel/>);
  await waitFor(()=>expect(readonly.getByText('Faturas no FM Command')).toBeTruthy());
  expect(readonly.queryByTestId('iron-receipt-resend-0')).toBeNull();
});

describe('upgrade at renewal', () => {
  const day = 86_400_000;
  const setup = (paidThroughOffsetDays: number) => {
    const paidThrough = new Date(Date.now() + paidThroughOffsetDays * day).toISOString();
    const posts: Array<Record<string, unknown>> = [];
    mockApi.mockImplementation(async (path: string, _session?: unknown, options?: {body:string}) => {
      if (path === '/saas-billing/authority') return authority;
      if (path === '/saas-billing/current') return {authority};
      if (path === '/commercial/billing/offers') return {plans:[startOffer, offer]};
      if (path === '/commercial/billing/current') return {source:'FM_COMMAND_CANONICAL',authority:'FM_COMMAND',
        checkedAt:new Date().toISOString(),settlementConfirmedByThisView:false,invoices:[],
        subscription:{planCode:'IRON_START',planName:'Start',interval:'monthly',status:'active',paidThrough}};
      if (path === '/commercial/billing/checkout') { posts.push(JSON.parse(options!.body)); return {
        checkoutUrl: url, provider: 'CAKTO', productCode: 'IRON_FIT_CORE', pendingConfirmation: true }; }
      if (path === '/commercial/billing/plan-change') throw Error('difference flow must not be called');
      throw Error('unexpected path ' + path);
    });
    return posts;
  };

  test('inside the window the owner buys the higher plan through its own Cakto checkout', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    const posts = setup(2);
    const view = render(<SaasBillingPanel canPurchase />);
    const button = await view.findByTestId('iron-upgrade-buy-IRON_PRO');
    expect(button.props.accessibilityState.disabled).toBe(false);
    expect(view.getByText(/Sem cobrança de diferença/)).toBeTruthy();
    expect(view.queryByTestId('iron-cakto-buy-IRON_PRO')).toBeNull();
    fireEvent.press(button);
    await waitFor(() => expect(open).toHaveBeenCalledWith(url));
    expect(posts).toHaveLength(1);
    expect(posts[0].planCode).toBe('IRON_PRO');
    open.mockRestore();
  });

  test('before the window the change is shown with its opening date and cannot start', async () => {
    const posts = setup(20);
    const view = render(<SaasBillingPanel canPurchase />);
    const button = await view.findByTestId('iron-upgrade-buy-IRON_PRO');
    expect(button.props.accessibilityState.disabled).toBe(true);
    expect(view.getByText(/fica disponível a partir de/)).toBeTruthy();
    fireEvent.press(button);
    expect(posts).toHaveLength(0);
  });
});

test('offers plan change only as an upgrade, never a downgrade', async () => {
  const lower = { ...startOffer, planCode: 'IRON_BASIC', name: 'IRON Basic', amountMinor: 9700 };
  mockApi.mockImplementation(async (path: string) => {
    if (path === '/saas-billing/authority') return authority;
    if (path === '/saas-billing/current') return {authority};
    if (path === '/commercial/billing/offers') return {plans:[lower, startOffer]};
    if (path === '/commercial/billing/current') return {source:'FM_COMMAND_CANONICAL',authority:'FM_COMMAND',
      checkedAt:'2026-11-26T10:00:00Z',settlementConfirmedByThisView:false,invoices:[],
      subscription:{planCode:'IRON_START',planName:'Start',interval:'monthly',status:'active',
        paidThrough:'2027-01-01T00:00:00Z',scheduleObservedAt:'2026-11-26T10:00:00Z',nextPaymentAt:'2027-01-01T00:00:00Z'}};
    throw Error('unexpected path ' + path);
  });
  const view = render(<SaasBillingPanel canPurchase />);
  await view.findByTestId('iron-cakto-buy-IRON_BASIC');
  expect(view.queryByText('Ver condições da troca')).toBeNull();
});
