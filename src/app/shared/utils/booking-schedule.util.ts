import type { MyBooking } from '../../services/checkout.service';

/** Una reserva reembolsada sigue CONFIRMADA en la API, pero el cliente ya no asistirá. */
function isScheduled({ status, refunded }: MyBooking): boolean {
  return !refunded && ['PENDIENTE', 'PENDING', 'ACEPTADA', 'CONFIRMADA', 'CONFIRMED', 'REPROGRAMACION_PROPUESTA'].includes(status);
}

export function isActiveEventReservation(booking: MyBooking, now = Date.now()): boolean {
  return isScheduled(booking) && Date.parse(booking.occurrenceStartsAt) > now;
}

export function getScheduledBookings(bookings: readonly MyBooking[]) {
  return bookings
    .filter(isScheduled)
    .map(booking => ({ booking, date: new Date(booking.occurrenceStartsAt) }))
    .filter(({ date }) => Number.isFinite(date.getTime()))
    .sort((first, second) => first.date.getTime() - second.date.getTime());
}
