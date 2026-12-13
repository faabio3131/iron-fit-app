import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { FinancialWorkspace } from '../src/web/FinancialWorkspace';
const mockApi=jest.fn();
jest.mock('../src/services/api',()=>({api:(...args:unknown[])=>mockApi(...args)}));
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
const students=[{id:'student-a',name:'Ana'}];
const accounts=[{id:'account-a',name:'Caixa',active:true,type:'CASH',initialBalance:10000}];
const charges=[{id:'charge-a',studentId:'student-a',amount:14990,status:'PENDING',dueDate:'2026-09-01T00:00:00Z'}];
const subscriptions=[{id:'sub-a',studentId:'student-a',planName:'Plano mensal',amount:14990,status:'ACTIVE'}];
const transactions=[{id:'tx-a',accountId:'account-a',account:{name:'Caixa'},description:'Mensalidade recebida',amount:14990,type:'INCOME',status:'PAID',paidAt:'2026-09-20T00:00:00Z'}];
const onUpdated=jest.fn(async()=>{});
function mount(){
  return render(<FinancialWorkspace students={students} accounts={accounts} charges={charges} subscriptions={subscriptions} transactions={transactions} saving={false} canManageReception={false}
    mutate={async(operation,reset)=>{await operation();reset?.();}} onUpdated={onUpdated}/>);
}
beforeEach(()=>{mockApi.mockReset();mockApi.mockImplementation(async(path:string)=>{
  if(path==='/financial/payment-providers')return [{connectionId:'provider-a',providerCode:'stripe'}];
  if(path.endsWith('/payment-session'))return {checkoutUrl:'https://payments.example.invalid/checkout'};
  if(path==='/financial/automation-policy')return {enabled:false};
  return [];
});});
test('real financial workspace renders canonical plan/history and uses exact centavos',async()=>{
  const view=mount();
  expect(view.getByTestId('finance-subscription-row-sub-a')).toBeTruthy();
  expect(view.getByTestId('finance-transaction-row-tx-a')).toBeTruthy();
  fireEvent.changeText(view.getByTestId('finance-history-search'),'Não existe');
  expect(view.queryByTestId('finance-transaction-row-tx-a')).toBeNull();
  fireEvent.press(view.getByText('Ana'));
  fireEvent.changeText(view.getByTestId('finance-charge-amount'),'199,90');
  fireEvent.changeText(view.getByTestId('finance-charge-due'),'2026-10-15');
  fireEvent.press(view.getByTestId('finance-create-charge'));
  await waitFor(()=>expect(mockApi.mock.calls.some(([path,,opts])=>path==='/financial/charges'&&opts?.method==='POST')).toBe(true));
  const post=mockApi.mock.calls.find(([path,,opts])=>path==='/financial/charges'&&opts?.method==='POST');
  expect(JSON.parse(post[2].body)).toEqual({studentId:'student-a',amount:19990,dueDate:'2026-10-15T00:00:00.000Z'});
});
test('real financial workspace preserves hosted payment provider action, no manual settlement on checkout',async()=>{
  const view=mount();
  await waitFor(()=>expect(view.getByTestId('academy-payment-provider-provider-a')).toBeTruthy());
  expect(mockApi.mock.calls.some(([path])=>path.endsWith('/payment-session'))).toBe(false);
  fireEvent.press(view.getByTestId('academy-payment-provider-provider-a'));
  fireEvent.press(view.getByTestId('academy-charge-online-charge-a'));
  await waitFor(()=>expect(view.getByTestId('academy-charge-checkout-link-charge-a')).toBeTruthy());
  expect(mockApi.mock.calls.some(([path])=>path.endsWith('/pay'))).toBe(false);
});
