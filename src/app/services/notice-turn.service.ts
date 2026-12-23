import { Injectable, signal } from '@angular/core';
import { MyBooking } from './checkout.service';

/** Coordina los avisos globales para que nunca se abran dos a la vez. */
@Injectable({ providedIn: 'root' })
export class NoticeTurnService {
  /** Reservas canceladas que el cliente todavía no ha visto. */
  readonly cancellations = signal<MyBooking[]>([]);
  readonly refundOpen = signal(false);
}
