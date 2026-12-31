/** Prepara datos de prueba por la API. Solo funciona contra un backend local. */
const API = process.env['E2E_API_URL'] ?? 'http://localhost:8083';

export function assertLocal(url: string): void {
  if (!['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname)) {
    throw new Error(`Las pruebas de navegador solo se ejecutan en local, no contra ${url}`);
  }
}
assertLocal(API);

export interface Session {
  token: string;
  refreshToken: string;
  roles: string[];
}
export interface Account {
  email: string;
  firstName: string;
  password: string;
}
export interface EventData {
  id: number;
  occurrenceId: number;
  title: string;
}

export const MEETING_URL = 'https://zoom.us/j/99887766';
export const MEET_URL = 'https://meet.google.com/abc-defg-hij';
const DAY = 24 * 60 * 60 * 1000;

let counter = 0;
export const unique = () => `${Date.now().toString(36)}${counter++}`;

// Las respuestas se usan solo para preparar datos; no merece la pena tiparlas una a una.
async function call<T = any>(
  method: string,
  path: string,
  body?: unknown,
  session?: Session,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(API + path, {
      method,
      headers: {
        ...(!(body instanceof FormData) && { 'Content-Type': 'application/json' }),
        ...(session && { Authorization: `Bearer ${session.token}` }),
      },
      body: body === undefined || body instanceof FormData ? body : JSON.stringify(body),
    });
  } catch {
    throw new Error(`No hay backend en ${API}. Levántalo antes de ejecutar las pruebas.`);
  }
  const text = await response.text();
  if (response.status === 429) {
    throw new Error('El backend alcanzó su límite de intentos. Reinícialo o espera 15 minutos.');
  }
  if (!response.ok) throw new Error(`${method} ${path} → ${response.status} ${text.slice(0, 300)}`);
  return (text ? JSON.parse(text) : undefined) as T;
}

const login = (account: Account) =>
  call<Session>('POST', '/api/auth/login', { username: account.email, password: account.password });

export function newAccount(firstName: string): Account {
  const id = unique();
  return {
    email: `${firstName.toLowerCase()}.${id}@example.test`,
    firstName,
    password: `Clave1?${id}`,
  };
}

async function register(firstName: string): Promise<Account> {
  const account = newAccount(firstName);
  await call('POST', '/api/auth/register', {
    username: account.email.split('@')[0].replace('.', '_'),
    firstName,
    lastName: 'Prueba',
    email: account.email,
    password: account.password,
  });
  return account;
}

/** Cuentas y catálogos que comparten todas las pruebas de una ejecución. */
export class World {
  private constructor(
    readonly admin: Session,
    readonly client: Session,
    readonly professional: Session,
    readonly profile: { id: number; slug: string; publicName: string },
    private readonly categoryId: number,
    private readonly experienceTypeId: number,
  ) {}

  static async create(images: { photo: Buffer; banner: Buffer }): Promise<World> {
    const username = process.env['E2E_ADMIN_USER'];
    const password = process.env['E2E_ADMIN_PASSWORD'];
    if (!username || !password) {
      throw new Error(
        'Faltan E2E_ADMIN_USER y E2E_ADMIN_PASSWORD. Copia e2e/.env.example a e2e/.env.',
      );
    }
    const admin = await call<Session>('POST', '/api/v1/auth/admin/login', { username, password });
    const client = await login(await register('Lucia'));

    const professionalAccount = await register('Ana');
    const applicant = await login(professionalAccount);
    const [city] = await call('GET', '/api/v1/cities');
    const application = await call(
      'PUT',
      '/api/v1/professional-applications/me',
      {
        fullName: 'Ana Prueba',
        cityId: city.id,
        professionalType: 'OTRO',
        whatsappPhone: '+51987654321',
        motivation: 'Prueba local',
        privacyAccepted: true,
      },
      applicant,
    );
    await call(
      'PATCH',
      `/api/v1/admin/professional-applications/${application.id}/decision`,
      { status: 'APROBADO' },
      admin,
    );
    // Se vuelve a entrar para recibir el rol de profesional.
    const professional = await login(professionalAccount);
    await call(
      'PATCH',
      '/api/v1/specialist-profiles/me',
      { biography: 'Calma y bienestar.', description: 'Respiración y meditación.' },
      professional,
    );
    for (const [name, image] of Object.entries(images)) {
      const form = new FormData();
      form.append('file', new Blob([new Uint8Array(image)], { type: 'image/png' }), `${name}.png`);
      await call('POST', `/api/v1/specialist-profiles/me/${name}`, form, professional);
    }
    await call('PATCH', '/api/v1/specialist-profiles/me/publish', undefined, professional);
    const profile = await call('GET', '/api/v1/specialist-profiles/me', undefined, professional);
    const [category] = await call('GET', '/api/v1/categories');
    const [experienceType] = await call('GET', '/api/v1/experience-types');
    return new World(admin, client, professional, profile, category.id, experienceType.id);
  }

  /** Pasa los datos a los procesos de prueba por el entorno: las sesiones no se escriben en disco. */
  save(): void {
    process.env['E2E_WORLD'] = JSON.stringify(this);
  }

  static restore(): World {
    const saved: World = JSON.parse(process.env['E2E_WORLD']!);
    return new World(
      saved.admin,
      saved.client,
      saved.professional,
      saved.profile,
      saved.categoryId,
      saved.experienceTypeId,
    );
  }

  async onlineEvent(name: string): Promise<EventData> {
    const title = `${name} ${unique()}`;
    const startsAt = Date.now() + 5 * DAY;
    const created = await call(
      'POST',
      '/api/v1/events',
      {
        event: {
          title,
          summary: 'Resumen',
          description: 'Taller de prueba',
          includes: [],
          highlights: [],
          whatToBring: [],
          modality: 'ONLINE',
          priceFrom: 20,
          currency: 'PEN',
          categoryId: this.categoryId,
          experienceTypeId: this.experienceTypeId,
          specialistId: this.profile.id,
        },
        occurrence: {
          startsAt: new Date(startsAt).toISOString(),
          endsAt: new Date(startsAt + 60 * 60 * 1000).toISOString(),
          capacity: 10,
          meetingLink: { platform: 'ZOOM', meetingUrl: MEETING_URL },
        },
      },
      this.professional,
    );
    const id: number = created.event.id;
    await call('PATCH', `/api/v1/events/${id}/status`, { status: 'PUBLICADO' }, this.professional);
    return { id, occurrenceId: created.occurrence?.id ?? created.occurrences[0].id, title };
  }

  /** Reserva hecha por la clienta y aceptada por la profesional, pendiente de pago. */
  async acceptedBooking(event: EventData): Promise<{ orderCode: string }> {
    const order = await call(
      'POST',
      '/api/v1/payments/checkout/orders',
      { items: [{ itemType: 'EVENTO', referenceId: event.occurrenceId, quantity: 1 }] },
      this.client,
    );
    const bookings = await call(
      'GET',
      '/api/v1/payments/checkout/bookings/me',
      undefined,
      this.client,
    );
    const { code } = bookings.find((booking: { eventId: number }) => booking.eventId === event.id);
    await call(
      'PATCH',
      `/api/v1/bookings/professional/me/${code}/status`,
      { status: 'ACEPTADA' },
      this.professional,
    );
    return { orderCode: order.orderCode ?? order.code };
  }

  async paidBooking(event: EventData): Promise<{ orderCode: string }> {
    const order = await this.acceptedBooking(event);
    await call(
      'POST',
      `/api/v1/payments/checkout/orders/${order.orderCode}/pay`,
      {
        method: 'TARJETA',
        cardNumber: '4111111111111111',
        cardHolder: 'Lucia Prueba',
        cardExpiration: '12/30',
        cardCvv: '123',
      },
      this.client,
    );
    return order;
  }

  /** Servicio 1 a 1 por videollamada, con horario todos los días. */
  async oneToOneService(name: string): Promise<{ id: number; title: string }> {
    const title = `${name} ${unique()}`;
    const service = await call(
      'POST',
      '/api/v1/one-to-one-services',
      {
        title,
        description: 'Sesión de prueba',
        durationMinutes: 60,
        modality: 'ONLINE',
        price: 50,
        currency: 'PEN',
        status: 'PUBLICADO',
        workTopics: [],
        techniques: [],
      },
      this.professional,
    );
    const validFrom = dateInPeru(0);
    for (let dayOfWeek = 1; dayOfWeek <= 7; dayOfWeek++) {
      await call(
        'POST',
        '/api/v1/professional-agenda/availability',
        {
          dayOfWeek,
          startTime: '09:00',
          endTime: '12:00',
          validFrom,
          breakMinutes: 0,
          virtualUrl: MEET_URL,
        },
        this.professional,
      );
    }
    return { id: service.id, title };
  }
}

/** Fecha en Perú dentro de unos días, como AAAA-MM-DD. */
export const dateInPeru = (days: number) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(Date.now() + days * DAY);
