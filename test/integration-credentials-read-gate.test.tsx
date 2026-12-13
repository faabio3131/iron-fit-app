import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { IntegrationCredentialsPanel } from '../src/components/IntegrationCredentialsPanel';
const mockApi = jest.fn();
jest.mock('../src/services/api', () => ({ api: (...args: unknown[]) => mockApi(...args) }));
jest.mock('../src/components/WhatsAppConnectCard', () => ({ WhatsAppConnectCard: () => null }));
const provider = { providerCode: 'fixture', capabilities: ['fixture.access'], authModels: ['API_KEY'],
  environments: ['HOMOLOG'], supportsWebhook: false, supportsOAuth: false, tenantEntitlementFeatureKey: 'fixture.feature' };
const connection = { id: 'connection-a', providerCode: 'fixture', environment: 'HOMOLOG', authModel: 'API_KEY',
  status: 'ACTIVE', capabilities: [], credentialConfigured: true, secretVersion: 1 };
let fail = false;
let malformed = false;
beforeEach(() => {
  fail = false; malformed = false;
  mockApi.mockReset().mockImplementation(async (path: string, _token?: string, opts?: {method?: string}) => {
    if (opts?.method === 'POST') return { id: connection.id };
    if (path === '/integrations/providers') return { providers: [provider], environment: 'HOMOLOG' };
    if (path === '/integrations/connections') {
      if (fail) throw new Error('read unavailable');
      return malformed ? {} : [connection];
    }
    throw new Error('Unexpected API');
  });
});
test('integration read failure and malformed success are not empty results; read-only retry restores controls', async () => {
  fail = true;
  const view = render(<IntegrationCredentialsPanel />);
  await waitFor(() => expect(view.getByTestId('integration-read-error')).toBeTruthy());
  expect(view.queryByTestId('integration-create')).toBeNull();
  fail = false; malformed = true;
  fireEvent.press(view.getByTestId('integration-retry'));
  await waitFor(() => expect(view.getByTestId('integration-read-error')).toBeTruthy());
  expect(view.queryByTestId('integration-create')).toBeNull();
  malformed = false;
  fireEvent.press(view.getByTestId('integration-retry'));
  await waitFor(() => expect(view.getByTestId('integration-create')).toBeTruthy());
  expect(mockApi.mock.calls.filter(([, , opts]) => opts?.method === 'POST')).toHaveLength(0);
});
test('confirmed create survives failed readback; retry reads without another mutation', async () => {
  const view = render(<IntegrationCredentialsPanel />);
  await waitFor(() => expect(view.getByTestId('integration-create')).toBeTruthy());
  fireEvent.changeText(view.getByTestId('integration-create-secret'), 'synthetic-secret');
  fireEvent.changeText(view.getByTestId('integration-create-current-password'), 'synthetic-password');
  fail = true;
  fireEvent.press(view.getByTestId('integration-create'));
  await waitFor(() => expect(view.getByTestId('integration-read-error')).toBeTruthy());
  expect(view.getByText(/Integração salva no Cofre IRON/)).toBeTruthy();
  expect(view.queryByTestId('integration-create-secret')).toBeNull();
  fail = false;
  fireEvent.press(view.getByTestId('integration-retry'));
  await waitFor(() => expect(view.getByTestId('integration-create')).toBeTruthy());
  expect(view.getByTestId('integration-create-secret').props.value).toBe('');
  expect(mockApi.mock.calls.filter(([, , opts]) => opts?.method === 'POST')).toHaveLength(1);
});
test('verification requires canonical verified=true, never merely HTTP success', async () => {
  const view = render(<IntegrationCredentialsPanel />);
  await waitFor(() => expect(view.getByText('Testar provedor')).toBeTruthy());
  fireEvent.press(view.getByText('Testar provedor'));
  const action = view.getByTestId('integration-step-up-action');
  const fields = view.getAllByLabelText('Senha atual — reautenticação');
  expect(action).toBeTruthy();
  fireEvent.changeText(fields[fields.length - 1], 'synthetic-password');
  fireEvent.press(view.getByTestId('integration-action-confirm'));
  await waitFor(() => expect(view.getByText('O servidor não confirmou a verificação do provedor.')).toBeTruthy());
  expect(view.queryByText('Conexão validada pelo provedor.')).toBeNull();
});

test('canonical tenant catalog keeps generic Google OAuth outside the commercial surface', async () => {
  mockApi.mockImplementation(async (path: string) => {
    if (path === '/integrations/providers') return { environment: 'HOMOLOG', providers: [
      provider, { ...provider, providerCode: 'google', capabilities: ['google.oauth'], authModels: ['OAUTH2'], supportsOAuth: true },
    ] };
    if (path === '/integrations/connections') return [];
    throw new Error('Unexpected API');
  });
  const view = render(<IntegrationCredentialsPanel canStartOAuth />);
  await waitFor(() => expect(view.getByTestId('integration-provider-fixture')).toBeTruthy());
  expect(view.queryByTestId('integration-provider-google')).toBeNull();
  expect(view.queryByTestId('integration-oauth-start')).toBeNull();
});
