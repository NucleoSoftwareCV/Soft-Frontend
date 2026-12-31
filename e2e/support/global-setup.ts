import { chromium, type FullConfig } from '@playwright/test';
import { World } from './api';

/** Crea las cuentas de la ejecución una sola vez: el backend limita los inicios de sesión por IP. */
export default async function globalSetup(config: FullConfig): Promise<void> {
  // El backend exige foto y portada, con medidas exactas, para publicar un perfil.
  const browser = await chromium.launch({ channel: config.projects[0].use.channel });
  const page = await browser.newPage({ viewport: { width: 512, height: 512 } });
  const photo = await page.screenshot();
  await page.setViewportSize({ width: 1248, height: 256 });
  const banner = await page.screenshot();
  await browser.close();
  (await World.create({ photo, banner })).save();
}
