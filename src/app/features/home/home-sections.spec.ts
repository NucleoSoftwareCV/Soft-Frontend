import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { EventosService } from '../../services/eventos.service';
import { HomeEventSectionsResponse } from '../../shared/models/evento.model';
import { HomeComponent } from './home.component';

describe('Home: secciones de eventos', () => {
  it('pinta la sección cuando la respuesta llega después del primer render', async () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
    Element.prototype.scrollTo ??= () => {}; // jsdom no lo implementa
    const response = new Subject<HomeEventSectionsResponse>();
    TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    vi.spyOn(TestBed.inject(EventosService), 'getHomeSections').mockReturnValue(response);
    const fixture = TestBed.createComponent(HomeComponent);
    await fixture.whenStable();

    response.next({
      cityName: 'Arequipa',
      sections: [{ key: 'THIS_WEEK', title: 'Esta semana', events: [{
        id: 1, title: 'Yoga al amanecer', startsAt: '2026-12-11T23:00:00Z', cityName: 'Arequipa',
        organizerName: 'Ana', coverImageUrl: null,
      }] }],
    } as unknown as HomeEventSectionsResponse);
    await fixture.whenStable(); // sin detectChanges(): la app no usa zone.js y debe refrescarse sola

    expect(fixture.nativeElement.querySelector('app-event-row h2')?.textContent).toContain('Esta semana');
    expect(fixture.nativeElement.textContent).toContain('Yoga al amanecer');
    // Sin portada se usa la imagen de respaldo, nunca un <img> roto.
    expect(fixture.nativeElement.querySelector('.er-card__img')?.getAttribute('src')).toContain('https://');
    vi.unstubAllGlobals();
  });
});
