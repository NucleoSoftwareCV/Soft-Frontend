import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';

import { AuthService } from '../../core/services/auth.service';
import { OneToOneServicesService } from '../../services/one-to-one-services.service';
import { ProfessionalFollowService } from '../../services/professional-follow.service';
import { OneToOneServiceDetailResponse } from '../../shared/models/one-to-one-service.model';
import { SesionDetalleComponent } from './sesion-detalle';

const SESSION: OneToOneServiceDetailResponse = {
  id: 7,
  specialistId: 3,
  specialistName: 'Profesional de prueba',
  specialistSlug: 'profesional-prueba',
  specialistPhotoUrl: null,
  specialistWhatsappPhone: '+51 900 000 000',
  slug: 'respiracion',
  title: 'Respiración consciente',
  description: 'Primer párrafo\n\nSegundo párrafo',
  imageUrl: null,
  durationMinutes: 60,
  modality: 'AMBAS',
  locationId: 1,
  locationName: 'Estudio Centro',
  price: 45,
  currency: 'PEN',
  status: 'PUBLICADO',
  createdAt: '2026-12-01T10:00:00Z',
  updatedAt: '2026-12-01T10:00:00Z',
  workTopics: ['relajacion'],
  techniques: ['meditacion'],
};

describe('SesionDetalleComponent', () => {
  const auth = { isLoggedIn: false };
  const getPublicService = vi.fn();
  const follow = { getStatus: vi.fn(), follow: vi.fn(), unfollow: vi.fn() };
  let fixture: ComponentFixture<SesionDetalleComponent>;
  let page: HTMLElement;
  let router: Router;

  beforeEach(() => {
    auth.isLoggedIn = false;
    getPublicService.mockReset().mockReturnValue(of(SESSION));
    follow.getStatus.mockReset().mockReturnValue(of({ following: false }));
    follow.follow.mockReset().mockReturnValue(of({ following: true }));
    follow.unfollow.mockReset().mockReturnValue(of({ following: false }));
  });

  function render(extra?: Partial<OneToOneServiceDetailResponse>, id = '7') {
    if (extra) getPublicService.mockReturnValue(of({ ...SESSION, ...extra }));
    TestBed.configureTestingModule({
      imports: [SesionDetalleComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth },
        {
          provide: OneToOneServicesService,
          useValue: { getPublicService, resolveAssetUrl: (url: string | null) => url },
        },
        { provide: ProfessionalFollowService, useValue: follow },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id }) } },
        },
      ],
    });
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(SesionDetalleComponent);
    page = fixture.nativeElement;
    fixture.detectChanges();
  }

  const state = () => page.querySelector('.detail-state p')?.textContent;
  const meta = () => page.querySelector('.session-meta')!.textContent!.replace(/\s+/g, ' ');

  it('muestra la carga y después la sesión', () => {
    const response = new Subject<OneToOneServiceDetailResponse>();
    getPublicService.mockReturnValue(response);
    render();
    expect(state()).toBe('Cargando sesión...');

    response.next(SESSION);
    fixture.detectChanges();

    expect(getPublicService).toHaveBeenCalledWith(7);
    expect(state()).toBeUndefined();
    expect(page.querySelector('h1')!.textContent).toBe('Respiración consciente');
    expect(meta()).toContain('60 min');
    expect(meta()).toContain('Online y presencial');
    expect(meta()).toContain('Estudio Centro');
    expect(page.textContent).toContain('Relajación');
    expect(page.textContent).toContain('Meditación');
    expect([...page.querySelectorAll('.detail-section p')].map((p) => p.textContent)).toEqual([
      'Primer párrafo',
      'Segundo párrafo',
    ]);
  });

  it('si falla la carga lo avisa y permite volver al listado', () => {
    getPublicService.mockReturnValue(throwError(() => new Error('500')));
    render();
    expect(state()).toBe('No pudimos cargar esta sesión.');

    page.querySelector<HTMLButtonElement>('.detail-state button')!.click();
    expect(router.navigate).toHaveBeenCalledWith(['/sesiones']);
  });

  it('una dirección sin número válido no llama al servidor', () => {
    render(undefined, 'abc');

    expect(state()).toBe('Sesión no encontrada.');
    expect(getPublicService).not.toHaveBeenCalled();
  });

  it('con los datos opcionales vacíos muestra textos de reemplazo', () => {
    render({
      description: null,
      specialistWhatsappPhone: null,
      specialistSlug: null,
      durationMinutes: null,
      locationName: null,
      workTopics: [],
      techniques: [],
    });

    expect(page.textContent).toContain('aún no agregó una descripción');
    expect(page.textContent).toContain('todavía no publicó un WhatsApp');
    expect(meta()).toContain('Duración por confirmar');
    expect(page.querySelector('.reserve-button')).toBeNull();
    expect(page.textContent).not.toContain('puede ayudar con');
    expect(page.textContent).not.toContain('Técnicas que se utilizan');
  });

  it.each<[number | null, string]>([
    [null, 'Gratis'],
    [0, 'Gratis'],
    [45, 'S/ 45'],
    [49.9, 'S/ 49.9'],
  ])('con precio %s muestra «%s», igual que la tarjeta', (price, expected) => {
    render({ price });

    expect(page.querySelector('.session-meta strong')!.textContent).toBe(expected);
  });

  it('abre WhatsApp con el número limpio y el título de la sesión', () => {
    render();
    const link = page.querySelector<HTMLAnchorElement>('.whatsapp-button')!;

    expect(link.href).toContain('https://wa.me/51900000000?text=');
    expect(decodeURIComponent(link.href)).toContain('Respiración consciente');
    expect(link.rel).toBe('noopener noreferrer');
  });

  describe('reservar', () => {
    const target = '/profesionales/profesional-prueba?reservar=1&servicio=7#citas';
    const reserve = () => page.querySelector<HTMLButtonElement>('.reserve-button')!.click();

    it('con sesión iniciada abre la reserva con este servicio elegido', () => {
      auth.isLoggedIn = true;
      render();
      reserve();

      const tree = vi.mocked(router.navigateByUrl).mock.calls[0][0];
      expect(router.serializeUrl(tree as never)).toBe(target);
    });

    it('sin sesión pide iniciarla y conserva el destino', () => {
      render();
      reserve();

      expect(router.navigate).toHaveBeenCalledWith(['/auth/login'], {
        queryParams: { returnUrl: target },
      });
      expect(router.navigateByUrl).not.toHaveBeenCalled();
    });
  });

  // El botón de seguir está comentado en la plantilla; se prueba la lógica que usará al volver.
  describe('seguir al profesional', () => {
    it('no consulta el seguimiento ni sigue sin sesión', () => {
      render();
      fixture.componentInstance.toggleFollow();

      expect(follow.getStatus).not.toHaveBeenCalled();
      expect(follow.follow).not.toHaveBeenCalled();
      expect(router.navigate).toHaveBeenCalledWith(['/auth/login'], expect.anything());
    });

    it('sigue, y para dejar de seguir pide confirmación', () => {
      auth.isLoggedIn = true;
      render();
      const component = fixture.componentInstance;
      component.toggleFollow();
      expect(follow.follow).toHaveBeenCalledExactlyOnceWith(3);
      expect(component.following()).toBe(true);

      component.toggleFollow();
      expect(component.showUnfollowDialog()).toBe(true);
      expect(follow.unfollow).not.toHaveBeenCalled();
      component.cancelUnfollow();
      expect(component.showUnfollowDialog()).toBe(false);

      component.toggleFollow();
      component.confirmUnfollow();
      expect(follow.unfollow).toHaveBeenCalledExactlyOnceWith(3);
      expect(component.following()).toBe(false);
      expect(component.showUnfollowDialog()).toBe(false);
    });

    it('si falla, avisa y no cambia el estado', () => {
      auth.isLoggedIn = true;
      follow.follow.mockReturnValue(throwError(() => new Error('500')));
      render();
      fixture.componentInstance.toggleFollow();
      fixture.detectChanges();

      expect(page.querySelector('[role="alert"]')!.textContent).toContain(
        'No pudimos actualizar el seguimiento',
      );
      expect(fixture.componentInstance.following()).toBe(false);
    });
  });
});
