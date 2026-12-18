
import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { isActive, Router, RouterLink, RouterOutlet } from '@angular/router';

import {
  LucideHeadset,
  LucideClipboardList,
  LucideGift,
  LucideCalendarCheck,
  LucideLayoutDashboard,
  LucideLogOut,
  LucideMapPin,
  LucideMenu,
  LucidePanelLeftClose,
  LucidePanelLeftOpen,
  LucidePencil,
  LucidePlus,
  LucideShieldCheck,
  LucideShapes,
  LucideSave,
  LucideTags,
  LucideTrash2,
  LucideX,
} from '@lucide/angular';

import { AuthService } from '../../core/services/auth.service';
import { ProfessionalApplicationService } from '../../services/professional-application.service';
import { CityService } from '../../services/city.service';
import { EventCatalogService } from '../../services/event-catalog.service';
import { SessionCatalogService } from '../../services/session-catalog.service';
import { ToastService } from '../../shared/services/toast.service';
import { AdminCampaignsComponent } from './campaigns/admin-campaigns.component';
import { AdminBookingsComponent } from './bookings/admin-bookings.component';

import { CityResponse } from '../../shared/models/evento.model';

import {
  CategoryCatalogItem,
  ExperienceTypeCatalogItem,
} from '../../shared/models/event-catalog.model';

import {
  SessionCatalogItem,
  SessionCatalogUpsertRequest,
} from '../../shared/models/one-to-one-service.model';

import {
  PROFESSIONAL_TYPE_OPTIONS,
  ProfessionalApplicationResponse,
  ProfessionalApplicationStatus,
  ProfessionalType,
} from '../../shared/models/professional-application.model';


@Component({
  selector: 'app-admin',
  standalone: true,

  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    RouterOutlet,
    LucideHeadset,
    AdminBookingsComponent,
    AdminCampaignsComponent,

    LucideClipboardList,
  LucideGift,
  LucideCalendarCheck,
    LucideLayoutDashboard,
    LucideLogOut,
    LucideMapPin,
    LucideMenu,
    LucidePanelLeftClose,
    LucidePanelLeftOpen,
    LucidePencil,
    LucidePlus,
    LucideShieldCheck,
    LucideShapes,
    LucideSave,
    LucideTags,
    LucideTrash2,
    LucideX,
  ],

  templateUrl: './admin.component.html',
  styleUrl: './admin.component.css',
})
export class AdminComponent {

  private readonly applicationsApi =
    inject(ProfessionalApplicationService);

  private readonly cityService =
    inject(CityService);

  private readonly eventCatalogService =
    inject(EventCatalogService);

  private readonly sessionCatalogService =
    inject(SessionCatalogService);

  private readonly toastService =
    inject(ToastService);

  private readonly auth =
    inject(AuthService);

  private readonly router =
    inject(Router);

  readonly supportActive = isActive('/admin/soporte', this.router, {
    paths: 'subset',
    queryParams: 'ignored',
    matrixParams: 'ignored',
    fragment: 'ignored',
  });


  readonly currentUser = this.auth.currentUser;


  // ============================================================
  // ESTADO GENERAL
  // ============================================================

  section = signal<
    'summary' |
    'applications' |
    'cities' |
    'catalogs' |
    'campaigns' |
    'bookings'
  >('summary');

  applications =
    signal<ProfessionalApplicationResponse[]>([]);

  selected =
    signal<ProfessionalApplicationResponse | null>(null);

  loading =
    signal(false);

  deciding =
    signal(false);

  error =
    signal<string | null>(null);

  status =
    signal<ProfessionalApplicationStatus | null>('PENDIENTE');

  // ============================================================
// BÚSQUEDA Y FILTROS DE SOLICITUDES
// ============================================================

  applicationSearch = signal('');

  applicationPeriod = signal<'ALL' | '7' | '30'>('ALL');

  applicationOrder = signal<'NEWEST' | 'OLDEST'>('NEWEST');

  page =
    signal(0);

  totalPages =
    signal(0);

  totalElements =
    signal(0);

  // Estadísticas globales, independientes del filtro y la página actual.
  summaryTotal = signal<number | null>(null);
  summaryPending = signal<number | null>(null);
  summaryApproved = signal<number | null>(null);
  summaryRejected = signal<number | null>(null);

  summaryPercentage(value: number | null): number {
    const total = this.summaryTotal() ?? 0;

    if (total <= 0 || value === null) {
      return 0;
    }

    return (value / total) * 100;
  }

  // Solicitudes pendientes para el resumen
  summaryPendingApplications =
    signal<ProfessionalApplicationResponse[]>([]);

// Últimas solicitudes, independientemente de su estado
  summaryRecentApplications =
    signal<ProfessionalApplicationResponse[]>([]);

  loadSummaryApplications(): void {

    this.applicationsApi
      .getForAdmin('PENDIENTE', 0, 5)
      .subscribe({
        next: response => {
          this.summaryPendingApplications.set(response.content);
        },
        error: () => {
          this.summaryPendingApplications.set([]);
        }
      });

    this.applicationsApi
      .getForAdmin(null, 0, 5)
      .subscribe({
        next: response => {
          this.summaryRecentApplications.set(response.content);
        },
        error: () => {
          this.summaryRecentApplications.set([]);
        }
      });

  }

  loadSummaryStats(): void {
    this.loadSummaryApplications();
    const queries: Array<{
      status: ProfessionalApplicationStatus | null;
      target: ReturnType<typeof signal<number | null>>;
    }> = [
      { status: null, target: this.summaryTotal },
      { status: 'PENDIENTE', target: this.summaryPending },
      { status: 'APROBADO', target: this.summaryApproved },
      { status: 'RECHAZADO', target: this.summaryRejected },
    ];

    queries.forEach(({ status, target }) => {
      this.applicationsApi.getForAdmin(status, 0, 1).subscribe({
        next: response => target.set(response.totalElements),
        error: () => {
          target.set(null);
          this.toastService.error('No se pudieron cargar las estadísticas.');
        },
      });
    });
  }


  approvePending =
    signal(false);

  rejectMode =
    signal(false);

  rejectionReason = '';

  sidebarCollapsed =
    signal(false);

  mobileNavOpen =
    signal(false);

  logoutConfirm =
    signal(false);


  // ============================================================
  // AVATAR
  // ============================================================

  avatarMenuOpen =
    signal(false);


  // ============================================================
  // CIUDADES
  // ============================================================

  cities =
    signal<CityResponse[]>([]);

// Búsqueda de ciudades
  citySearch = signal('');

// Filtro por estado
  cityStatusFilter = signal<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');

// Ciudades filtradas
  filteredCities = computed(() => {
    const query = this.citySearch()
      .trim()
      .toLocaleLowerCase();

    const status = this.cityStatusFilter();

    return this.cities().filter(city => {
      const matchesSearch =
        !query ||
        (city.name ?? '').toLocaleLowerCase().includes(query) ||
        (city.province ?? '').toLocaleLowerCase().includes(query) ||
        (city.countryCode ?? '').toLocaleLowerCase().includes(query);

      const matchesStatus =
        status === 'ALL' ||
        (status === 'ACTIVE' && city.active) ||
        (status === 'INACTIVE' && !city.active);

      return matchesSearch && matchesStatus;
    });
  });

// Limpiar filtros
  resetCityFilters(): void {
    this.citySearch.set('');
    this.cityStatusFilter.set('ALL');
  }

  selectedCity =
    signal<CityResponse | null>(null);

  cityFormOpen =
    signal(false);

  cityForm = {
    id: null as number | null,
    name: '',
    province: '',
    countryCode: 'ES',
    active: true,
  };

  cityDeleteConfirm =
    signal<CityResponse | null>(null);


  // ============================================================
  // CATÁLOGOS
  // ============================================================

  catalogTab =
    signal<
      'categories' |
      'experienceTypes' |
      'workTopics' |
      'techniques'
    >('categories');

  // Búsqueda y filtros de catálogos
  catalogSearch = signal('');

  catalogStatusFilter = signal<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');

// Filtrar categorías y tipos de experiencia
  filteredCatalogItems = computed(() => {
    const query = this.catalogSearch().trim().toLowerCase();
    const status = this.catalogStatusFilter();

    const items = this.catalogTab() === 'categories'
      ? this.categories()
      : this.experienceTypes();

    return items.filter(item => {
      const matchesSearch =
        !query ||
        item.name.toLowerCase().includes(query) ||
        (item.description ?? '').toLowerCase().includes(query) ||
        (item.slug ?? '').toLowerCase().includes(query);

      const matchesStatus =
        status === 'ALL' ||
        (status === 'ACTIVE' && item.active) ||
        (status === 'INACTIVE' && !item.active);

      return matchesSearch && matchesStatus;
    });
  });

// Filtrar temas y técnicas de sesión
  filteredSessionCatalogItems = computed(() => {
    const query = this.catalogSearch().trim().toLowerCase();
    const status = this.catalogStatusFilter();

    const items = this.catalogTab() === 'workTopics'
      ? this.sessionWorkTopics()
      : this.sessionTechniques();

    return items.filter(item => {
      const matchesSearch =
        !query || item.name.toLowerCase().includes(query);

      const matchesStatus =
        status === 'ALL' ||
        (status === 'ACTIVE' && item.active) ||
        (status === 'INACTIVE' && !item.active);

      return matchesSearch && matchesStatus;
    });
  });

  resetCatalogFilters(): void {
    this.catalogSearch.set('');
    this.catalogStatusFilter.set('ALL');
  }

  categories =
    signal<CategoryCatalogItem[]>([]);

  experienceTypes =
    signal<ExperienceTypeCatalogItem[]>([]);

  catalogFormOpen =
    signal(false);

  catalogDeleteConfirm =
    signal<
      CategoryCatalogItem |
      ExperienceTypeCatalogItem |
      null
    >(null);

  catalogForm = {
    id: null as number | null,
    name: '',
    description: '',
    emoji: '✨',
  };


  // ============================================================
  // ACCORDION RESPONSIVE
  // ============================================================

  /**
   * Guarda el ID de la card que está expandida.
   *
   * null = ninguna card abierta.
   *
   * Solo se usa en móvil.
   */
  expandedCatalogItemId =
    signal<number | null>(null);


  // ============================================================
  // TEMAS / TÉCNICAS
  // ============================================================

  sessionWorkTopics =
    signal<SessionCatalogItem[]>([]);

  sessionTechniques =
    signal<SessionCatalogItem[]>([]);

  sessionCatalogFormOpen =
    signal(false);

  sessionCatalogSaving =
    signal(false);

  sessionCatalogForm = {
    id: null as number | null,
    name: '',
    active: true,
  };

  sessionCatalogDeactivateConfirm =
    signal<SessionCatalogItem | null>(null);


  // ============================================================
  // LISTA ACTUAL DE TEMAS / TÉCNICAS
  // ============================================================

  get activeSessionCatalogList(): SessionCatalogItem[] {

    return this.catalogTab() === 'workTopics'
      ? this.sessionWorkTopics()
      : this.sessionTechniques();

  }


  // ============================================================
  // EMOJIS
  // ============================================================

  readonly categoryEmojis = [
    '🧘',
    '🧊',
    '🎨',
    '🏃',
    '💪',
    '🧠',
    '🎵',
    '✨',
    '🥗',
    '🌱',
    '💆',
    '🤰',
    '🚀',
    '🌿',
    '🫁',
    '☀️',
    '🌙',
    '💫',
    '🧘‍♀️',
    '🤸',
    '🏋️',
    '🫶',
    '🌸',
    '🔥',
  ];


  // ============================================================
  // COMPUTED
  // ============================================================

  pendingOnPage = computed(
    () =>
      this.applications()
        .filter(
          item => item.status === 'PENDIENTE'
        )
        .length
  );
  filteredApplications = computed(() => {
    const query = this.applicationSearch()
      .trim()
      .toLocaleLowerCase();

    const period = this.applicationPeriod();
    const order = this.applicationOrder();

    const now = Date.now();

    let items = [...this.applications()];

    if (query) {
      items = items.filter(item =>
        (item.fullName ?? '').toLocaleLowerCase().includes(query) ||
        (item.email ?? '').toLocaleLowerCase().includes(query)
      );
    }

    if (period !== 'ALL') {
      const days = Number(period);
      const startDate = now - days * 24 * 60 * 60 * 1000;

      items = items.filter(item => {
        const date = new Date(item.createdAt).getTime();
        return Number.isFinite(date) &&
          date >= startDate &&
          date <= now;
      });
    }

    items.sort((a, b) => {
      const dateA = new Date(a.createdAt).getTime();
      const dateB = new Date(b.createdAt).getTime();

      return order === 'NEWEST'
        ? dateB - dateA
        : dateA - dateB;
    });

    return items;

  });
  resetApplicationFilters(): void {
    this.applicationSearch.set('');
    this.applicationPeriod.set('ALL');
    this.applicationOrder.set('NEWEST');
    this.filter(null);
  }

  // ============================================================
  // CONSTRUCTOR
  // ============================================================

  constructor() {
    this.load(0);
    this.loadSummaryStats();
  }


  // ============================================================
  // NAVEGACIÓN
  // ============================================================

  show(
    section:
      'summary' |
      'applications' |
      'cities' |
      'catalogs' |
      'campaigns' |
      'bookings'
  ): void {
    if (this.supportActive()) {
      void this.router.navigate(['/admin']);
    }

    if (section === 'summary') {
      this.loadSummaryStats();
      this.loadSummaryApplications();
    }

    this.section.set(section);

    this.mobileNavOpen.set(false);

    this.selected.set(null);

    this.selectedCity.set(null);

    this.cityFormOpen.set(false);

    this.error.set(null);

    this.expandedCatalogItemId.set(null);


    if (section === 'cities') {

      this.loadCities();

    } else if (section === 'catalogs') {

      this.loadCatalogs();

      this.loadSessionCatalogs();

    }

  }


  // ============================================================
  // TABS DE CATÁLOGOS
  // ============================================================

  selectCatalogTab(
    tab:
      'categories' |
      'experienceTypes' |
      'workTopics' |
      'techniques'
  ): void {

    this.catalogTab.set(tab);

    this.resetCatalogFilters();

    // Cerramos cualquier accordion abierto
    // cuando el usuario cambia de catálogo.
    this.expandedCatalogItemId.set(null);

    this.catalogFormOpen.set(false);

    this.catalogDeleteConfirm.set(null);

    this.sessionCatalogFormOpen.set(false);

    this.sessionCatalogDeactivateConfirm.set(null);

  }


  // ============================================================
  // ACCORDION RESPONSIVE
  // ============================================================

  toggleCatalogCard(itemId: number): void {

    this.expandedCatalogItemId.update(
      current =>
        current === itemId
          ? null
          : itemId
    );

  }


  // ============================================================
  // CARGAR CATÁLOGOS
  // ============================================================

  loadCatalogs(): void {

    this.loading.set(true);

    this.error.set(null);


    this.eventCatalogService
      .getCategoriesForAdmin()
      .subscribe({

        next: categories => {

          this.categories.set(categories);

          this.finishCatalogLoad();

        },

        error: error =>
          this.catalogFailed(
            error,
            'No se pudieron cargar las categorias.'
          ),

      });


    this.eventCatalogService
      .getExperienceTypesForAdmin()
      .subscribe({

        next: types => {

          this.experienceTypes.set(types);

          this.finishCatalogLoad();

        },

        error: error =>
          this.catalogFailed(
            error,
            'No se pudieron cargar los tipos de experiencia.'
          ),

      });

  }


  // ============================================================
  // NUEVO CATÁLOGO
  // ============================================================

  openNewCatalogItem(): void {

    this.catalogForm = {
      id: null,
      name: '',
      description: '',
      emoji: '✨',
    };

    this.catalogFormOpen.set(true);

  }


  // ============================================================
  // EDITAR CATÁLOGO
  // ============================================================

  openEditCatalogItem(
    item:
      CategoryCatalogItem |
      ExperienceTypeCatalogItem
  ): void {

    this.catalogForm = {
      id: item.id,
      name: item.name,
      description: item.description ?? '',
      emoji:
        'emoji' in item
          ? item.emoji ?? '✨'
          : '✨',
    };

    this.catalogFormOpen.set(true);

  }


  // ============================================================
  // GUARDAR CATÁLOGO
  // ============================================================

  saveCatalogItem(): void {

    const name =
      this.catalogForm.name.trim();


    if (!name) {

      this.error.set(
        'El nombre es obligatorio.'
      );

      return;

    }


    const category =
      this.catalogTab() === 'categories';


    if (
      category &&
      !this.catalogForm.emoji
    ) {

      this.error.set(
        'Selecciona un emoji para la categoria.'
      );

      return;

    }


    const payload = {

      name,

      description:
        this.catalogForm.description.trim() ||
        null,

      ...(category
        ? {
            emoji:
              this.catalogForm.emoji
          }
        : {}),

    };


    const request =
      this.catalogForm.id

        ? category
          ? this.eventCatalogService.updateCategory(
              this.catalogForm.id,
              payload
            )

          : this.eventCatalogService.updateExperienceType(
              this.catalogForm.id,
              payload
            )

        : category

          ? this.eventCatalogService.createCategory(
              payload
            )

          : this.eventCatalogService.createExperienceType(
              payload
            );


    this.deciding.set(true);


    request.subscribe({

      next: () => {

        this.deciding.set(false);

        this.catalogFormOpen.set(false);

        this.expandedCatalogItemId.set(null);

        this.loadCatalogs();

      },

      error: error =>
        this.catalogFailed(
          error,
          'No se pudo guardar el elemento.'
        ),

    });

  }


  // ============================================================
  // EMOJI
  // ============================================================

  selectCategoryEmoji(
    emoji: string
  ): void {

    this.catalogForm.emoji = emoji;

  }


  // ============================================================
  // ACTIVAR / DESACTIVAR CATÁLOGO
  // ============================================================

  toggleCatalogItem(
    item:
      CategoryCatalogItem |
      ExperienceTypeCatalogItem
  ): void {

    const request =
      this.catalogTab() === 'categories'

        ? this.eventCatalogService.toggleCategory(
            item.id
          )

        : this.eventCatalogService.toggleExperienceType(
            item.id
          );


    request.subscribe({

      next: () => {

        this.expandedCatalogItemId.set(null);

        this.loadCatalogs();

      },

      error: error =>
        this.catalogFailed(
          error,
          'No se pudo cambiar el estado.'
        ),

    });

  }


  // ============================================================
  // ELIMINAR CATÁLOGO
  // ============================================================

  deleteCatalogItem(): void {

    const item =
      this.catalogDeleteConfirm();


    if (!item) return;


    const request =
      this.catalogTab() === 'categories'

        ? this.eventCatalogService.deleteCategory(
            item.id
          )

        : this.eventCatalogService.deleteExperienceType(
            item.id
          );


    this.deciding.set(true);


    request.subscribe({

      next: () => {

        this.deciding.set(false);

        this.catalogDeleteConfirm.set(null);

        this.expandedCatalogItemId.set(null);

        this.loadCatalogs();

      },

      error: error => {

        this.catalogDeleteConfirm.set(null);

        this.expandedCatalogItemId.set(null);

        this.catalogFailed(
          error,
          'No se pudo eliminar. Desactivalo si ya esta relacionado.'
        );

      },

    });

  }


  // ============================================================
  // CARGAR TEMAS / TÉCNICAS
  // ============================================================

  loadSessionCatalogs(): void {

    this.sessionCatalogService
      .getWorkTopicsForAdmin()
      .subscribe({

        next: items =>
          this.sessionWorkTopics.set(items),

        error: error =>
          this.catalogFailed(
            error,
            'No se pudieron cargar los temas de sesión.'
          ),

      });


    this.sessionCatalogService
      .getTechniquesForAdmin()
      .subscribe({

        next: items =>
          this.sessionTechniques.set(items),

        error: error =>
          this.catalogFailed(
            error,
            'No se pudieron cargar las técnicas de sesión.'
          ),

      });

  }


  // ============================================================
  // NUEVO TEMA / TÉCNICA
  // ============================================================

  openNewSessionCatalogItem(): void {

    this.sessionCatalogForm = {
      id: null,
      name: '',
      active: true,
    };

    this.sessionCatalogFormOpen.set(true);

  }


  // ============================================================
  // EDITAR TEMA / TÉCNICA
  // ============================================================

  openEditSessionCatalogItem(
    item: SessionCatalogItem
  ): void {

    this.sessionCatalogForm = {

      id: item.id,

      name: item.name,

      active: item.active,

    };

    this.sessionCatalogFormOpen.set(true);

  }


  // ============================================================
  // GUARDAR TEMA / TÉCNICA
  // ============================================================

  saveSessionCatalogItem(): void {

    const name =
      this.sessionCatalogForm.name.trim();


    if (!name) {

      this.toastService.error(
        'El nombre es obligatorio.'
      );

      return;

    }


    const isWorkTopic =
      this.catalogTab() === 'workTopics';


    const payload:
      SessionCatalogUpsertRequest = {

        name,

        active:
          this.sessionCatalogForm.active,

      };


    const request =
      this.sessionCatalogForm.id

        ? (
            isWorkTopic

              ? this.sessionCatalogService.updateWorkTopic(
                  this.sessionCatalogForm.id,
                  payload
                )

              : this.sessionCatalogService.updateTechnique(
                  this.sessionCatalogForm.id,
                  payload
                )
          )

        : (
            isWorkTopic

              ? this.sessionCatalogService.createWorkTopic(
                  payload
                )

              : this.sessionCatalogService.createTechnique(
                  payload
                )
          );


    this.sessionCatalogSaving.set(true);


    request.subscribe({

      next: () => {

        this.sessionCatalogSaving.set(false);

        this.sessionCatalogFormOpen.set(false);

        this.expandedCatalogItemId.set(null);

        this.toastService.success(
          isWorkTopic
            ? 'Tema de sesión guardado.'
            : 'Técnica de sesión guardada.'
        );

        this.loadSessionCatalogs();

      },

      error: error => {

        this.sessionCatalogSaving.set(false);

        this.toastService.error(
          error?.error?.message ??
          error?.error?.detail ??
          'No se pudo guardar el elemento.'
        );

      },

    });

  }


  // ============================================================
  // REACTIVAR TEMA / TÉCNICA
  // ============================================================

  reactivateSessionCatalogItem(
    item: SessionCatalogItem
  ): void {

    const isWorkTopic =
      this.catalogTab() === 'workTopics';


    const payload:
      SessionCatalogUpsertRequest = {

        name: item.name,

        active: true,

      };


    const request =
      isWorkTopic

        ? this.sessionCatalogService.updateWorkTopic(
            item.id,
            payload
          )

        : this.sessionCatalogService.updateTechnique(
            item.id,
            payload
          );


    request.subscribe({

      next: () => {

        this.expandedCatalogItemId.set(null);

        this.toastService.success(
          'Elemento reactivado.'
        );

        this.loadSessionCatalogs();

      },

      error: error =>
        this.toastService.error(
          error?.error?.message ??
          error?.error?.detail ??
          'No se pudo reactivar.'
        ),

    });

  }


  // ============================================================
  // CONFIRMAR DESACTIVACIÓN
  // ============================================================

  confirmDeactivateSessionCatalogItem(
    item: SessionCatalogItem
  ): void {

    this.sessionCatalogDeactivateConfirm.set(item);

  }


  // ============================================================
  // DESACTIVAR TEMA / TÉCNICA
  // ============================================================

  deactivateSessionCatalogItemConfirmed(): void {

    const item =
      this.sessionCatalogDeactivateConfirm();


    if (!item) return;


    const isWorkTopic =
      this.catalogTab() === 'workTopics';


    const request =
      isWorkTopic

        ? this.sessionCatalogService.deactivateWorkTopic(
            item.id
          )

        : this.sessionCatalogService.deactivateTechnique(
            item.id
          );


    this.sessionCatalogSaving.set(true);


    request.subscribe({

      next: () => {

        this.sessionCatalogSaving.set(false);

        this.sessionCatalogDeactivateConfirm.set(null);

        this.expandedCatalogItemId.set(null);

        this.toastService.success(
          'Elemento desactivado.'
        );

        this.loadSessionCatalogs();

      },

      error: error => {

        this.sessionCatalogSaving.set(false);

        this.sessionCatalogDeactivateConfirm.set(null);

        this.expandedCatalogItemId.set(null);

        this.toastService.error(
          error?.error?.message ??
          error?.error?.detail ??
          'No se pudo desactivar.'
        );

      },

    });

  }


  // ============================================================
  // FINISH LOAD CATÁLOGOS
  // ============================================================

  private finishCatalogLoad(): void {

    this.loading.set(false);

  }


  private catalogFailed(
    error: any,
    fallback: string
  ): void {

    this.loading.set(false);

    this.deciding.set(false);

    this.error.set(
      error?.error?.detail ??
      error?.error?.message ??
      fallback
    );

  }


  // ============================================================
  // SOLICITUDES
  // ============================================================

  load(
    page = this.page()
  ): void {

    this.loading.set(true);

    this.error.set(null);


    this.applicationsApi
      .getForAdmin(
        this.status(),
        page,
        10
      )
      .subscribe({

        next: response => {

          this.applications.set(
            response.content
          );

          this.page.set(
            response.number
          );

          this.totalPages.set(
            response.totalPages
          );

          this.totalElements.set(
            response.totalElements
          );

          this.loading.set(false);

        },

        error: () => {

          this.error.set(
            'No se pudieron cargar las solicitudes.'
          );

          this.loading.set(false);

        },

      });

  }


  // ============================================================
  // FILTRO
  // ============================================================

  filter(
    status: ProfessionalApplicationStatus | null
  ): void {

    this.status.set(status);

    this.selected.set(null);

    this.load(0);

  }



select(item: ProfessionalApplicationResponse): void {
  this.selected.set(item);


  this.rejectMode.set(false);
  this.approvePending.set(false);
  this.rejectionReason = '';
}


  closeDetail(): void {

    this.selected.set(null);

  }


  // ============================================================
  // APROBAR
  // ============================================================

  approve(): void {

    const item =
      this.selected();


    if (!item) return;


    this.deciding.set(true);


    this.applicationsApi
      .decide(
        item.id,
        {
          status: 'APROBADO'
        }
      )
      .subscribe({

        next: () =>
          this.finishDecision(),

        error: () =>
          this.decisionFailed(),

      });

  }


  // ============================================================
  // RECHAZAR
  // ============================================================

  reject(): void {

    const item =
      this.selected();

    const reason =
      this.rejectionReason.trim();


    if (!item || !reason) {

      this.error.set(
        'El motivo de rechazo es obligatorio.'
      );

      return;

    }


    this.deciding.set(true);


    this.applicationsApi
      .decide(
        item.id,
        {
          status: 'RECHAZADO',
          rejectionReason: reason,
        }
      )
      .subscribe({

        next: () =>
          this.finishDecision(),

        error: () =>
          this.decisionFailed(),

      });

  }


  // ============================================================
  // LABEL PROFESIONAL
  // ============================================================

  professionalTypeLabel(
    type: ProfessionalType
  ): string {

    return (
      PROFESSIONAL_TYPE_OPTIONS.find(
        option => option.value === type
      )?.label ??
      type
    );

  }


  // ============================================================
  // LOGOUT
  // ============================================================

  logout(): void {

    this.auth.logout();

    this.router.navigate([
      '/auth/erp/login'
    ]);

  }


  // ============================================================
  // INICIALES
  // ============================================================

  getInitials(): string {

    const user =
      this.currentUser();


    if (
      !user ||
      !user.username
    ) {

      return 'AD';

    }


    const parts =
      user.username.split(' ');


    if (parts.length >= 2) {

      return (
        parts[0][0] +
        parts[1][0]
      ).toUpperCase();

    }


    return user.username
      .slice(0, 2)
      .toUpperCase();

  }


  // ============================================================
  // CIUDADES
  // ============================================================

  loadCities(): void {

    this.loading.set(true);

    this.error.set(null);


    this.cityService
      .getCitiesForAdmin()
      .subscribe({

        next: data => {

          this.cities.set(data);

          this.loading.set(false);

        },

        error: () => {

          this.error.set(
            'No se pudieron cargar las ciudades.'
          );

          this.loading.set(false);

        },

      });

  }


  openNewCity(): void {

    this.cityForm = {

      id: null,

      name: '',

      province: '',

      countryCode: 'ES',

      active: true,

    };


    this.selectedCity.set(null);

    this.cityFormOpen.set(true);

  }


  openEditCity(
    city: CityResponse
  ): void {

    this.selectedCity.set(city);


    this.cityForm = {

      id: city.id,

      name: city.name,

      province: city.province,

      countryCode: city.countryCode,

      active: city.active,

    };


    this.cityFormOpen.set(true);

  }


  closeCityForm(): void {

    this.cityFormOpen.set(false);

    this.selectedCity.set(null);

  }


  saveCity(): void {

    if (
      !this.cityForm.name.trim()
    ) {

      this.error.set(
        'El nombre de la ciudad es obligatorio.'
      );

      return;

    }


    const payload:
      Partial<CityResponse> = {

      name:
        this.cityForm.name.trim(),

      province:
        this.cityForm.province.trim() ||
        undefined,

      countryCode:
        this.cityForm.countryCode
          .trim()
          .toUpperCase(),

      active:
        this.cityForm.active,

    };


    this.deciding.set(true);

    this.error.set(null);


    const req =
      this.cityForm.id

        ? this.cityService.updateCity(
            this.cityForm.id,
            payload
          )

        : this.cityService.createCity(
            payload
          );


    req.subscribe({

      next: () => {

        this.deciding.set(false);

        this.cityFormOpen.set(false);

        this.selectedCity.set(null);

        this.loadCities();

      },

      error: err => {

        this.deciding.set(false);

        this.error.set(
          err?.error?.message ??
          'No se pudo guardar la ciudad.'
        );

      },

    });

  }


  confirmDeleteCity(
    city: CityResponse
  ): void {

    this.cityDeleteConfirm.set(city);

  }


  deleteCity(): void {

    const city =
      this.cityDeleteConfirm();


    if (!city) return;


    this.deciding.set(true);

    this.error.set(null);


    this.cityService
      .deleteCity(city.id)
      .subscribe({

        next: () => {

          this.deciding.set(false);

          this.cityDeleteConfirm.set(null);

          this.toastService.success(
            `La ciudad ${city.name} se eliminó correctamente.`
          );

          this.loadCities();

        },

        error: err => {

          const backendMessage = String(
            err?.error?.message ?? err?.error?.detail ?? ''
          ).toLowerCase();

          const hasRelatedData = err?.status === 409
            || backendMessage.includes('datos relacionados')
            || backendMessage.includes('incompatibles o duplicados')
            || backendMessage.includes('siendo utilizada')
            || backendMessage.includes('constraint');

          if (hasRelatedData) {

            this.deactivateRelatedCity(city);
            return;

          }

          this.deciding.set(false);

          this.cityDeleteConfirm.set(null);

          this.error.set(
            err?.error?.message ?? err?.error?.detail ??
            'No se pudo eliminar la ciudad. Recarga la página e inténtalo nuevamente.'
          );

        },

      });

  }


  private deactivateRelatedCity(city: CityResponse): void {

    const payload: Partial<CityResponse> = {
      name: city.name,
      province: city.province,
      countryCode: city.countryCode,
      active: false,
    };

    this.cityService.updateCity(city.id, payload).subscribe({

      next: () => {
        this.deciding.set(false);
        this.cityDeleteConfirm.set(null);
        this.toastService.success(
          `${city.name} tiene datos relacionados: no se borró el historial y la ciudad fue retirada del catálogo activo.`
        );
        this.loadCities();
      },

      error: fallbackError => {
        this.deciding.set(false);
        this.cityDeleteConfirm.set(null);
        this.error.set(
          fallbackError?.error?.message ??
          fallbackError?.error?.detail ??
          'No se pudo eliminar ni retirar la ciudad del catálogo. Recarga la página e inténtalo nuevamente.'
        );
      },

    });

  }


  toggleCityActive(
    city: CityResponse
  ): void {

    const payload:
      Partial<CityResponse> = {

      ...city,

      active:
        !city.active,

    };


    this.cityService
      .updateCity(
        city.id,
        payload
      )
      .subscribe({

        next: () =>
          this.loadCities(),

        error: err => {

          this.error.set(
            err?.error?.message ??
            'No se pudo cambiar el estado de la ciudad.'
          );

        },

      });

  }


  // ============================================================
  // FINALIZAR DECISIÓN
  // ============================================================

  private finishDecision(): void {

    this.deciding.set(false);

    this.selected.set(null);

    this.rejectMode.set(false);

    this.approvePending.set(false);

    this.load(this.page());
    this.loadSummaryStats();

    this.loadSummaryStats();
    this.loadSummaryApplications();
  }


  private decisionFailed(): void {

    this.deciding.set(false);

    this.error.set(
      'No se pudo registrar la decisión.'
    );

  }

}
