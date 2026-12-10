import { isPlatformBrowser } from '@angular/common';
import { Component, computed, inject, OnInit, PLATFORM_ID, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AppIcon } from '../../../../shared/components/icon/icon';
import { DirectoryProfile, ProfessionalDirectoryService } from '../../../../services/professional-directory.service';
import { FiltrosService } from '../../../../services/filtros.service';
import { resolveAssetUrl } from '../../../../shared/utils/asset-url.util';
import { specialtyLabel } from '../../../../shared/utils/specialty-label.util';

const VISIBLE_PROFILES = 4;
const VISIBLE_TAGS = 2;
const ROLE_LABELS: Record<string, string> = {
  PROFESIONALES: 'PROFESIONAL', CENTRO: 'CENTRO', ORGANIZADOR: 'ORGANIZADOR',
};

@Component({
  selector: 'app-professionals-grid',
  standalone: true,
  imports: [RouterLink, AppIcon],
  templateUrl: './professionals-grid.component.html',
  styleUrl:    './professionals-grid.component.css',
})
export class ProfessionalsGridComponent implements OnInit {
  private readonly directory = inject(ProfessionalDirectoryService);
  private readonly filtros = inject(FiltrosService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  readonly specialtyLabel = specialtyLabel;

  /** Perfiles publicados en el directorio; si no hay o la API falla, la cuadrícula no se muestra. */
  private readonly profiles = signal<DirectoryProfile[]>([]);
  /** Solo ciudades activas del catálogo: no se destacan perfiles de ciudades donde Oona no opera. */
  readonly professionals = computed(() => {
    const cities = new Set(this.filtros.cities().map(city => city.name));
    return this.profiles()
      .filter(profile => profile.cityNames.some(name => cities.has(name)))
      .slice(0, VISIBLE_PROFILES);
  });

  readonly features = [
    {
      icon: 'shield',
      title: 'Profesionales, centros y organizadores seleccionados',
      desc:  'Revisamos cada perfil para asegurar que encaja con una forma de vivir el bienestar cuidada y de confianza.',
    },
    {
      icon: 'pin',
      title: 'Experiencias cerca de ti',
      desc:  'Encuentra sesiones, talleres y actividades presenciales u online para cuidarte a tu ritmo.',
    },
    {
      icon: 'leaf',
      title: 'Yoga, breathwork, meditación, terapias y más',
      desc:  'Descubre diferentes prácticas de bienestar y elige el profesional que mejor encaje contigo.',
    },
  ] as const;

  ngOnInit(): void {
    if (!this.isBrowser) return;
    this.directory.get({ search: '', location: '', type: 'professionals', specialty: '', page: 0 }).subscribe({
      next: ({ content }) => this.profiles.set(content.filter(profile => profile.photoUrl)),
      error: () => this.profiles.set([]),
    });
  }

  photo(profile: DirectoryProfile): string {
    return resolveAssetUrl(profile.photoUrl) ?? '';
  }

  role(profile: DirectoryProfile): string {
    return ROLE_LABELS[profile.profileCategory] ?? 'PROFESIONAL';
  }

  tags(profile: DirectoryProfile): string[] {
    return profile.specialties.slice(0, VISIBLE_TAGS);
  }

  extraTags(profile: DirectoryProfile): number {
    return Math.max(0, profile.specialties.length - VISIBLE_TAGS);
  }
}
