import { expect, test, visit } from './support/fixtures';

const PATHS = [
  '/',
  '/explorar',
  '/profesionales',
  '/sesiones',
  '/retiros',
  '/match-bienestar',
  '/circulo-oona',
  '/favoritos',
  '/grupo-whatsapp',
  '/soporte',
  '/aviso-legal',
  '/privacidad',
  '/cookies',
  '/terminos',
  '/auth/login',
  '/auth/register',
  '/auth/recuperar',
];
const SCREENS = {
  escritorio: { width: 1280, height: 800 },
  celular: { width: 390, height: 844 },
};

for (const [name, size] of Object.entries(SCREENS)) {
  test(`páginas públicas sin errores en ${name}`, async ({ openAs, world }) => {
    test.setTimeout(180_000);
    const event = await world.onlineEvent('Evento visible');
    const page = await openAs();
    await page.setViewportSize(size);
    const problems: string[] = [];
    let current = '';
    page.on('console', (message) => {
      if (message.type() !== 'error') return;
      problems.push(`${current}: ${message.text()} ${message.location().url}`);
    });

    const paths = [...PATHS, `/evento/${event.id}`, `/profesionales/${world.profile.slug}`];
    for (const path of paths) {
      current = path;
      await visit(page, path);
      expect(new URL(page.url()).pathname, 'la ruta no redirige').toBe(path);
      await expect(page.locator('h1, h2').first(), `${path} muestra contenido`).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      if (overflow > 1) problems.push(`${path}: se desborda ${overflow}px a lo ancho`);
    }
    expect(problems).toEqual([]);
  });
}
