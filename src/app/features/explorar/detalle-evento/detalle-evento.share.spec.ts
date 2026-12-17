import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { EMPTY, of } from 'rxjs';

import { AuthService } from '../../../core/services/auth.service';
import { CheckoutService } from '../../../services/checkout.service';
import { EventManagementService } from '../../../services/event-management.service';
import { EventosService } from '../../../services/eventos.service';
import { MyBookingsStore } from '../../../services/my-bookings.store';
import { NotificationsService } from '../../../services/notifications.service';
import { ProfessionalFollowService } from '../../../services/professional-follow.service';
import { DetalleEvento } from './detalle-evento';

describe('DetalleEvento compartir', () => {
  const open = vi.fn();
  const writeText = vi.fn();
  let component: DetalleEvento;

  beforeEach(() => {
    open.mockReset();
    writeText.mockReset().mockResolvedValue(undefined);
    vi.stubGlobal('open', open);
    vi.stubGlobal('navigator', { userAgent: 'Escritorio', clipboard: { writeText } });

    TestBed.configureTestingModule({
      imports: [DetalleEvento],
      providers: [
        { provide: ActivatedRoute, useValue: { paramMap: EMPTY, snapshot: { queryParamMap: convertToParamMap({}) } } },
        { provide: EventosService, useValue: { resolveAssetUrl: (url: string | null) => url } },
        { provide: EventManagementService, useValue: { getItinerary: () => of([]) } },
        { provide: ProfessionalFollowService, useValue: {} },
        { provide: AuthService, useValue: { isLoggedIn: false, roles: [], currentUser: signal(null) } },
        { provide: Router, useValue: { url: '/evento/7', navigate: vi.fn() } },
        { provide: CheckoutService, useValue: {} },
        { provide: MyBookingsStore, useValue: { refresh: vi.fn(), forEvent: () => [], forOccurrence: () => null } },
        { provide: NotificationsService, useValue: { refreshUnread: vi.fn() } },
      ],
    }).overrideComponent(DetalleEvento, { set: { template: '', imports: [] } });
    component = TestBed.createComponent(DetalleEvento).componentInstance;
    component.evento.set({ title: 'Yoga & té' } as never);
    vi.spyOn(component, 'eventShareUrl').mockReturnValue('https://oona.test/evento/7?a=1&b=2');
  });

  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ['facebook', 'https://www.facebook.com/sharer/sharer.php', 'u'],
    ['x', 'https://twitter.com/intent/tweet', 'url'],
    ['whatsapp', 'https://api.whatsapp.com/send', 'text'],
    ['email', 'mailto:', 'body'],
  ] as const)('abre %s con el enlace completo del evento', (network, start, param) => {
    component.shareEvent(network);

    const [target, , features] = open.mock.calls[0];
    expect(target.startsWith(start)).toBe(true);
    expect(new URL(target).searchParams.get(param)).toContain('https://oona.test/evento/7?a=1&b=2');
    expect(features).toContain('noopener');
  });

  it('incluye el título del evento aunque tenga caracteres especiales', () => {
    component.shareEvent('whatsapp');

    expect(new URL(open.mock.calls[0][0]).searchParams.get('text')).toContain('Yoga & té');
  });

  it('en Messenger de escritorio copia el enlace, porque la web no admite recibirlo', async () => {
    component.shareEvent('messenger');
    await Promise.resolve();

    expect(open.mock.calls[0][0]).toBe('https://www.messenger.com/');
    expect(writeText).toHaveBeenCalledWith('https://oona.test/evento/7?a=1&b=2');
  });

  it('confirma que copió el enlace y el aviso desaparece solo', async () => {
    vi.useFakeTimers();
    try {
      await component.copyEventLink();
      expect(component.shareLinkCopied()).toBe(true);

      vi.advanceTimersByTime(2500);
      expect(component.shareLinkCopied()).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});
