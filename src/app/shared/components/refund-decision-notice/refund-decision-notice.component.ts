import { isPlatformBrowser } from '@angular/common';
import {
  Component,
  ElementRef,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { NoticeTurnService } from '../../../services/notice-turn.service';
import { NotificationsService } from '../../../services/notifications.service';
import { AppNotification } from '../../models/notification.model';

@Component({
  selector: 'app-refund-decision-notice',
  standalone: true,
  imports: [RouterLink],
  template: `
    <dialog #dialog aria-labelledby="refund-notice-title" (close)="onClosed()">
      <h2 id="refund-notice-title">Novedades de tus reembolsos</h2>
      <ul>
        @for (item of items(); track item.id) {
          <li>
            <strong>{{ item.title }} · {{ item.eventTitle }}</strong>
            <p>{{ item.message }}</p>
            <a
              routerLink="/soporte/reembolsos"
              [queryParams]="{ solicitud: item.bookingCode }"
              (click)="open(item)"
              >Ver reembolso</a
            >
          </li>
        }
      </ul>
      <button type="button" (click)="dialog.close()">Cerrar</button>
    </dialog>
  `,
  styles: [
    `
      dialog {
        width: min(34rem, calc(100% - 2rem));
        max-height: 85dvh;
        margin: auto; /* styles.css pone margin: 0 a todo y anula el centrado nativo */
        overflow-y: auto;
        padding: 1.25rem;
        border: 1px solid var(--line, #ddd);
        border-radius: 12px;
      }
      dialog::backdrop {
        background: rgb(0 0 0 / 45%);
      }
      h2 {
        margin-bottom: 0.75rem;
      }
      li p {
        margin: 0.25rem 0;
      }
      li + li {
        margin-top: 1rem;
      }
      a {
        text-decoration: underline;
      }
      button {
        display: block;
        min-height: 44px;
        margin: 1rem 0 0 auto;
        padding: 0 1.25rem;
        border: 0;
        border-radius: 999px;
        background: #004e59;
        color: #fff;
        font-weight: 600;
        cursor: pointer;
      }
      button:focus-visible {
        outline: 2px solid #004e59;
        outline-offset: 2px;
      }
    `,
  ],
})
export class RefundDecisionNoticeComponent {
  private readonly auth = inject(AuthService);
  private readonly notifications = inject(NotificationsService);
  private readonly turn = inject(NoticeTurnService);
  private readonly customerId = computed(() => {
    const user = this.auth.currentUser();
    return user?.roles?.includes('USER') ? user.id : null;
  });
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');
  readonly items = signal<AppNotification[]>([]);

  constructor() {
    effect((onCleanup) => {
      const dialog = this.dialog()?.nativeElement;
      const customerId = this.customerId();
      if (!this.browser || !dialog) return;
      if (dialog.open) dialog.close();
      this.items.set([]);
      this.turn.refundOpen.set(false);
      if (customerId === null) return;

      const request = this.notifications.unreadRefundDecisions().subscribe({
        next: ({ content }) => this.items.set(content),
        error: () => this.items.set([]),
      });
      onCleanup(() => request.unsubscribe());
    });

    // Se abre cuando no queda ningún aviso de reservas canceladas por leer.
    effect(() => {
      const dialog = this.dialog()?.nativeElement;
      if (!this.items().length || this.turn.cancellations().length || !dialog || dialog.open) return;
      dialog.showModal();
      this.turn.refundOpen.set(true);
    });
  }

  onClosed(): void {
    // El evento close llega con retraso: se ignora si el aviso ya se volvió a abrir.
    if (this.dialog()?.nativeElement.open) return;
    this.items.set([]);
    this.turn.refundOpen.set(false);
  }

  open(item: AppNotification): void {
    this.notifications.markRead(item.id).subscribe({ error: () => {} });
    this.dialog()?.nativeElement.close();
  }
}
