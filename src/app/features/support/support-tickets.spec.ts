import { Location } from '@angular/common';
import { Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { NEVER, of, Subject, throwError } from 'rxjs';

import { Page, SupportTicket } from './models/support.model';
import { SupportService } from './services/support.service';
import { TicketDetailComponent } from './ticket-detail.component';
import { TicketListComponent } from './ticket-list.component';

const fails = (detail: string) => throwError(() => ({ error: { detail } }));

const TICKET: SupportTicket = {
  id: 5,
  ticketNumber: 'TCK-5',
  category: 'PAGOS',
  subject: 'Cobro duplicado',
  description: 'Me cobraron dos veces',
  priority: 'ALTA',
  status: 'EN_REVISION',
  createdAt: '2026-12-01T10:00:00Z',
  updatedAt: '2026-12-02T10:00:00Z',
  userId: 1,
  userName: 'Usuario Prueba',
  userEmail: 'usuario@example.com',
  assignedUserId: null,
  assignedName: null,
  bookingId: null,
  bookingCode: null,
  sessionBookingId: null,
  sessionBookingCode: null,
  sessionTitle: null,
  eventId: null,
  eventTitle: null,
  complaintReference: null,
  transactionId: null,
  responses: [],
  attachments: [],
  history: [],
};

describe('tickets de soporte', () => {
  const api = {
    admin: false,
    get staff() {
      return this.admin;
    },
    get management() {
      return this.admin;
    },
    get root() {
      return this.admin ? '/admin/soporte' : '/soporte';
    },
    tickets: vi.fn(),
    ticket: vi.fn(),
    respond: vi.fn(),
    reopen: vi.fn(),
    patchTicket: vi.fn(),
    upload: vi.fn(),
    download: vi.fn(),
    rewards: vi.fn(),
  };
  let page: HTMLElement;
  let fixture: ComponentFixture<unknown>;

  beforeEach(() => {
    api.admin = false;
    for (const name of ['respond', 'reopen', 'patchTicket', 'upload'] as const) {
      api[name].mockReset().mockReturnValue(of({}));
    }
    api.tickets.mockReset().mockReturnValue(of(rows([TICKET])));
    api.ticket.mockReset().mockReturnValue(of(TICKET));
    api.download.mockReset();
    api.rewards.mockReset();
  });

  afterEach(() => vi.restoreAllMocks());

  function rows(content: SupportTicket[], totalPages = 1): Page<SupportTicket> {
    return { content, totalElements: content.length, totalPages, number: 0 };
  }

  async function render(component: Type<unknown>, query = {}, state: unknown = null) {
    TestBed.configureTestingModule({
      imports: [component],
      providers: [
        provideRouter([]),
        { provide: SupportService, useValue: api },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ id: '5' }),
              queryParamMap: convertToParamMap(query),
            },
          },
        },
      ],
    });
    vi.spyOn(TestBed.inject(Location), 'getState').mockReturnValue(state);
    fixture = TestBed.createComponent(component);
    page = fixture.nativeElement;
    await settle();
  }

  async function settle() {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const button = (text: string) =>
    [...page.querySelectorAll('button')].find((b) => b.textContent?.includes(text));
  const alertText = () => page.querySelector('[role="alert"]')?.textContent ?? '';
  const field = (name: string) => page.querySelector<HTMLInputElement>(`[name="${name}"]`)!;

  async function click(text: string) {
    button(text)!.click();
    await settle();
  }

  async function set(name: string, value: string) {
    const control = field(name);
    control.value = value;
    control.dispatchEvent(new Event(control.tagName === 'SELECT' ? 'change' : 'input'));
    await settle();
  }

  async function check(name: string) {
    field(name).click();
    await settle();
  }

  async function submitFormOf(name: string) {
    field(name).closest('form')!.dispatchEvent(new Event('submit'));
    await settle();
  }

  describe('lista', () => {
    it('muestra la carga y después los tickets con enlace a su detalle', async () => {
      const response = new Subject<Page<SupportTicket>>();
      api.tickets.mockReturnValue(response);
      await render(TicketListComponent);
      expect(page.textContent).toContain('Cargando solicitudes…');

      response.next(rows([TICKET]));
      await settle();

      expect(page.textContent).not.toContain('Cargando solicitudes…');
      expect(page.textContent).toContain('1 solicitudes registradas');
      const link = [...page.querySelectorAll('a')].find((a) => a.textContent === 'Cobro duplicado');
      expect(link!.getAttribute('href')).toBe('/soporte/tickets/5');
    });

    it('avisa cuando no hay solicitudes', async () => {
      api.tickets.mockReturnValue(of(rows([], 0)));
      await render(TicketListComponent);

      expect(page.textContent).toContain('No hay solicitudes para mostrar.');
      expect(page.textContent).toContain('Página 1 de 1');
      expect(button('Siguiente')!.disabled).toBe(true);
    });

    it('un fallo no se presenta como lista vacía y se puede reintentar', async () => {
      api.tickets.mockReturnValueOnce(fails('Sin servicio'));
      await render(TicketListComponent);
      expect(alertText()).toContain('Sin servicio');
      expect(page.textContent).not.toContain('No hay solicitudes para mostrar.');

      await click('Actualizar');

      expect(alertText()).toBe('');
      expect(page.textContent).toContain('Cobro duplicado');
    });

    it('cambia de página sin pasarse de la última', async () => {
      api.tickets.mockReturnValue(of(rows([TICKET], 2)));
      await render(TicketListComponent);
      expect(button('Anterior')!.disabled).toBe(true);
      await click('Siguiente');

      expect(api.tickets.mock.lastCall![0]).toBe(1);
      expect(button('Siguiente')!.disabled).toBe(true);
      await click('Anterior');
      expect(api.tickets.mock.lastCall![0]).toBe(0);
    });

    it('el cliente no ve los filtros ni el nombre del solicitante', async () => {
      await render(TicketListComponent);

      expect(page.querySelector('.filters')).toBeNull();
      expect(page.textContent).not.toContain('Usuario Prueba');
    });

    it('en administración filtra desde la primera página', async () => {
      api.admin = true;
      api.tickets.mockReturnValue(of(rows([TICKET], 3)));
      await render(TicketListComponent, { complaints: 'true' });
      expect(api.tickets.mock.lastCall![1]).toMatchObject({ complaints: 'true' });
      expect(page.textContent).toContain('Usuario Prueba');
      await click('Siguiente');

      const status = page.querySelectorAll<HTMLSelectElement>('.filters select')[2];
      status.value = 'RESUELTO';
      status.dispatchEvent(new Event('change'));
      await settle();

      expect(api.tickets).toHaveBeenLastCalledWith(
        0,
        expect.objectContaining({ status: 'RESUELTO', complaints: 'true' }),
      );
    });
  });

  describe('detalle', () => {
    const withTicket = (extra: Partial<SupportTicket>) =>
      api.ticket.mockReturnValue(of({ ...TICKET, ...extra }));

    it('muestra la carga y después el ticket de la dirección', async () => {
      const response = new Subject<SupportTicket>();
      api.ticket.mockReturnValue(response);
      await render(TicketDetailComponent);
      expect(page.textContent).toContain('Cargando detalle…');

      response.next(TICKET);
      await settle();

      expect(api.ticket).toHaveBeenCalledWith(5);
      expect(page.querySelector('h1')!.textContent).toBe('Cobro duplicado');
      expect(page.textContent).toContain('Todavía no hay respuestas.');
      expect(page.textContent).toContain('No hay archivos adjuntos.');
    });

    it('si falla, muestra el error y deja de indicar que está cargando', async () => {
      api.ticket.mockReturnValue(fails('Ticket no encontrado'));
      await render(TicketDetailComponent);

      expect(alertText()).toContain('Ticket no encontrado');
      expect(page.textContent).not.toContain('Cargando detalle…');
    });

    it('conserva el aviso de evidencia no adjuntada al llegar desde el formulario', async () => {
      await render(TicketDetailComponent, {}, { uploadError: 'La evidencia no se adjuntó' });

      expect(alertText()).toContain('La evidencia no se adjuntó');
      expect(page.querySelector('h1')!.textContent).toBe('Cobro duplicado');
    });

    it('muestra las referencias vinculadas, la conversación y el historial', async () => {
      withTicket({
        bookingId: 1,
        bookingCode: 'BKG-1',
        eventId: 2,
        eventTitle: 'Taller',
        sessionBookingId: 3,
        sessionBookingCode: 'SES-3',
        sessionTitle: 'Sesión',
        transactionId: 4,
        complaintReference: 'REC-1',
        responses: [
          {
            id: 1,
            sender: 'Soporte',
            senderId: 9,
            message: 'Lo revisamos',
            internal: false,
            createdAt: '2026-12-02T10:00:00Z',
          },
        ],
        history: [
          {
            id: 1,
            actor: 'Soporte',
            action: 'ESTADO',
            detail: 'En revisión',
            createdAt: '2026-12-02T10:00:00Z',
          },
        ],
      });
      await render(TicketDetailComponent);

      for (const text of [
        'BKG-1',
        'Taller',
        'SES-3',
        'Pago #4',
        'REC-1',
        'Lo revisamos',
        'ESTADO',
      ]) {
        expect(page.textContent).toContain(text);
      }
    });

    it('envía la respuesta, limpia el campo y vuelve a cargar', async () => {
      await render(TicketDetailComponent);
      expect(button('Enviar respuesta')!.disabled).toBe(true);
      await set('message', 'Adjunto el recibo');
      await submitFormOf('message');

      expect(api.respond).toHaveBeenCalledExactlyOnceWith(5, {
        message: 'Adjunto el recibo',
        internal: false,
        requestInformation: false,
      });
      expect(field('message').value).toBe('');
      expect(api.ticket).toHaveBeenCalledTimes(2);
    });

    it('si la respuesta falla, conserva lo escrito', async () => {
      api.respond.mockReturnValue(fails('No enviado'));
      await render(TicketDetailComponent);
      await set('message', 'Adjunto el recibo');
      await submitFormOf('message');

      expect(alertText()).toContain('No enviado');
      expect(field('message').value).toBe('Adjunto el recibo');
      expect(button('Enviar respuesta')!.disabled).toBe(false);
    });

    it('bloquea el envío mientras hay una respuesta en curso', async () => {
      api.respond.mockReturnValue(NEVER);
      await render(TicketDetailComponent);
      await set('message', 'Hola');
      await submitFormOf('message');

      expect(button('Enviar respuesta')!.disabled).toBe(true);
    });

    it('el cliente no ve las herramientas ni el correo de administración', async () => {
      await render(TicketDetailComponent);

      expect(field('internal')).toBeNull();
      expect(field('status')).toBeNull();
      expect(field('priority')).toBeNull();
      expect(page.textContent).not.toContain('usuario@example.com');
    });

    it.each(['RESUELTO', 'CERRADO'])('un ticket %s solo permite reabrirlo', async (status) => {
      withTicket({ status });
      await render(TicketDetailComponent);
      expect(field('message')).toBeNull();
      expect(page.querySelector('input[type="file"]')).toBeNull();
      await set('reason', 'Sigue igual');
      await submitFormOf('reason');

      expect(api.reopen).toHaveBeenCalledExactlyOnceWith(5, 'Sigue igual');
    });

    it('enlaza al reembolso asociado o a crear uno', async () => {
      withTicket({ category: 'REEMBOLSOS', refundRequestId: 8 });
      await render(TicketDetailComponent);
      expect(page.querySelector('a.button')!.getAttribute('href')).toBe(
        '/soporte/reembolsos?solicitud=8',
      );

      TestBed.resetTestingModule();
      withTicket({ category: 'REEMBOLSOS', refundRequestId: null });
      await render(TicketDetailComponent);
      expect(page.querySelector('a.button')!.getAttribute('href')).toBe(
        '/soporte/reembolsos/nuevo?ticketId=5',
      );
    });

    describe('en administración', () => {
      beforeEach(() => (api.admin = true));

      it('envía una nota como interna', async () => {
        await render(TicketDetailComponent);
        await check('internal');
        await set('message', 'Revisar con pagos');
        expect(button('Enviar nota')).toBeDefined();
        await submitFormOf('message');

        expect(api.respond.mock.calls[0][1]).toMatchObject({ internal: true });
      });

      it('distingue las notas internas en la conversación', async () => {
        const response = { sender: 'Soporte', senderId: 9, createdAt: '2026-12-02T10:00:00Z' };
        withTicket({
          responses: [
            { ...response, id: 1, message: 'Pública', internal: false },
            { ...response, id: 2, message: 'Privada', internal: true },
          ],
        });
        await render(TicketDetailComponent);

        const internal = page.querySelectorAll('.message.internal');
        expect(internal).toHaveLength(1);
        expect(internal[0].textContent).toContain('Privada');
        expect(internal[0].textContent).toContain('Nota interna');
      });

      it.each([
        ['PENDIENTE', ['EN_REVISION']],
        ['ASIGNADO', ['EN_REVISION', 'ESPERANDO_USUARIO']],
        ['EN_REVISION', ['ESPERANDO_USUARIO', 'RESUELTO']],
        ['ESPERANDO_USUARIO', ['EN_REVISION']],
        ['RESUELTO', ['CERRADO']],
        ['CERRADO', []],
        ['REABIERTO', ['EN_REVISION', 'ESPERANDO_USUARIO']],
      ])('desde %s solo ofrece los estados siguientes', async (status, expected) => {
        withTicket({ status });
        await render(TicketDetailComponent);

        const options = [...page.querySelectorAll<HTMLOptionElement>('[name="status"] option')];
        expect(options.map((o) => o.value).filter(Boolean)).toEqual(expected);
      });

      it('cambia el estado y la prioridad con su motivo', async () => {
        await render(TicketDetailComponent);
        await set('status', 'RESUELTO');
        await set('reason', 'Devuelto');
        await submitFormOf('status');
        expect(api.patchTicket).toHaveBeenLastCalledWith(5, 'status', {
          status: 'RESUELTO',
          reason: 'Devuelto',
        });

        await set('priority', 'BAJA');
        await set('priorityReason', 'Ya no urge');
        await submitFormOf('priority');
        expect(api.patchTicket).toHaveBeenLastCalledWith(5, 'priority', {
          priority: 'BAJA',
          reason: 'Ya no urge',
        });
      });

      it('consulta los puntos del solicitante, por páginas, y avisa si falla', async () => {
        withTicket({ category: 'REWARDS' });
        api.rewards.mockReturnValueOnce(fails('x'));
        await render(TicketDetailComponent);
        await click('Consultar movimientos');
        expect(alertText()).toContain('No pudimos consultar los movimientos');

        api.rewards.mockImplementation((_: number, number: number) =>
          of({ balance: 40, movements: { content: [], totalElements: 0, totalPages: 2, number } }),
        );
        await click('Consultar movimientos');
        expect(page.textContent).toContain('40 puntos');
        expect(page.textContent).toContain('No hay movimientos registrados.');

        await click('Siguiente');
        expect(api.rewards).toHaveBeenLastCalledWith(5, 1);
        expect(button('Siguiente')!.disabled).toBe(true);
      });
    });

    describe('evidencias', () => {
      async function attach(size: number) {
        const file = new File(['x'], 'recibo.pdf');
        Object.defineProperty(file, 'size', { value: size });
        const input = page.querySelector<HTMLInputElement>('input[type="file"]')!;
        Object.defineProperty(input, 'files', { value: [file], configurable: true });
        input.dispatchEvent(new Event('change'));
        await settle();
        return file;
      }

      it('sube hasta 5 MB y rechaza lo que pase', async () => {
        await render(TicketDetailComponent);
        await attach(5 * 1024 * 1024 + 1);
        expect(alertText()).toContain('Máximo 5 MB');
        expect(api.upload).not.toHaveBeenCalled();

        const file = await attach(5 * 1024 * 1024);
        expect(api.upload).toHaveBeenCalledExactlyOnceWith(5, file);
        expect(alertText()).toBe('');
      });

      it('descarga con el nombre original y avisa si falla', async () => {
        withTicket({
          attachments: [
            { id: 9, fileName: 'recibo.pdf', contentType: 'application/pdf', createdAt: '' },
          ],
        });
        const createObjectURL = vi.fn(() => 'blob:prueba');
        vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }));
        let downloaded = '';
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
          this: HTMLAnchorElement,
        ) {
          downloaded = this.download;
        });
        api.download.mockReturnValueOnce(of(new Blob(['x'])));
        await render(TicketDetailComponent);
        await click('recibo.pdf');
        expect(api.download).toHaveBeenCalledWith(9);
        expect(downloaded).toBe('recibo.pdf');

        api.download.mockReturnValueOnce(fails('Archivo no disponible'));
        await click('recibo.pdf');
        expect(alertText()).toContain('Archivo no disponible');
      });
    });
  });
});
