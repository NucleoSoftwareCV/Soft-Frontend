import { specialtyLabel } from '../../utils/specialty-label.util';
import { EventRatingComponent } from '../event-rating/event-rating.component';
import { EventTravelComponent } from '../event-travel/event-travel.component';
import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { EventCardResponse, EventModality } from '../../models/evento.model';
import { CampaniaBadgeComponent } from '../campania-badge/campania-badge.component';
import { BookingIndicatorComponent } from '../booking-indicator/booking-indicator.component';
import { resolveAssetUrl } from '../../utils/asset-url.util';
import { categoryIcon } from '../../utils/category-icon.util';
import { formatDisplayPrice, isFreePrice } from '../../utils/moneda.util';

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=900&auto=format&fit=crop&q=85';

@Component({
  selector: 'app-evento-card',
  standalone: true,
  imports: [EventRatingComponent, RouterLink, CampaniaBadgeComponent, EventTravelComponent, BookingIndicatorComponent],
  templateUrl: './evento-card.component.html',
  styleUrl: './evento-card.component.css',
})
export class EventoCardComponent {
  readonly specialtyLabel = specialtyLabel;
  readonly evento = input.required<EventCardResponse>();

  assetUrl(url: string | null | undefined): string {
    return resolveAssetUrl(url) || FALLBACK_IMAGE;
  }

  categoryEmoji(name: string | null): string {
    return categoryIcon(name);
  }

  isOnline(): boolean {
    return this.evento().modality === EventModality.ONLINE;
  }

  formatDate(value: string | null): string {
    if (!value) return 'Fecha por confirmar';
    return new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima',
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(value));
  }

  formatPrice(): string {
    const item = this.evento();
    if (isFreePrice(item.priceFrom)) return 'Gratis';
    return formatDisplayPrice(item.priceFrom, item.currency);
  }
}
