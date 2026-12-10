import type { AppointmentReceipt } from '../../services/appointment.service';
import type { MyBooking } from '../../services/checkout.service';

export function isActiveAppointmentReservation(appointment: AppointmentReceipt, now = Date.now()): boolean {
  if (Date.parse(appointment.startsAt) <= now) return false;
  if (!['PENDIENTE', 'ACEPTADA', 'CONFIRMADA', 'REPROGRAMACION_PROPUESTA'].includes(appointment.status)) return false;
  const requiresValidHold = appointment.status !== 'CONFIRMADA';
  return !requiresValidHold || !appointment.expiresAt || Date.parse(appointment.expiresAt) > now;
}

/** Una cita 1:1 vista como reserva: la usan el diálogo de pago (misma orden, Visa y Yape) y Mi agenda. */
export function appointmentAsPayment(appointment: AppointmentReceipt): MyBooking {
  return {
    code: appointment.code, orderCode: appointment.orderCode, paymentDeadline: appointment.paymentDeadline,
    status: appointment.status, quantity: 1, totalAmount: appointment.price, currency: appointment.currency,
    createdAt: appointment.startsAt, eventId: appointment.serviceId, eventTitle: appointment.title,
    occurrenceStartsAt: appointment.startsAt, modality: appointment.modality,
    locationName: appointment.venue?.name ?? null, cityName: null,
  };
}
