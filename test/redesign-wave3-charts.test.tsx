import { hourlyAccessBars } from '../src/components/AccessCenterPanel';
import { weekOccupancyCells } from '../src/components/ScheduleCalendarPanel';

describe('Onda 3 — gráficos com dados reais', () => {
  it('agrupa decisões de acesso por hora e ignora eventos sem horário', () => {
    const bars = hourlyAccessBars([
      { allowed: true, occurredAt: '2026-11-20T08:15:00' },
      { allowed: false, occurredAt: '2026-11-20T08:40:00' },
      { allowed: true, occurredAt: '2026-11-20T18:05:00' },
      { allowed: true },
      { allowed: true, occurredAt: 'inválido' },
    ]);
    expect(bars.map((b) => b.label)).toEqual(['08h', '18h']);
    expect(bars[0].segments?.map((s) => s.value)).toEqual([1, 1]);
    expect(bars[1].segments?.map((s) => s.value)).toEqual([1, 0]);
  });

  it('calcula ocupação por horário cadastrado sem contar cancelamentos', () => {
    const slot = { id: 's1', weekday: 1, startTime: '07:00', endTime: '08:00', capacity: 10 };
    const cells = weekOccupancyCells(['2026-11-23', '2026-11-24'], [slot], [
      { id: 'b1', date: '2026-11-23T10:00:00.000Z', status: 'SCHEDULED', slot },
      { id: 'b2', date: '2026-11-23T10:00:00.000Z', status: 'CANCELED', slot },
      { id: 'b3', date: '2026-11-23T10:00:00.000Z', status: 'CHECKED_IN', slot },
    ]);
    expect(cells).toEqual([{ day: 1, slot: '07:00', booked: 2, capacity: 10 }]);
  });

  it('sem horários cadastrados não inventa ocupação', () => {
    expect(weekOccupancyCells(['2026-11-23'], [], [])).toEqual([]);
  });
});
