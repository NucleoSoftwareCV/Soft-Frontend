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

describe('ProfessionalPortal enlace de la reunión', () => {
  const addOccurrence = vi.fn();
  let component: ProfessionalPortalComponent;

  const item = { event: { id: 13, title: 'Danza', modality: 'ONLINE' }, occurrences: [] } as never;
  const occurrence = (meetingUrl: string) => ({
    id: 5, startsAt: '2030-01-01T15:00:00Z', endsAt: '2030-01-01T17:00:00Z', capacity: 12, meetingLink: { meetingUrl },
  }) as never;

  beforeEach(() => {
    addOccurrence.mockReset().mockReturnValue(EMPTY);
    TestBed.configureTestingModule({
      imports: [ProfessionalPortalComponent],
      providers: [
        { provide: ActivatedRoute, useValue: { queryParams: of({}) } },
        { provide: Router, useValue: { navigate: vi.fn() } },
        { provide: AuthService, useValue: {} },
        { provide: EventManagementService, useValue: silent({ addOccurrence }) },
        { provide: EventosService, useValue: silent() },
        { provide: NotificationsService, useValue: silent() },
        { provide: OneToOneServicesService, useValue: silent() },
        { provide: SpecialistProfileService, useValue: silent() },
      ],
    }).overrideComponent(ProfessionalPortalComponent, { set: { template: '', imports: [] } });
    component = TestBed.createComponent(ProfessionalPortalComponent).componentInstance;
  });

  it('no trae ningún enlace escrito en un evento nuevo', () => {
    expect(component.eventForm.meetingUrl).toBe('');
  });

  it('no guarda una fecha online sin enlace y sí cuando lo tiene', () => {
    component.occurrenceEvent.set(item);
    expect(component.occurrenceForm.meetingUrl).toBe('');

    component.saveOccurrence();
    expect(addOccurrence).not.toHaveBeenCalled();
    expect(component.error()).toContain('enlace');

    component.occurrenceForm.meetingUrl = 'https://zoom.us/j/123';
    component.saveOccurrence();
    expect(addOccurrence).toHaveBeenCalledOnce();
  });

  it('pide de nuevo el enlace si se guardó la portada de Meet, y conserva los reales', () => {
    component.openEditOccurrence(item, occurrence('https://meet.google.com/'));
    expect(component.occurrenceForm.meetingUrl).toBe('');

    component.openEditOccurrence(item, occurrence('https://meet.google.com/abc-defg-hij'));
    expect(component.occurrenceForm.meetingUrl).toBe('https://meet.google.com/abc-defg-hij');
  });
});
