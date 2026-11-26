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
