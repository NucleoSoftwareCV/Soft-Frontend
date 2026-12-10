import { LocationNoticeComponent } from '../../shared/components/event-travel/event-travel.component';
import { Component, PLATFORM_ID, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HeroComponent }              from './components/hero/hero.component';
import { CategoriesComponent }        from './components/categories/categories.component';
import { EventRowComponent, EventItem } from './components/event-row/event-row.component';
import { ProfessionalsGridComponent } from './components/professionals-grid/professionals-grid.component';
import { CommunityBannerComponent }   from './components/community-banner/community-banner.component';
import { CtaBannerComponent }         from './components/cta-banner/cta-banner.component';
import { CampaignBannerComponent }    from './components/campaign-banner/campaign-banner.component';

import { OnInit, inject } from '@angular/core';
import { EventosService } from '../../services/eventos.service';
import { HomeSectionResponse, HomeEventCardResponse} from '../../shared/models/evento.model';
import { resolveAssetUrl } from '../../shared/utils/asset-url.util';

/** La misma imagen de respaldo que usan las tarjetas de Explorar. */
const EVENT_FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=600&h=400&fit=crop&auto=format&q=80';

interface HomeSectionViewModel extends HomeSectionResponse {
  mappedEvents: EventItem[];
}

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    HeroComponent,
    LocationNoticeComponent,
    CategoriesComponent,
    EventRowComponent,
    ProfessionalsGridComponent,
    CommunityBannerComponent,
    CtaBannerComponent,
    CampaignBannerComponent,
  ],
  templateUrl: './home.component.html',
  styleUrl:    './home.component.css',
})

export class HomeComponent implements OnInit {



  private readonly eventosService =
    inject(EventosService);
  private readonly platformId = inject(PLATFORM_ID);

  readonly homeSections = signal<HomeSectionViewModel[]>([]);

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    this.eventosService.getHomeSections().subscribe({

      next: (response) => {
        this.homeSections.set(response.sections.map(section => ({
          ...section,
          mappedEvents: this.convertirEventos(section.events)
        })));
      },

      error: (error) => {
        console.error(error);
      }

    });
  }

  onOpenFilter(): void {
    window.dispatchEvent(new CustomEvent('oona:open-filter'));
  }


  convertirEventos(events: HomeEventCardResponse[]): EventItem[] {

  return events.map(event => ({

    id: event.id,
    occurrenceId: event.occurrenceId,
    modality: event.modality,

    title: event.title,

    dateLabel: this.formatearFecha(event.startsAt),

    recurrent: event.recurrenceLabel === 'RECURRENTE',

    location: event.cityName ?? '',

    host: event.organizerName,

    hostAvatar: resolveAssetUrl(event.organizerPhotoUrl),

    image: this.optimizarImagen(resolveAssetUrl(event.coverImageUrl)),

    averageRating: event.averageRating ?? null,
    reviewCount: event.reviewCount ?? 0,
    reviewers: event.reviewers ?? [],
    spotsLeft: null

  }));

}

private optimizarImagen(url: string | null): string {

  if (!url) {
    return EVENT_FALLBACK_IMAGE;
  }

  if (url.includes('images.unsplash.com')) {

    return `${url}?w=600&h=400&fit=crop&auto=format&q=80`;
  }
  return url;
}

private formatearFecha(fecha: string | null): string {

  if (!fecha) return '';

  return new Date(fecha).toLocaleString('es-PE', { timeZone: 'America/Lima',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  });

}
}
