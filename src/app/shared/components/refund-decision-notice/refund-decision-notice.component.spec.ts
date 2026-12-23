import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { CheckoutService } from '../../../services/checkout.service';
import { NotificationsService } from '../../../services/notifications.service';
import { BookingCancellationNoticeComponent } from '../booking-cancellation-notice/booking-cancellation-notice.component';
import { RefundDecisionNoticeComponent } from './refund-decision-notice.component';

@Component({
  imports: [BookingCancellationNoticeComponent, RefundDecisionNoticeComponent],
  template: `<app-booking-cancellation-notice /><app-refund-decision-notice />`,
})
class HostComponent {}

describe('avisos de cancelación y de reembolso', () => {
  let bookings: Subject<any>;
  let refunds: Subject<any>;
  let fixture: ComponentFixture<HostComponent>;
  const currentUser = signal<any>(null);
  const cancelled = [{
    code: 'EVT', status: 'CANCELADA', cancellationCause: 'EVENTO_CANCELADO', totalAmount: 50,
    eventTitle: 'Yoga', occurrenceStartsAt: '2026-11-02T17:00:00Z', cancelledAt: new Date().toISOString(),
  }];
  const decisions = {
    content: [{ id: 1, title: 'Reembolso aprobado', eventTitle: 'Yoga', message: '', bookingCode: 'EVT' }],
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} });
    bookings = new Subject();
    refunds = new Subject();
    currentUser.set({ id: 7, roles: ['USER'] });
    TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { currentUser } },
        { provide: CheckoutService, useValue: { getMyBookings: () => bookings } },
        { provide: NotificationsService, useValue: { unreadRefundDecisions: () => refunds } },
      ],
    });
    fixture = TestBed.createComponent(HostComponent);
    // jsdom no implementa los métodos de <dialog>.
    const dialog = refundDialog();
    dialog.showModal = () => dialog.setAttribute('open', '');
    dialog.close = () => {
      dialog.removeAttribute('open');
      dialog.dispatchEvent(new Event('close'));
    };
    fixture.detectChanges();
    vi.advanceTimersByTime(0);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const refundDialog = (): HTMLDialogElement => fixture.nativeElement.querySelector('dialog');
  const refundIsOpen = () => refundDialog().hasAttribute('open');
  const cancellation = () => fixture.nativeElement.querySelector('[role="alertdialog"]');
  const emit = (source: Subject<any>, value: unknown) => {
    source.next(value);
    fixture.detectChanges();
  };

  it('muestra el de reembolso al cerrar el de cancelación', () => {
    emit(bookings, cancelled);
    emit(refunds, decisions);
    expect(cancellation()).toBeTruthy();
    expect(refundIsOpen()).toBe(false);

    fixture.nativeElement.querySelector('.notice__button--primary').click();
    fixture.detectChanges();
    expect(cancellation()).toBeNull();
    expect(refundIsOpen()).toBe(true);
  });

  it('muestra el de cancelación al cerrar el de reembolso si este llegó primero', () => {
    emit(refunds, decisions);
    emit(bookings, cancelled);
    expect(refundIsOpen()).toBe(true);
    expect(cancellation()).toBeNull();

    refundDialog().close();
    fixture.detectChanges();
    expect(refundIsOpen()).toBe(false);
    expect(cancellation()).toBeTruthy();
  });

  it('abre el de reembolso si no hay cancelaciones y no lo reabre al cerrarlo', () => {
    emit(refunds, decisions);
    expect(refundIsOpen()).toBe(true);
    refundDialog().close();
    emit(bookings, []);
    expect(refundIsOpen()).toBe(false);
  });
});
