import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { AccessCenterWorkspace } from '../src/web/AccessCenterWorkspace';
const mockApi=jest.fn();
jest.mock('../src/services/api',()=>({api:(...args:unknown[])=>mockApi(...args)}));
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
const students=[{id:'student-a',name:'Ana'}];
const credentials=[{id:'cred-a',type:'QR_CODE',status:'ACTIVE',active:true,student:{user:{name:'Ana'}}}];
const devices=[{id:'device-a',name:'Catraca',active:false,type:'QR_CODE'}];
const events=[{id:'evt-a',allowed:false,occurredAt:'2026-10-24T10:00:00Z',denialReason:'Credencial expirada'}];
const onUpdated=jest.fn(async()=>{});
beforeEach(()=>{mockApi.mockReset();onUpdated.mockClear();mockApi.mockImplementation(async(path:string)=>{
  if(path==='/access/credentials')return {credentialId:'cred-new',qrToken:'fixture-qr',type:'QR_CODE'};
  if(path==='/access/credentials/cred-a/revoke')return {id:'cred-a',active:false};
  if(path==='/access/devices/device-a/provision')return {deviceToken:'fixture-device-token'};
  return [];
});});
test('mounted workspace issues and hides one-time QR and requires revocation confirmation',async()=>{
  const view=render(<AccessCenterWorkspace students={students} credentials={credentials} devices={devices} events={events} canManageDevices={false} onUpdated={onUpdated}/>);
  expect(view.getByTestId('access-center-workspace')).toBeTruthy();
  expect(view.queryByTestId('access-device-device-a')).toBeNull();
  fireEvent.press(view.getByTestId('access-student-student-a'));
  fireEvent.press(view.getByTestId('access-credential-create'));
  await waitFor(()=>expect(view.getByText('fixture-qr')).toBeTruthy());
  fireEvent.press(view.getByTestId('access-hide-token'));
  expect(view.queryByText('fixture-qr')).toBeNull();
  fireEvent.press(view.getByTestId('access-revoke-cred-a'));
  expect(mockApi.mock.calls.some(([path])=>path.endsWith('/revoke'))).toBe(false);
  fireEvent.press(view.getByTestId('access-revoke-confirm-cred-a'));
  await waitFor(()=>expect(mockApi).toHaveBeenCalledWith('/access/credentials/cred-a/revoke',undefined,{method:'PATCH'}));
});
test('hardware install tokens belong only to the owner-governed surface',()=>{
  const view=render(<AccessCenterWorkspace students={students} credentials={credentials} devices={devices} events={events} canManageDevices canEnrollDevices={false} onUpdated={onUpdated}/>);
  expect(view.getByTestId('access-device-device-a')).toBeTruthy();
  expect(view.queryByTestId('access-hardware-provision-device-a')).toBeNull();
  view.rerender(<AccessCenterWorkspace students={students} credentials={credentials} devices={devices} events={events} canManageDevices canEnrollDevices onUpdated={onUpdated}/>);
  expect(view.getByTestId('access-hardware-provision-device-a')).toBeTruthy();
  expect(view.getByText(/Credencial expirada/)).toBeTruthy();
});
