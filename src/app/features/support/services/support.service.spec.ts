import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Observable } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { supportError, SupportService } from './support.service';

const BASE = `${environment.apiUrl}/support`;

describe('SupportService', () => {
  const router = { url: '/soporte' };
  let service: SupportService;
  let http: HttpTestingController;

  beforeEach(() => {
    router.url = '/soporte';
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Router, useValue: router },
      ],
    });
    service = TestBed.inject(SupportService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function send(call: Observable<unknown>, method: string, path: string): TestRequest {
    call.subscribe();
    const request = http.expectOne((r) => r.url === BASE + path);
    expect(request.request.method).toBe(method);
    return request;
  }

  describe('según la pantalla', () => {
    it.each([
      ['/soporte/tickets', '/soporte', '/tickets/my', '/tickets/5', '/refunds/my', '/refunds/5'],
      [
        '/admin/soporte/tickets',
        '/admin/soporte',
        '/admin/tickets',
        '/admin/tickets/5',
        '/admin/refunds',
        '/admin/refunds/5',
      ],
    ])('en %s consulta sus propias direcciones', (url, root, tickets, ticket, refunds, refund) => {
      router.url = url;

      expect(service.root).toBe(root);
      send(service.tickets(), 'GET', tickets);
      send(service.ticket(5), 'GET', ticket);
      send(service.refunds(), 'GET', refunds);
      send(service.refund(5), 'GET', refund);
      const reply = send(service.respond(5, { message: 'Hola' }), 'POST', `${ticket}/responses`);
      expect(reply.request.body).toEqual({ message: 'Hola' });
    });
  });

  it('envía la página y solo los filtros con valor', () => {
    const request = send(
      service.tickets(2, { status: 'PENDIENTE', category: '' }),
      'GET',
      '/tickets/my',
    );

    expect(request.request.params.toString()).toBe('page=2&status=PENDIENTE');
    expect(send(service.refunds(3), 'GET', '/refunds/my').request.params.get('page')).toBe('3');
  });

  it('envía las acciones del cliente', () => {
    const body = { subject: 'Ayuda' };

    expect(send(service.create(body), 'POST', '/tickets').request.body).toEqual(body);
    expect(send(service.createRefund(body), 'POST', '/refunds').request.body).toEqual(body);
    expect(send(service.reopen(5, 'Sigue'), 'POST', '/tickets/5/reopen').request.body).toEqual({
      reason: 'Sigue',
    });
    send(service.references(), 'GET', '/references/my');
    send(service.operations(), 'GET', '/operations/my');
  });

  it('envía las acciones de administración', () => {
    const body = { status: 'RESUELTO' };

    expect(
      send(service.patchTicket(5, 'status', body), 'PATCH', '/admin/tickets/5/status').request.body,
    ).toEqual(body);
    expect(
      send(service.refundAction(5, 'approve'), 'PATCH', '/admin/refunds/5/approve').request.body,
    ).toEqual({});
    expect(
      send(service.rewards(5, 1), 'GET', '/admin/tickets/5/rewards').request.params.get('page'),
    ).toBe('1');
    send(service.dashboard(), 'GET', '/admin/dashboard');
  });

  it('sube el archivo como formulario y lo descarga como binario', () => {
    const file = new File(['x'], 'evidencia.pdf');

    const upload = send(service.upload(5, file), 'POST', '/tickets/5/attachments');
    expect((upload.request.body as FormData).get('file')).toEqual(file);
    expect(send(service.download(9), 'GET', '/attachments/9').request.responseType).toBe('blob');
  });
});

describe('supportError', () => {
  it.each([
    ['el detalle', { error: { detail: 'Detalle', message: 'Mensaje' } }, 'Detalle'],
    ['el mensaje si no hay detalle', { error: { message: 'Mensaje' } }, 'Mensaje'],
    ['un aviso general sin conexión', { status: 0 }, 'No se pudo completar la operación'],
    ['un aviso general sin error', undefined, 'No se pudo completar la operación'],
  ])('muestra %s', (_, error, expected) => {
    expect(supportError(error)).toContain(expected);
  });
});
