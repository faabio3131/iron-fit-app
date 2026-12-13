import React, { useState } from 'react';
import { View } from 'react-native';
import { ScheduleCalendarPanel } from '../components/ScheduleCalendarPanel';
import { ScheduleManagementPanel } from '../components/ScheduleManagementPanel';

type Props = {
  students: React.ComponentProps<typeof ScheduleManagementPanel>['students'];
  slots: React.ComponentProps<typeof ScheduleManagementPanel>['slots'];
  canCheckIn: boolean;
  canManageBookings: boolean;
  canManageSlots: boolean;
  onUpdated: () => Promise<void>;
  initialDate?: string;
};
export function ScheduleWorkspace({ students, slots, canCheckIn, canManageBookings, canManageSlots, onUpdated, initialDate }: Props) {
  const [bookingDate, setBookingDate] = useState(initialDate ?? '');
  const [refreshToken, setRefreshToken] = useState(0);
  return <View testID="schedule-workspace">
    <ScheduleCalendarPanel slots={slots} canCheckIn={canCheckIn} initialDate={initialDate}
      onDateSelected={setBookingDate} refreshToken={refreshToken} />
    {canManageBookings ? <ScheduleManagementPanel students={students} slots={slots} bookingDate={bookingDate}
      onDateChange={setBookingDate} canManageSlots={canManageSlots}
      onUpdated={async () => { await onUpdated(); setRefreshToken(value => value + 1); }} /> : null}
  </View>;
}
