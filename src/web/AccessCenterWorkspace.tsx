import React from 'react';
import { View } from 'react-native';
import { AccessCenterPanel } from '../components/AccessCenterPanel';

// The actual domain panel owns terminal, one-time credentials, hardware
// enrollment and audited operations. No alternate mutation implementation.
export function AccessCenterWorkspace(props: React.ComponentProps<typeof AccessCenterPanel>) {
  return <View testID="access-center-workspace"><AccessCenterPanel {...props} /></View>;
}
