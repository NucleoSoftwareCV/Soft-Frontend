import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import { CheckoutRequest, CheckoutService, PaymentProcessRequest } from './checkout.service';

const BASE = `${environment.apiUrl}/payments/checkout`;

describe('CheckoutService', () => {
  let service: CheckoutService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CheckoutService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  /** Comprueba la petición enviada y que quien llama recibe la respuesta. */
  function check(call: Observable<unknown>, method: string, url: string, body: unknown): void {
    const next = vi.fn();
    call.subscribe(next);
    const request = http.expectOne(url);
    expect(request.request.method).toBe(method);
    expect(request.request.body).toEqual(body);
    const response = { recibido: true };
    request.flush(response);
    expect(next).toHaveBeenCalledExactlyOnceWith(response);
  }

  it('crea el pedido con sus asistentes', () => {
    const order: CheckoutRequest = {
      items: [
        {
          referenceId: 7,
          itemType: 'EVENTO',
          quantity: 1,
          attendees: [{ name: 'Ana', lastName: 'Prueba', email: 'ana@example.com' }],
        },
      ],
    };

    check(service.createOrder(order), 'POST', `${BASE}/orders`, order);
  });

  it('paga el pedido indicado con los datos recibidos', () => {
    const payment: PaymentProcessRequest = {
      method: 'YAPE',
      yapePhoneNumber: '900000000',
      yapeOtp: '000000',
    };

    check(service.processPayment('ORD-1', payment), 'POST', `${BASE}/orders/ORD-1/pay`, payment);
  });

  it('pide el comprobante del pedido', () => {
    check(service.getDigitalReceipt('ORD-1'), 'GET', `${BASE}/receipts/ORD-1`, null);
  });

  it('pide las reservas de la cuenta', () => {
    check(service.getMyBookings(), 'GET', `${BASE}/bookings/me`, null);
  });

  it('cancela solo la reserva indicada, aunque el código tenga caracteres especiales', () => {
    check(service.cancelMyBooking('BKG/1 a'), 'POST', `${BASE}/bookings/me/BKG%2F1%20a/cancel`, {});
  });

  it('un pago fallido llega como error y no se reintenta solo', () => {
    const next = vi.fn();
    const error = vi.fn();
    service.processPayment('ORD-1', { method: 'TARJETA' }).subscribe({ next, error });

    http
      .expectOne(`${BASE}/orders/ORD-1/pay`)
      .flush({ detail: 'Error' }, { status: 502, statusText: 'Bad Gateway' });

    expect(next).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledTimes(1);
    http.expectNone(`${BASE}/orders/ORD-1/pay`);
  });
});
