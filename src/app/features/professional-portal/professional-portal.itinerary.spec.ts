import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { EMPTY, of } from 'rxjs';

import { AuthService } from '../../core/services/auth.service';
import { EventManagementService } from '../../services/event-management.service';
import { EventosService } from '../../services/eventos.service';
import { NotificationsService } from '../../services/notifications.service';
import { OneToOneServicesService } from '../../services/one-to-one-services.service';
import { SpecialistProfileService } from '../../services/profesionales.service';
import { ProfessionalPortalComponent } from './professional-portal.component';

/** Servicio simulado: todo lo que no interesa a la prueba termina sin emitir. */
const silent = (overrides: object = {}) =>
  new Proxy(overrides as Record<string | symbol, unknown>, { get: (target, key) => key in target ? target[key] : () => EMPTY });

describe('ProfessionalPortal itinerario', () => {
  const getItinerary = vi.fn();
  const saveItinerary = vi.fn();
  let component: ProfessionalPortalComponent;

  // 22:00 UTC son las 17:00 en Lima.
  const event = { event: { id: 13, title: 'Danza' }, occurrences: [{ startsAt: '2026-12-15T22:00:00Z' }] };

  beforeEach(() => {
    getItinerary.mockReset().mockReturnValue(of([]));
    saveItinerary.mockReset().mockReturnValue(of([]));
    TestBed.configureTestingModule({
      imports: [ProfessionalPortalComponent],
      providers: [
        { provide: ActivatedRoute, useValue: { queryParams: of({}) } },
        { provide: Router, useValue: { navigate: vi.fn() } },
        { provide: AuthService, useValue: {} },
        { provide: EventManagementService, useValue: silent({ getItinerary, saveItinerary }) },
        { provide: EventosService, useValue: silent() },
        { provide: NotificationsService, useValue: silent() },
        { provide: OneToOneServicesService, useValue: silent() },
        { provide: SpecialistProfileService, useValue: silent() },
      ],
    }).overrideComponent(ProfessionalPortalComponent, { set: { template: '', imports: [] } });
    component = TestBed.createComponent(ProfessionalPortalComponent).componentInstance;
  });

  it('propone la hora de inicio del evento en Perú, no en UTC', () => {
    component.openItinerary(event);

    expect(component.itineraryItems()[0]).toMatchObject({ startTime: '17:00', endTime: '17:30' });
  });

  it('guarda las actividades en orden y cierra el editor', () => {
    component.openItinerary(event);
    component.updateItineraryItem(0, 'title', '  Bienvenida ');
    component.addItineraryItem();
    component.updateItineraryItem(1, 'title', 'Danza');
    component.saveItinerary();

    expect(saveItinerary).toHaveBeenCalledWith(13, [
      { startTime: '17:00', endTime: '17:30', title: 'Bienvenida', description: '', sortOrder: 0 },
      { startTime: '17:30', endTime: '18:00', title: 'Danza', description: '', sortOrder: 1 },
    ]);
    expect(component.itineraryEvent()).toBeNull();
  });

  it('no guarda actividades sin título o con horario invertido', () => {
    component.openItinerary(event);
    component.saveItinerary();
    component.updateItineraryItem(0, 'title', 'Danza');
    component.updateItineraryItem(0, 'endTime', '16:00');
    component.saveItinerary();

    expect(saveItinerary).not.toHaveBeenCalled();
    expect(component.itineraryError()).toContain('horarios válidos');
  });
});
