import type { MyBooking } from '../../services/checkout.service';
import { getScheduledBookings, isActiveEventReservation } from './booking-schedule.util';

describe('booking-schedule', () => {
  const booking = (extra: Partial<MyBooking> = {}) =>
    ({ code: 'A', status: 'CONFIRMADA', occurrenceStartsAt: '2030-01-01T15:00:00Z', ...extra }) as MyBooking;
  const now = Date.parse('2029-01-01T00:00:00Z');

  it('cuenta una reserva confirmada, pero no una reembolsada', () => {
    expect(isActiveEventReservation(booking(), now)).toBe(true);
    expect(isActiveEventReservation(booking({ refunded: true }), now)).toBe(false);
  });

  it('deja fuera de la agenda las reembolsadas y las canceladas', () => {
    const scheduled = getScheduledBookings([booking(), booking({ code: 'B', refunded: true }), booking({ code: 'C', status: 'CANCELADA' })]);

    expect(scheduled.map((item) => item.booking.code)).toEqual(['A']);
  });
});
