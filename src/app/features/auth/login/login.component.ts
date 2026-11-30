import { AuthReturnService } from '../../../core/services/auth-return.service';
import { afterNextRender, Component, DestroyRef, ElementRef, effect, inject, signal, viewChild, PLATFORM_ID, NgZone } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink, Router, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth.service';
import { GoogleIdentityService } from '../../../core/services/google-identity.service';
import { CityService } from '../../../services/city.service';

type AccountType = 'usuario' | 'profesional';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [RouterLink, FormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
})
export class LoginComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly authReturn = inject(AuthReturnService);
  readonly authQueryParams = this.authReturn.queryParams(this.route.snapshot);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly ngZone = inject(NgZone);
  private readonly googleIdentity = inject(GoogleIdentityService);
  private readonly cityService = inject(CityService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly googleBtnContainer = viewChild<ElementRef<HTMLElement>>('googleBtn');

  constructor() {
    // Wake the backend while the login form is open, before credentials are submitted.
    afterNextRender(() => {
      this.cityService.getCities().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        error: () => undefined,
      });
    });
    if (this.isBrowser) {
      setTimeout(() => {
        if (new URLSearchParams(window.location.search).get('expired') === 'true') {
          this.ngZone.run(() => this.showError('Tu sesión ha expirado. Inicia sesión de nuevo.'));
        }
      }, 0);
    }

    effect(() => {
      const container = this.googleBtnContainer();
      if (container) {
        this.googleIdentity.renderButton(
          container.nativeElement,
          idToken => this.handleGoogleToken(idToken),
          message => this.showError(message)
        );
      }
    });
  }

  activeTab = signal<AccountType>('usuario');

  email = signal('');
  password = signal('');

  showPassword = signal(false);
  isLoading = signal(false);
  errorMessage = signal<string | null>(null);
  roleChoice = signal(false);

  private errorTimeout?: ReturnType<typeof setTimeout>;

  private showError(message: string): void {
    clearTimeout(this.errorTimeout);
    this.errorMessage.set(message);
    this.errorTimeout = setTimeout(() => this.errorMessage.set(null), 5000);
  }

  dismissError(): void {
    clearTimeout(this.errorTimeout);
    this.errorMessage.set(null);
  }

  selectTab(tab: AccountType): void {
    this.activeTab.set(tab);
    this.errorMessage.set(null);
  }

  togglePassword(): void {
    this.showPassword.update(v => !v);
  }

  onSubmit(): void {
    if (this.isLoading()) return;
    if (!this.email() || !this.password()) {
      this.showError('Completa tu email y contraseña para continuar.');
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set(null);

    this.authService.login({
      username: this.email(),
      password: this.password()
    }).subscribe({
      next: response => {
        this.isLoading.set(false);
        if (response.onboardingRequired) {
          this.router.navigate(['/onboarding'], { queryParams: this.authQueryParams });
        } else if (this.authService.roles.includes('PROFESSIONAL')) {
          this.roleChoice.set(true);
        } else {
          this.authReturn.resume(this.route.snapshot);
        }
      },
      error: (err) => {
        this.isLoading.set(false);
        this.showError(this.loginError(err.status, 'Correo o contraseña incorrectos.'));
      }
    });
  }

  goToPublicSite(): void {
    this.roleChoice.set(false);
    this.authReturn.resume(this.route.snapshot);
  }

  goToProfessionalPanel(): void {
    this.roleChoice.set(false);
    this.router.navigate(['/profesional']);
  }

  private handleGoogleToken(idToken: string): void {
    if (this.isLoading()) return;
    this.errorMessage.set(null);
    this.isLoading.set(true);

    this.authService.loginWithGoogle({ idToken }).subscribe({
      next: response => {
        this.isLoading.set(false);
        if (response.newlyRegistered || response.onboardingRequired) {
          this.router.navigate(['/onboarding'], { queryParams: this.authQueryParams });
        } else if (this.authService.roles.includes('PROFESSIONAL')) {
          this.roleChoice.set(true);
        } else {
          this.authReturn.resume(this.route.snapshot);
        }
      },
      error: (err) => {
        this.isLoading.set(false);
        this.showError(this.loginError(err.status, 'No se pudo iniciar sesión con Google.'));
      }
    });
  }

  private loginError(status: number, rejected: string): string {
    if (status === 502 || status === 503 || status === 504) {
      return 'El servidor aún no está disponible. Espera un momento e inténtalo de nuevo.';
    }
    if (status === 0) return 'No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';
    if (status === 429) return 'Hubo demasiados intentos. Espera un momento antes de volver a probar.';
    return status >= 500 ? 'El servidor devolvió un error. Inténtalo de nuevo en un momento.' : rejected;
  }
}
