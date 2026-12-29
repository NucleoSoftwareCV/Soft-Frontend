import { Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { NEVER, of, Subject, throwError } from 'rxjs';

import { Operation, SupportReference } from './models/support.model';
import { RefundFormComponent } from './refund-form.component';
import { SupportService } from './services/support.service';
import { TicketFormComponent } from './ticket-form.component';

const fails = (detail: string) => throwError(() => ({ error: { detail } }));

const PAYMENT: Operation = {
  id: 3,
  orderCode: 'ORD-3',
  amount: 100,
  currency: 'PEN',
  eligibleAmount: 60,
};
const EVENT: SupportReference = {
  key: 'EVENT-1',
  kind: 'EVENT',
  bookingId: 11,
  sessionBookingId: null,
  eventId: 21,
  title: 'Taller de yoga',
  code: 'BKG-1',
  startsAt: '2027-01-01T15:00:00Z',
  status: 'CONFIRMADA',
};
const SESSION: SupportReference = {
  ...EVENT,
  key: 'SESSION-1',
  kind: 'SESSION',
  bookingId: null,
  sessionBookingId: 12,
  eventId: null,
  title: 'Sesión individual',
};

describe('formularios de soporte', () => {
  const api = {
    references: vi.fn(),
    operations: vi.fn(),
    create: vi.fn(),
    createRefund: vi.fn(),
    upload: vi.fn(),
  };
  let navigate: ReturnType<typeof vi.spyOn>;
  let page: HTMLElement;
  let fixture: ComponentFixture<unknown>;

  beforeEach(() => {
    Object.values(api).forEach((method) => method.mockReset());
    api.references.mockReturnValue(of([EVENT, SESSION]));
    api.operations.mockReturnValue(of([PAYMENT]));
    api.create.mockReturnValue(of({ id: 5 }));
    api.createRefund.mockReturnValue(of({ id: 8, ticketId: 5 }));
    api.upload.mockReturnValue(of({}));
  });

  async function render(component: Type<unknown>, query: Record<string, string> = {}) {
    TestBed.configureTestingModule({
      imports: [component],
      providers: [
        provideRouter([]),
        { provide: SupportService, useValue: api },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap(query) } },
        },
      ],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(component);
    page = fixture.nativeElement;
    await settle();
  }

  async function settle() {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const field = <T extends HTMLElement>(name: string) => page.querySelector<T>(`[name="${name}"]`)!;
  const alertText = () => page.querySelector('[role="alert"]')?.textContent ?? '';
  const submitButton = () => page.querySelector<HTMLButtonElement>('form button:last-of-type')!;

  async function type(name: string, value: string) {
    const control = field<HTMLInputElement>(name);
    control.value = value;
    control.dispatchEvent(new Event('input'));
    await settle();
  }

  async function select(name: string, text: string) {
    const control = field<HTMLSelectElement>(name);
    const option = [...control.options].find((o) => o.textContent?.includes(text))!;
    control.value = option.value;
    control.dispatchEvent(new Event('change'));
    await settle();
  }

  async function attach(size: number) {
    const file = new File(['x'], 'evidencia.pdf');
    Object.defineProperty(file, 'size', { value: size });
    const input = page.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, 'files', { value: [file] });
    input.dispatchEvent(new Event('change'));
    await settle();
    return file;
  }

  async function submit() {
    page.querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle();
  }

  const MB = 1024 * 1024;

  describe('nuevo ticket', () => {
    const fill = async () => {
      await type('subject', 'No me llega el correo');
      await type('description', 'Reservé ayer');
    };

    it('muestra la carga y después las reservas agrupadas', async () => {
      const references = new Subject<SupportReference[]>();
      api.references.mockReturnValue(references);
      await render(TicketFormComponent);
      expect(field('reference').textContent).toContain('Cargando tus reservas…');
      expect(field<HTMLSelectElement>('reference').disabled).toBe(true);

      references.next([EVENT, SESSION]);
      await settle();

      expect(field<HTMLSelectElement>('reference').disabled).toBe(false);
      const [events, sessions] = page.querySelectorAll('optgroup');
      expect(events.textContent).toContain('Taller de yoga');
      expect(sessions.textContent).toContain('Sesión individual');
    });

    it('avisa si la cuenta no tiene reservas', async () => {
      api.references.mockReturnValue(of([]));
      await render(TicketFormComponent);

      expect(page.textContent).toContain('Todavía no tienes reservas');
    });

    it('permite volver a cargar las reservas si fallan', async () => {
      api.references.mockReturnValueOnce(fails('Sin servicio'));
      await render(TicketFormComponent);
      expect(alertText()).toContain('No se pudieron cargar tus reservas. Sin servicio');
      expect(page.textContent).not.toContain('Todavía no tienes reservas');

      [...page.querySelectorAll('button')]
        .find((b) => b.textContent?.includes('Volver a cargar'))!
        .click();
      await settle();

      expect(alertText()).toBe('');
      expect(page.textContent).toContain('Taller de yoga');
    });

    it('deja enviar el ticket aunque fallen los pagos', async () => {
      api.operations.mockReturnValue(fails('x'));
      await render(TicketFormComponent);
      await fill();

      expect(page.textContent).toContain('Puedes enviar el ticket sin vincular un pago');
      expect(submitButton().disabled).toBe(false);
    });

    it('usa la categoría de la dirección, ignora una desconocida y desvía los reembolsos', async () => {
      await render(TicketFormComponent, { category: 'PAGOS' });
      expect(field<HTMLSelectElement>('category').value).toBe('PAGOS');

      TestBed.resetTestingModule();
      await render(TicketFormComponent, { category: 'INVENTADA' });
      expect(field<HTMLSelectElement>('category').value).toBe('OTROS');

      TestBed.resetTestingModule();
      api.references.mockClear();
      await render(TicketFormComponent, { category: 'REEMBOLSOS' });
      expect(navigate).toHaveBeenCalledWith(['/soporte/reembolsos/nuevo'], { replaceUrl: true });
      expect(api.references).not.toHaveBeenCalled();
    });

    it('envía el ticket con la reserva y el pago elegidos, y abre su detalle', async () => {
      await render(TicketFormComponent);
      expect(submitButton().disabled).toBe(true);
      await fill();
      await select('reference', 'Taller de yoga');
      await select('payment', 'ORD-3');
      await submit();

      expect(api.create).toHaveBeenCalledExactlyOnceWith({
        category: 'OTROS',
        priority: 'MEDIA',
        subject: 'No me llega el correo',
        description: 'Reservé ayer',
        bookingId: 11,
        eventId: 21,
        sessionBookingId: null,
        transactionId: 3,
        complaintReference: '',
      });
      expect(navigate).toHaveBeenCalledWith(['/soporte/tickets', 5]);
    });

    it('al cambiar de reserva no arrastra los datos de la anterior', async () => {
      await render(TicketFormComponent);
      await fill();
      await select('reference', 'Taller de yoga');
      await select('reference', 'Sesión individual');
      await submit();

      expect(api.create.mock.calls[0][0]).toMatchObject({
        bookingId: null,
        eventId: null,
        sessionBookingId: 12,
      });
    });

    it('no envía un asunto con solo espacios ni dos veces el mismo ticket', async () => {
      api.create.mockReturnValue(NEVER);
      await render(TicketFormComponent);
      await type('subject', '   ');
      await type('description', 'Reservé ayer');
      await submit();
      expect(api.create).not.toHaveBeenCalled();

      await fill();
      await submit();
      await submit();
      expect(api.create).toHaveBeenCalledTimes(1);
      expect(submitButton().textContent).toContain('Registrando…');
    });

    it('muestra el error del servidor y permite reintentar', async () => {
      api.create.mockReturnValue(fails('Asunto no válido'));
      await render(TicketFormComponent);
      await fill();
      await submit();

      expect(alertText()).toContain('Asunto no válido');
      expect(submitButton().disabled).toBe(false);
      expect(navigate).not.toHaveBeenCalled();
    });

    it('acepta una evidencia de 5 MB justos y la sube al ticket creado', async () => {
      await render(TicketFormComponent);
      await fill();
      const file = await attach(5 * MB);
      await submit();

      expect(api.upload).toHaveBeenCalledExactlyOnceWith(5, file);
      expect(navigate).toHaveBeenCalledWith(['/soporte/tickets', 5]);
    });

    it('rechaza una evidencia de más de 5 MB antes de crear el ticket', async () => {
      await render(TicketFormComponent);
      await fill();
      await attach(5 * MB + 1);
      await submit();

      expect(alertText()).toContain('El archivo supera los 5 MB');
      expect(api.create).not.toHaveBeenCalled();
    });

    it('si solo falla la evidencia, abre el ticket creado y lo explica', async () => {
      api.upload.mockReturnValue(fails('Formato no admitido'));
      await render(TicketFormComponent);
      await fill();
      await attach(10);
      await submit();

      expect(navigate).toHaveBeenCalledWith(['/soporte/tickets', 5], {
        state: {
          uploadError: 'El ticket fue creado, pero la evidencia no se adjuntó: Formato no admitido',
        },
      });
    });
  });

  describe('solicitud de reembolso', () => {
    const fill = async () => {
      await select('transaction', 'ORD-3');
      await select('reason', 'Evento cancelado');
      await type('description', 'Se canceló el taller');
    };

    it('muestra la carga y después solo los pagos con importe disponible', async () => {
      const operations = new Subject<Operation[]>();
      api.operations.mockReturnValue(operations);
      await render(RefundFormComponent);
      expect(page.textContent).toContain('Buscando pagos disponibles…');
      expect(page.textContent).not.toContain('no tiene pagos aprobados');

      operations.next([PAYMENT, { ...PAYMENT, id: 4, orderCode: 'ORD-4', eligibleAmount: 0 }]);
      operations.complete();
      await settle();

      expect(page.textContent).not.toContain('Buscando pagos disponibles…');
      expect(field('transaction').textContent).toContain('ORD-3');
      expect(field('transaction').textContent).not.toContain('ORD-4');
    });

    it('avisa si no hay pagos que reembolsar y no deja enviar', async () => {
      api.operations.mockReturnValue(of([]));
      await render(RefundFormComponent);

      expect(page.textContent).toContain('no tiene pagos aprobados');
      expect(field<HTMLSelectElement>('transaction').disabled).toBe(true);
      expect(submitButton().disabled).toBe(true);
    });

    it('un fallo al cargar los pagos no se presenta como «sin pagos»', async () => {
      api.operations.mockReturnValue(fails('Sin servicio'));
      await render(RefundFormComponent);

      expect(alertText()).toContain('Sin servicio');
      expect(page.textContent).not.toContain('no tiene pagos aprobados');
    });

    it('propone el importe disponible y envía la solicitud vinculada al ticket', async () => {
      await render(RefundFormComponent, { ticketId: '5' });
      expect(page.textContent).toContain('quedará vinculada a tu ticket');
      await fill();
      expect(field<HTMLInputElement>('amount').value).toBe('60');
      await submit();

      expect(api.createRefund).toHaveBeenCalledExactlyOnceWith({
        transactionId: 3,
        ticketId: 5,
        requestedAmount: 60,
        reason: 'EVENT_CANCELLED',
        description: 'Se canceló el taller',
      });
      expect(navigate).toHaveBeenCalledWith(['/soporte/reembolsos']);
    });

    it.each([
      ['0', true],
      ['0.01', false],
      ['60', false],
      ['60.01', true],
    ])('con un importe de %s, el envío bloqueado es %s', async (amount, disabled) => {
      await render(RefundFormComponent);
      await fill();
      await type('amount', amount);

      expect(submitButton().disabled).toBe(disabled);
    });

    it('no envía dos veces la misma solicitud', async () => {
      api.createRefund.mockReturnValue(NEVER);
      await render(RefundFormComponent);
      await fill();
      await submit();
      await submit();

      expect(api.createRefund).toHaveBeenCalledTimes(1);
    });

    it('muestra el error del servidor y permite reintentar', async () => {
      api.createRefund.mockReturnValue(fails('Ya existe una solicitud'));
      await render(RefundFormComponent);
      await fill();
      await submit();

      expect(alertText()).toContain('Ya existe una solicitud');
      expect(submitButton().disabled).toBe(false);
      expect(navigate).not.toHaveBeenCalled();
    });

    it('sube la evidencia al ticket del reembolso y rechaza las de más de 5 MB', async () => {
      await render(RefundFormComponent);
      await fill();
      const file = await attach(5 * MB);
      await submit();
      expect(api.upload).toHaveBeenCalledExactlyOnceWith(5, file);
      expect(navigate).toHaveBeenCalledWith(['/soporte/reembolsos']);

      TestBed.resetTestingModule();
      api.createRefund.mockClear();
      await render(RefundFormComponent);
      await fill();
      await attach(5 * MB + 1);
      await submit();
      expect(alertText()).toContain('Máximo 5 MB');
      expect(api.createRefund).not.toHaveBeenCalled();
    });

    it('si solo falla la evidencia, explica que el reembolso sí quedó registrado', async () => {
      api.upload.mockReturnValue(fails('Formato no admitido'));
      await render(RefundFormComponent);
      await fill();
      await attach(10);
      await submit();

      expect(navigate).toHaveBeenCalledWith(['/soporte/tickets', 5], {
        state: {
          uploadError:
            'Reembolso registrado. No se pudo adjuntar la evidencia: Formato no admitido',
        },
      });
    });
  });
});
