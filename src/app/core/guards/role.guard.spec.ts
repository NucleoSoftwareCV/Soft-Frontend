import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';

import { supportLoginGuard } from '../../features/support/support.guards';
import { AuthService } from '../services/auth.service';
import { roleGuard } from './role.guard';

describe('guards de sesión y rol', () => {
  const auth = { isLoggedIn: false, roles: [] as string[] };

  beforeEach(() => {
    auth.isLoggedIn = false;
    auth.roles = [];
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
    });
  });

  /** `true` si deja pasar; si no, la dirección a la que envía. */
  function run(guard: ReturnType<typeof roleGuard>): unknown {
    const result = TestBed.runInInjectionContext(() => guard({} as never, {} as never));
    return result instanceof UrlTree ? TestBed.inject(Router).serializeUrl(result) : result;
  }

  describe('roleGuard', () => {
    it('envía a iniciar sesión a quien no la tiene', () => {
      expect(run(roleGuard('USER'))).toBe('/auth/login');
    });

    it('envía al inicio a quien no tiene el rol', () => {
      auth.isLoggedIn = true;
      auth.roles = ['USER'];

      expect(run(roleGuard('PROFESSIONAL'))).toBe('/');
    });

    it('deja pasar a quien tiene el rol entre los suyos', () => {
      auth.isLoggedIn = true;
      auth.roles = ['USER', 'PROFESSIONAL'];

      expect(run(roleGuard('PROFESSIONAL'))).toBe(true);
    });
  });

  describe('supportLoginGuard', () => {
    it('envía al acceso de soporte a quien no tiene sesión', () => {
      expect(run(supportLoginGuard)).toBe('/soporte/ingresar');
    });

    it('deja pasar con sesión, sin exigir un rol', () => {
      auth.isLoggedIn = true;

      expect(run(supportLoginGuard)).toBe(true);
    });
  });
});
