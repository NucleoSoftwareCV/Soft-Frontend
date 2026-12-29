import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { JwtResponse } from '../../shared/models/auth.model';
import { AuthService } from './auth.service';

const KEY = 'oona_session';

const SESSION: JwtResponse = {
  token: 'access-1',
  refreshToken: 'refresh-1',
  type: 'Bearer',
  id: 1,
  username: 'usuario',
  email: 'usuario@example.com',
  firstName: 'Usuario',
  roles: ['USER'],
};

describe('AuthService', () => {
  let stored: Map<string, string>;
  let http: HttpTestingController;

  beforeEach(() => {
    // En Node 25+ el localStorage global no está disponible sin --localstorage-file.
    stored = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => void stored.set(key, value),
      removeItem: (key: string) => void stored.delete(key),
    });
  });

  afterEach(() => {
    http.verify();
    vi.unstubAllGlobals();
  });

  function create(raw?: string, platform = 'browser'): AuthService {
    if (raw !== undefined) stored.set(KEY, raw);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PLATFORM_ID, useValue: platform },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    return TestBed.inject(AuthService);
  }

  const saved = () => JSON.parse(stored.get(KEY) ?? 'null') as JwtResponse | null;

  describe('al abrir la aplicación', () => {
    it('recupera la sesión guardada', () => {
      const auth = create(JSON.stringify(SESSION));

      expect(auth.isLoggedIn).toBe(true);
      expect(auth.token).toBe('access-1');
      expect(auth.roles).toEqual(['USER']);
    });

    it.each<[string, string | undefined]>([
      ['no hay nada guardado', undefined],
      ['lo guardado no es JSON', '{roto'],
      ['lo guardado es null', 'null'],
      ['falta el token', JSON.stringify({ ...SESSION, token: '' })],
      ['falta el token de renovación', JSON.stringify({ ...SESSION, refreshToken: '' })],
    ])('empieza sin sesión si %s', (_, raw) => {
      const auth = create(raw);

      expect(auth.isLoggedIn).toBe(false);
      expect(auth.token).toBe('');
      expect(auth.roles).toEqual([]);
    });

    it('no lee el almacenamiento al renderizar en el servidor', () => {
      expect(create(JSON.stringify(SESSION), 'server').isLoggedIn).toBe(false);
    });
  });

  describe('inicio de sesión', () => {
    const credentials = { username: 'usuario', password: 'clave-de-prueba' };

    it.each<[string, string, (auth: AuthService) => ReturnType<AuthService['login']>]>([
      ['usuario', '/api/auth/login', (auth) => auth.login(credentials)],
      ['administrador', '/api/v1/auth/admin/login', (auth) => auth.adminLogin(credentials)],
      ['Google', '/api/auth/google', (auth) => auth.loginWithGoogle({ idToken: 'id-token' })],
    ])('guarda la sesión con el acceso de %s', (_, path, start) => {
      const auth = create();
      start(auth).subscribe();

      const request = http.expectOne((r) => r.url.endsWith(path));
      expect(request.request.method).toBe('POST');
      request.flush(SESSION);

      expect(auth.currentUser()).toEqual(SESSION);
      expect(saved()).toEqual(SESSION);
    });

    it('no abre sesión si las credenciales son incorrectas', () => {
      const auth = create();
      const error = vi.fn();
      auth.login(credentials).subscribe({ error });

      http
        .expectOne((r) => r.url.endsWith('/auth/login'))
        .flush(null, { status: 401, statusText: 'Unauthorized' });

      expect(error).toHaveBeenCalledTimes(1);
      expect(auth.isLoggedIn).toBe(false);
      expect(saved()).toBeNull();
    });
  });

  it('registrarse o recuperar la contraseña no abre sesión', () => {
    const auth = create();
    const register = {
      username: 'usuario',
      firstName: 'Usuario',
      lastName: 'Prueba',
      email: 'usuario@example.com',
      password: 'clave-de-prueba',
    };
    auth.register(register).subscribe();
    auth.forgotPassword({ email: register.email }).subscribe();
    auth.resetPassword({ token: 'codigo', newPassword: 'otra-clave' }).subscribe();

    const send = (path: string, body: unknown) => {
      const request = http.expectOne((r) => r.url.endsWith(path));
      expect(request.request.body).toEqual(body);
      request.flush({});
    };
    send('/auth/register', register);
    send('/auth/forgot-password', { email: register.email });
    send('/auth/reset-password', { token: 'codigo', newPassword: 'otra-clave' });

    expect(auth.isLoggedIn).toBe(false);
  });

  describe('renovación', () => {
    const refreshCall = () => http.expectOne((r) => r.url.endsWith('/auth/refresh-token'));

    it('cambia los tokens y conserva los datos del usuario', () => {
      const auth = create(JSON.stringify(SESSION));
      auth.refreshToken().subscribe();

      const request = refreshCall();
      expect(request.request.body).toEqual({ refreshToken: 'refresh-1' });
      request.flush({
        accessToken: 'access-2',
        refreshToken: 'refresh-2',
        tokenType: 'Bearer',
        roles: ['USER', 'PROFESSIONAL'],
      });

      const expected = {
        ...SESSION,
        token: 'access-2',
        refreshToken: 'refresh-2',
        roles: ['USER', 'PROFESSIONAL'],
      };
      expect(auth.currentUser()).toEqual(expected);
      expect(saved()).toEqual(expected);
    });

    it('mantiene el token de renovación, el tipo y los roles si la respuesta no los trae', () => {
      const auth = create(JSON.stringify(SESSION));
      auth.refreshToken().subscribe();
      refreshCall().flush({ accessToken: 'access-2', refreshToken: '', tokenType: '', roles: [] });

      expect(auth.currentUser()).toEqual({ ...SESSION, token: 'access-2' });
    });

    it('falla sin llamar al servidor si no hay sesión', () => {
      const auth = create();

      expect(() => auth.refreshToken()).toThrow('No refresh token available');
    });

    it('no modifica la sesión si termina después de cerrarla', () => {
      const auth = create(JSON.stringify(SESSION));
      auth.refreshToken().subscribe();
      const pending = refreshCall();
      auth.logout();
      http.expectOne((r) => r.url.endsWith('/auth/logout')).flush(null);
      pending.flush({
        accessToken: 'access-2',
        refreshToken: 'refresh-2',
        tokenType: 'Bearer',
        roles: ['USER'],
      });

      expect(auth.isLoggedIn).toBe(false);
      expect(saved()).toBeNull();
    });
  });

  describe('cierre de sesión', () => {
    it('borra la sesión sin esperar al servidor, aunque este falle', () => {
      const auth = create(JSON.stringify(SESSION));
      auth.logout();

      expect(auth.isLoggedIn).toBe(false);
      expect(saved()).toBeNull();

      const request = http.expectOne((r) => r.url.endsWith('/auth/logout'));
      expect(request.request.body).toEqual({ refreshToken: 'refresh-1' });
      request.flush(null, { status: 500, statusText: 'Error' });
      expect(auth.isLoggedIn).toBe(false);
    });

    it('no llama al servidor si no había sesión', () => {
      create().logout();

      http.expectNone((r) => r.url.endsWith('/auth/logout'));
    });
  });
});
