import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';

import { AuthService } from '../../../core/services/auth.service';
import { CheckoutService } from '../../../services/checkout.service';
import { EventManagementService } from '../../../services/event-management.service';
import { EventosService } from '../../../services/eventos.service';
import { MyBookingsStore } from '../../../services/my-bookings.store';
import { NotificationsService } from '../../../services/notifications.service';
import { ProfessionalFollowService } from '../../../services/professional-follow.service';
import { DetalleEvento } from './detalle-evento';

describe('DetalleEvento itinerario', () => {
  const event = {
    id: 7, title: 'Yoga', summary: 's', description: 'd', categoryName: 'Yoga', modality: 'ONLINE', priceFrom: 20, currency: 'PEN',
    organizer: { id: 3, publicName: 'Oona' }, occurrences: [], includes: [], highlights: [], whatToBring: [],
  };
  const emptyPage = { content: [], totalElements: 0, number: 0, size: 12 };

  async function render(itinerary: Observable<unknown>): Promise<HTMLElement> {
    await TestBed.configureTestingModule({
      imports: [DetalleEvento],
      providers: [
        { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: '7' })), snapshot: { queryParamMap: convertToParamMap({}) } } },
        { provide: EventosService, useValue: {
          getEvento: () => of(structuredClone(event)), getEventosSimilares: () => of(emptyPage),
          getOtrosEventosDelOrganizador: () => of(emptyPage), resolveAssetUrl: (url: string | null) => url,
        } },
        { provide: EventManagementService, useValue: { getItinerary: () => itinerary } },
        { provide: ProfessionalFollowService, useValue: {} },
        { provide: AuthService, useValue: { isLoggedIn: false, roles: [], currentUser: signal(null) } },
        { provide: Router, useValue: { url: '/evento/7', navigate: vi.fn() } },
        { provide: CheckoutService, useValue: {} },
        { provide: MyBookingsStore, useValue: { refresh: vi.fn(), forEvent: () => [], forOccurrence: () => null } },
        { provide: NotificationsService, useValue: { refreshUnread: vi.fn() } },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(DetalleEvento);
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  it('muestra las actividades ordenadas y con la hora corta', async () => {
    const page = await render(of([
      { id: 2, startTime: '18:00:00', endTime: '19:00:00', title: 'Práctica', description: null, sortOrder: 1 },
      { id: 1, startTime: '17:30:00', endTime: '18:00:00', title: 'Bienvenida', description: 'Té', sortOrder: 0 },
    ]));
    const items = [...page.querySelectorAll('.itinerary-item')].map(item => item.textContent?.replace(/\s+/g, ' ').trim());

    expect(items).toHaveLength(2);
    expect(items[0]).toContain('Bienvenida');
    expect(items[0]).toContain('17:30');
    expect(items[0]).not.toContain('17:30:00');
    expect(items[1]).toContain('Práctica');
  });

  it('oculta la sección y mantiene el evento si el itinerario no está disponible', async () => {
    const page = await render(throwError(() => ({ status: 401 })));

    expect(page.querySelector('.itinerary-section')).toBeNull();
    expect(page.textContent).toContain('Yoga');
  });
});
