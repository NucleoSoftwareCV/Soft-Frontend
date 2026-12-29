import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { AuthService } from '../../core/services/auth.service';
import { FavoritosComponent } from './favoritos';

describe('FavoritosComponent', () => {
  function render(isLoggedIn: boolean) {
    TestBed.configureTestingModule({
      imports: [FavoritosComponent],
      providers: [provideRouter([]), { provide: AuthService, useValue: { isLoggedIn } }],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(FavoritosComponent);
    fixture.detectChanges();
    return { navigate, page: fixture.nativeElement as HTMLElement };
  }

  it('sin sesión invita a entrar o registrarse y vuelve a guardados después', () => {
    const { navigate, page } = render(false);

    expect(page.querySelector('h1')!.textContent).toContain('Tus eventos, en un solo lugar');
    expect([...page.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual([
      '/auth/login?returnUrl=%2Ffavoritos',
      '/auth/register?returnUrl=%2Ffavoritos',
    ]);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('con sesión abre los guardados del perfil sin mostrar la invitación', () => {
    const { navigate, page } = render(true);

    expect(navigate).toHaveBeenCalledExactlyOnceWith(['/perfil'], {
      queryParams: { tab: 'guardados' },
    });
    expect(page.querySelector('h1')).toBeNull();
  });
});
