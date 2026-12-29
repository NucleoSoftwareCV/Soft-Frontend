import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { NEVER, of, Subject, throwError } from 'rxjs';

import { AuthService } from '../../core/services/auth.service';
import { CommunityService } from '../../services/community.service';
import { EventosService } from '../../services/eventos.service';
import { CategoryResponse } from '../../shared/models/evento.model';
import { MatchBienestarComponent } from './match-bienestar';

const category = (id: number, name: string, active = true): CategoryResponse => ({
  id,
  name,
  description: '',
  active,
});
const CATEGORIES = [
  category(1, 'Yoga'),
  category(2, 'Pilates'),
  category(3, 'Arte'),
  category(4, 'Psicologia'),
  category(5, 'Retirada', false),
];

describe('MatchBienestarComponent', () => {
  const auth = {
    isLoggedIn: false,
    currentUser: () => ({ username: 'usuario', email: 'usuario@example.com' }),
  };
  const getCategorias = vi.fn();
  const upsertMatchRequest = vi.fn();
  let fixture: ComponentFixture<MatchBienestarComponent>;
  let page: HTMLElement;

  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    auth.isLoggedIn = false;
    getCategorias.mockReset().mockReturnValue(of(CATEGORIES));
    upsertMatchRequest.mockReset().mockReturnValue(of({ message: 'Te escribiremos pronto' }));
  });

  afterEach(() => vi.restoreAllMocks());

  async function render() {
    TestBed.configureTestingModule({
      imports: [MatchBienestarComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: auth },
        { provide: EventosService, useValue: { getCategorias } },
        { provide: CommunityService, useValue: { upsertMatchRequest } },
      ],
    });
    fixture = TestBed.createComponent(MatchBienestarComponent);
    page = fixture.nativeElement;
    await settle();
  }

  async function settle() {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const button = (text: string) =>
    [...page.querySelectorAll('button')].find((b) => b.textContent?.includes(text))!;
  const submitButton = () => page.querySelector<HTMLButtonElement>('button[type="submit"]')!;

  async function click(...texts: string[]) {
    for (const text of texts) {
      button(text).click();
      await settle();
    }
  }

  async function type(name: string, value: string) {
    const control = page.querySelector<HTMLInputElement>(`[name="${name}"]`)!;
    control.value = value;
    control.dispatchEvent(new Event('input'));
    await settle();
  }

  async function fill() {
    await type('name', ' Ana ');
    await type('age', '30');
    await type('email', 'ana@example.com');
    await type('whatsapp', '+51 900 000 000');
    await type('exactZone', 'Lima');
    await type('expectations', 'Conocer gente');
    await click('Mujer', 'Yoga', 'Lunes');
  }

  async function submit() {
    page.querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle();
  }

  describe('temáticas', () => {
    const cards = () =>
      [...page.querySelectorAll('.match-cat-card__name')].map((c) => c.textContent);

    it('muestra la carga y después solo las activas', async () => {
      const response = new Subject<CategoryResponse[]>();
      getCategorias.mockReturnValue(response);
      await render();
      expect(page.textContent).toContain('Cargando temáticas...');

      response.next(CATEGORIES);
      await settle();

      expect(page.textContent).not.toContain('Cargando temáticas...');
      expect(cards()).toEqual(['Yoga', 'Pilates', 'Arte', 'Psicología']);
    });

    it('si fallan, lo avisa y permite reintentar', async () => {
      getCategorias.mockReturnValueOnce(throwError(() => new Error('sin conexión')));
      await render();
      expect(page.querySelector('[role="alert"]')!.textContent).toContain(
        'No pudimos cargar las temáticas',
      );

      await click('Reintentar');

      expect(page.querySelector('[role="alert"]')).toBeNull();
      expect(cards()).toHaveLength(4);
    });

    it('avisa si no hay ninguna activa', async () => {
      getCategorias.mockReturnValue(of([category(5, 'Retirada', false)]));
      await render();

      expect(page.textContent).toContain('Ahora mismo no hay temáticas disponibles');
    });

    it('permite tres como máximo y cambiar una elegida', async () => {
      await render();
      await click('Yoga', 'Pilates', 'Arte');
      expect(button('Psicología').disabled).toBe(true);

      await click('Arte', 'Psicología');

      expect([...fixture.componentInstance.selectedCategories()]).toEqual([1, 2, 4]);
    });
  });

  it('rellena nombre y correo solo si hay sesión', async () => {
    await render();
    expect(page.querySelector<HTMLInputElement>('#email')!.value).toBe('');

    TestBed.resetTestingModule();
    auth.isLoggedIn = true;
    await render();
    expect(page.querySelector<HTMLInputElement>('#name')!.value).toBe('usuario');
    expect(page.querySelector<HTMLInputElement>('#email')!.value).toBe('usuario@example.com');
  });

  it.each([
    ['17', true],
    ['18', false],
    ['120', false],
    ['121', true],
  ])('con %s años, el envío bloqueado es %s', async (age, disabled) => {
    await render();
    await fill();
    await type('age', age);

    expect(submitButton().disabled).toBe(disabled);
  });

  it('exige idioma, día y expectativas', async () => {
    await render();
    await fill();
    expect(submitButton().disabled).toBe(false);

    for (const chip of ['Español', 'Lunes']) {
      await click(chip);
      expect(submitButton().disabled).toBe(true);
      await click(chip);
    }
    await type('expectations', '   ');
    expect(submitButton().disabled).toBe(true);
  });

  it('envía los datos elegidos y muestra la confirmación', async () => {
    await render();
    await fill();
    await click('English', 'Estoy embarazada');
    await submit();

    expect(upsertMatchRequest).toHaveBeenCalledExactlyOnceWith({
      name: 'Ana',
      age: 30,
      email: 'ana@example.com',
      whatsapp: '+51 900 000 000',
      exactZone: 'Lima',
      gender: 'MUJER',
      languages: ['ESPANOL', 'INGLES'],
      categoryIds: [1],
      availableDays: ['LUNES'],
      expectations: 'Conocer gente',
      descriptors: ['EMBARAZADA'],
    });
    expect(page.querySelector('form')).toBeNull();
    expect(page.textContent).toContain('Te escribiremos pronto');

    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await click('Volver a inicio');
    expect(navigate).toHaveBeenCalledWith(['/']);
  });

  it('no envía un formulario incompleto ni dos veces el mismo', async () => {
    upsertMatchRequest.mockReturnValue(NEVER);
    await render();
    await submit();
    expect(upsertMatchRequest).not.toHaveBeenCalled();

    await fill();
    await submit();
    await submit();
    expect(upsertMatchRequest).toHaveBeenCalledTimes(1);
    expect(submitButton().textContent).toContain('Buscando afinidades...');
  });

  it.each([
    ['el detalle del servidor', { error: { detail: 'WhatsApp no válido' } }, 'WhatsApp no válido'],
    ['un aviso general', { status: 0 }, 'Ha ocurrido un error al registrar tu participación'],
  ])('si falla el envío muestra %s y conserva lo escrito', async (_, error, expected) => {
    upsertMatchRequest.mockReturnValue(throwError(() => error));
    await render();
    await fill();
    await submit();

    expect(page.querySelector('.match-form__error')!.textContent).toContain(expected);
    expect(page.querySelector<HTMLInputElement>('#exactZone')!.value).toBe('Lima');
    expect(submitButton().disabled).toBe(false);
  });
});
