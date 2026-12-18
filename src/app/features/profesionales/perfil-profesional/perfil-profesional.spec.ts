import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { of, throwError } from 'rxjs';

import { PerfilProfesional } from './perfil-profesional';
import { AuthService } from '../../../core/services/auth.service';
import { SpecialistProfileService } from '../../../services/profesionales.service';
import { OneToOneServicesService } from '../../../services/one-to-one-services.service';

describe('PerfilProfesional', () => {
  let component: PerfilProfesional;
  let fixture: ComponentFixture<PerfilProfesional>;

  const review = (id: number) => ({ id, authorName: `Persona ${id}`, comment: `Comentario ${id}`, createdAt: '2026-12-01T15:00:00Z' });
  const getProfessionalReviews = vi.fn();
  const createProfessionalReview = vi.fn();

  beforeEach(async () => {
    getProfessionalReviews.mockReset().mockImplementation((_slug: string, page: number) => of(page === 0
      ? { total: 2, reviews: [review(1)], page: 0, size: 10, hasMore: true }
      : { total: 2, reviews: [review(2)], page: 1, size: 10, hasMore: false }));
    createProfessionalReview.mockReset();
    await TestBed.configureTestingModule({
      imports: [PerfilProfesional],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: new Map([['slug', 'ana-yoga']]), queryParamMap: convertToParamMap({}) },
            queryParamMap: of(convertToParamMap({})),
          },
        },
        { provide: Router, useValue: { navigate: vi.fn() } },
        {
          provide: SpecialistProfileService,
          useValue: {
            resolveAssetUrl: vi.fn((url?: string | null) => url ?? ''),
            getPublicProfileBySlug: vi.fn(() => of({
              id: 1,
              slug: 'ana-yoga',
              publicName: 'Ana Yoga',
              profileCategory: 'PROFESIONALES',
              biography: 'Profesional de yoga.',
              workTopics: [],
              techniques: [],
              photoUrl: null,
              bannerUrl: null,
              whatsappPhone: null,
              phoneNumber: null,
              publicEmail: null,
              website: null,
              socialLinks: [],
              languages: [],
              galleryImages: [],
              showUpcomingEvents: true,
              showOneToOneSessions: true,
              showGallery: true,
            })),
            getProfessionalReviews,
            createProfessionalReview,
          },
        },
        {
          provide: OneToOneServicesService,
          useValue: {
            getServicesBySpecialist: vi.fn(() => of({
              content: [],
              totalElements: 0,
              totalPages: 0,
              size: 0,
              number: 0,
            })),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PerfilProfesional);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('carga los comentarios del perfil y agrega la página siguiente', () => {
    expect(getProfessionalReviews).toHaveBeenCalledWith('ana-yoga', 0, 10);
    expect(component.comentarios().map(item => item.id)).toEqual([1]);
    expect(component.hayMasComentarios()).toBe(true);

    component.cargarComentarios('ana-yoga', true);

    expect(getProfessionalReviews).toHaveBeenLastCalledWith('ana-yoga', 1, 10);
    expect(component.comentarios().map(item => item.id)).toEqual([1, 2]);
    expect(component.hayMasComentarios()).toBe(false);
  });

  it('confirma la publicación y recarga la lista', () => {
    vi.spyOn(TestBed.inject(AuthService), 'isLoggedIn', 'get').mockReturnValue(true);
    createProfessionalReview.mockReturnValue(of(review(3)));
    component.actualizarTextoComentario('  Muy buena sesión ');
    component.publicarComentario();

    expect(createProfessionalReview).toHaveBeenCalledWith('ana-yoga', 'Muy buena sesión');
    expect(getProfessionalReviews).toHaveBeenCalledTimes(2);
    expect(component.comentarioTexto()).toBe('');
    expect(component.mensajeComentario()).toContain('se publicó correctamente');
  });

  it('muestra el motivo del backend y conserva el texto si no se puede publicar', () => {
    vi.spyOn(TestBed.inject(AuthService), 'isLoggedIn', 'get').mockReturnValue(true);
    createProfessionalReview.mockReturnValue(
      throwError(() => ({ error: { message: 'Ya publicaste un comentario en este perfil.' } })));
    component.actualizarTextoComentario('Otro');
    component.publicarComentario();

    expect(component.errorComentarios()).toBe('Ya publicaste un comentario en este perfil.');
    expect(component.comentarioTexto()).toBe('Otro');
  });

  it('muestra un aviso y conserva el perfil cuando fallan los comentarios', () => {
    getProfessionalReviews.mockReturnValue(throwError(() => new Error('sin servicio')));
    component.cargarComentarios('ana-yoga');

    expect(component.errorComentarios()).toContain('No se pudieron cargar los comentarios');
    expect(component.cargandoComentarios()).toBe(false);
    expect(component.perfil()?.nombre).toBe('Ana Yoga');
  });
});
