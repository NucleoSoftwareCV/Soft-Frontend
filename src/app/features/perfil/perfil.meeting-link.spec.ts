import { NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TestBed } from '@angular/core/testing';
import { provideRouter, RouterLink } from '@angular/router';
import { of } from 'rxjs';

import { AuthService } from '../../core/services/auth.service';
import { AppointmentService } from '../../services/appointment.service';
import { CheckoutService, MyBooking } from '../../services/checkout.service';
import { FavoritesService } from '../../services/favorites.service';
import { MyBookingsStore } from '../../services/my-bookings.store';
import { NotificationsService } from '../../services/notifications.service';
import { ProfessionalApplicationService } from '../../services/professional-application.service';
import { ProfessionalFollowService } from '../../services/professional-follow.service';
import { PerfilComponent } from './perfil.component';

const MEETING = 'https://zoom.us/j/123';
const PENDING = 'El enlace estará disponible pronto';

describe('PerfilComponent enlace de la reunión', () => {
  function render(extra: Partial<MyBooking>): HTMLElement {
    const booking: MyBooking = {
      code: 'BKG-1', status: 'CONFIRMADA', quantity: 1, totalAmount: 20, currency: 'PEN',
      createdAt: '2026-12-01T10:00:00Z', eventId: 7, eventTitle: 'Taller online', occurrenceStartsAt: '2030-01-01T15:00:00Z',
      modality: 'ONLINE', locationName: null, cityName: null, meetingUrl: null, refunded: false, ...extra,
    };
    TestBed.configureTestingModule({
      imports: [PerfilComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { isLoggedIn: true, roles: [], currentUser: signal(null) } },
        { provide: CheckoutService, useValue: { getMyBookings: () => of([booking]) } },
        { provide: AppointmentService, useValue: { myAppointments: () => of([]) } },
        { provide: ProfessionalApplicationService, useValue: {} },
        { provide: ProfessionalFollowService, useValue: {} },
        { provide: FavoritesService, useValue: { favoritedEventIds: signal(new Set()), favoritedServiceIds: signal(new Set()), favoritedProfessionalIds: signal(new Set()) } },
        { provide: MyBookingsStore, useValue: { refresh: vi.fn() } },
        { provide: NotificationsService, useValue: { refreshUnread: vi.fn(), unreadCount: signal(0) } },
      ],
    }).overrideComponent(PerfilComponent, {
      set: { imports: [CommonModule, FormsModule, RouterLink], schemas: [NO_ERRORS_SCHEMA] },
    });
    vi.spyOn(PerfilComponent.prototype, 'ngOnInit').mockImplementation(function (this: PerfilComponent) {
      this.loadMyBookings();
    });
    const fixture = TestBed.createComponent(PerfilComponent);
    fixture.detectChanges();
    const card = fixture.nativeElement.querySelector('.saved-card--booking') as HTMLElement;
    expect(card.textContent).toContain('Taller online');
    return card;
  }

  afterEach(() => vi.restoreAllMocks());

  const joinLink = (card: HTMLElement) =>
    [...card.querySelectorAll('a')].find((link) => link.textContent?.includes('Unirse a la reunión'));

  it('abre el enlace recibido en una pestaña nueva y sin dar acceso a la página de origen', () => {
    const card = render({ meetingUrl: MEETING });
    const link = joinLink(card)!;

    expect(link.getAttribute('href')).toBe(MEETING);
    expect(link.target).toBe('_blank');
    expect(link.rel).toBe('noopener noreferrer');
    expect(card.textContent).not.toContain(PENDING);
  });

  it('avisa que el enlace llegará si la reserva online confirmada aún no lo tiene', () => {
    const card = render({});

    expect(joinLink(card)).toBeUndefined();
    expect(card.textContent).toContain(PENDING);
  });

  it.each<[string, Partial<MyBooking>]>([
    ['pendiente', { status: 'PENDIENTE' }],
    ['aceptada sin pagar', { status: 'ACEPTADA' }],
    ['cancelada', { status: 'CANCELADA' }],
    ['reembolsada', { refunded: true }],
    ['presencial', { modality: 'PRESENCIAL' }],
  ])('no muestra botón ni aviso en una reserva %s', (_, extra) => {
    const card = render(extra);

    expect(joinLink(card)).toBeUndefined();
    expect(card.textContent).not.toContain(PENDING);
  });

  it('muestra una reserva reembolsada como tal y no como pagada', () => {
    const card = render({ refunded: true });

    expect(card.textContent).toContain('Reembolso aprobado');
    expect(card.textContent).not.toContain('Confirmada y pagada');
    expect(card.querySelector('[data-status]')?.getAttribute('data-status')).toBe('REEMBOLSADA');
  });
});
