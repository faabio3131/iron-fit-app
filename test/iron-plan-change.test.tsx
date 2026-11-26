import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { IronPlanChange } from '../src/components/IronPlanChange';
const mockApi = jest.fn();
jest.mock('../src/services/api', () => ({api:(...args: unknown[])=>mockApi(...args)}));

test.each([
  ['awaiting_authorization', /aguarda autorização/],
  ['awaiting_difference', /pagamento da diferença/],
  ['renewal_scheduled', /renovação está agendada/],
])('owner receives current ledger status %s after confirming the terms', async (status, message) => {
  mockApi.mockReset();
  const review = {targetPlanCode:'GROWTH',amountDueNowMinor:15000,renewalMinor:29700,
    interval:'monthly',termsHash:'a'.repeat(64),renewalAt:'2026-12-01T12:00:00Z'};
  mockApi.mockResolvedValueOnce(review).mockResolvedValueOnce({...review,status});
  const view = render(<IronPlanChange planCode="GROWTH" interval="monthly" />);
  fireEvent.press(view.getByText('Ver condições da troca'));
  await waitFor(()=>expect(view.getByText(/150,00/)).toBeTruthy());
  expect(JSON.parse(mockApi.mock.calls[0][2].body)).toEqual({targetPlanCode:'GROWTH'});
  fireEvent.press(view.getByText('Solicitar troca de plano'));
  await waitFor(()=>expect(view.getByText(message)).toBeTruthy());
  expect(JSON.parse(mockApi.mock.calls[1][2].body)).toEqual({targetPlanCode:'GROWTH',termsHash:review.termsHash});
});

test('missing renewal date permits a fresh preview and recovery from a rejected downgrade', async () => {
  mockApi.mockReset();
  const terms = {targetPlanCode:'START',amountDueNowMinor:0,renewalMinor:14700,interval:'monthly',
    termsHash:'b'.repeat(64),renewalAt:'2027-01-01T00:00:00Z'};
  mockApi.mockResolvedValueOnce({...terms,renewalAt:null}).mockResolvedValueOnce(terms)
    .mockRejectedValueOnce(new Error('409')).mockResolvedValueOnce(terms)
    .mockResolvedValueOnce({...terms,status:'awaiting_authorization'});
  const changed=jest.fn();
  const view=render(<IronPlanChange planCode="START" interval="monthly" onCommercialStateChanged={changed}/>);
  fireEvent.press(view.getByText('Ver condições da troca'));
  fireEvent.press(await view.findByText('Consultar novamente'));
  expect(JSON.parse(mockApi.mock.calls[1][2].body)).toEqual({targetPlanCode:'START'});
  fireEvent.press(await view.findByText('Solicitar troca de plano'));
  await view.findByText(/Não foi possível/);
  fireEvent.press(view.getByText('Ver condições da troca'));
  const button=await view.findByText('Solicitar troca de plano');
  fireEvent.press(button);
  fireEvent.press(button);
  await waitFor(()=>expect(changed).toHaveBeenCalledTimes(1));
  expect(mockApi).toHaveBeenCalledTimes(5);
});
