import { test as base, expect, type BrowserContext, type Page } from '@playwright/test';
import { assertLocal, World, type Session } from './api';

const PIXEL = '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>';

/** Sustituye todo lo que no sea local (fotos, fuentes, mapas, Google) por respuestas vacías. */
async function blockExternal(context: BrowserContext): Promise<void> {
  await context.route(
    (url) => url.protocol.startsWith('http') && !['localhost', '127.0.0.1'].includes(url.hostname),
    (route) => {
      const type = route.request().resourceType();
      if (type === 'image') return route.fulfill({ contentType: 'image/svg+xml', body: PIXEL });
      if (type === 'script') return route.fulfill({ contentType: 'text/javascript', body: '' });
      if (type === 'stylesheet') return route.fulfill({ contentType: 'text/css', body: '' });
      return route.fulfill({ status: 204 });
    },
  );
}

interface Fixtures {
  /** Abre un navegador aparte; con sesión, entra ya identificado. */
  openAs: (session?: Session) => Promise<Page>;
}

export const test = base.extend<Fixtures, { world: World }>({
  // Los datos los crea global-setup.ts una vez, aunque Playwright reinicie el proceso tras un fallo.
  world: [async ({}, use) => use(World.restore()), { scope: 'worker' }],
  openAs: async ({ browser, baseURL }, use) => {
    assertLocal(baseURL!);
    const contexts: BrowserContext[] = [];
    const pageErrors: string[] = [];
    await use(async (session) => {
      const localStorage = session
        ? [{ name: 'oona_session', value: JSON.stringify(session) }]
        : [];
      const context = await browser.newContext({
        storageState: {
          cookies: [],
          origins: [{ origin: new URL(baseURL!).origin, localStorage }],
        },
      });
      contexts.push(context);
      await blockExternal(context);
      const page = await context.newPage();
      page.on('pageerror', (error) => pageErrors.push(`${page.url()}: ${error.message}`));
      return page;
    });
    await Promise.all(contexts.map((context) => context.close()));
    expect(pageErrors, 'errores de JavaScript en la página').toEqual([]);
  },
});

export { expect };

/** Abre la ruta y espera a que Angular tome el control del HTML que llega del servidor. */
export async function visit(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
}
