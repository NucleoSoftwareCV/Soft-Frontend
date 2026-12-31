import { newAccount } from './support/api';
import { expect, test, visit } from './support/fixtures';

test('registro, inicio y cierre de sesión', async ({ openAs }) => {
  const page = await openAs();
  const account = newAccount('Mateo');

  await visit(page, '/auth/register');
  await page.locator('#reg-firstname').fill(account.firstName);
  await page.locator('#reg-lastname').fill('Prueba');
  await page.locator('#reg-email').fill(account.email);
  await page.locator('#reg-pwd').fill(account.password);
  await page.locator('#reg-confirmpwd').fill(account.password);
  await page.getByRole('button', { name: 'Crear cuenta en Oona' }).click();
  await expect(page).not.toHaveURL(/auth\/register/);

  // Se parte de cero para comprobar el inicio de sesión por separado.
  await page.evaluate(() => localStorage.clear());
  await visit(page, '/auth/login');
  await page.locator('#email-usuario').fill(account.email);
  await page.locator('#pwd-usuario').fill('ClaveIncorrecta1?');
  await page.getByRole('button', { name: 'Entrar en Oona' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page).toHaveURL(/auth\/login/);

  await page.locator('#pwd-usuario').fill(account.password);
  await page.getByRole('button', { name: 'Entrar en Oona' }).click();
  await expect(page).not.toHaveURL(/auth\/login/);

  await visit(page, '/perfil?tab=reservas');
  await expect(page.getByRole('heading', { name: 'Mis citas 1:1' })).toBeVisible();

  await page.getByRole('button', { name: 'Mi cuenta' }).click();
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await page
    .getByRole('dialog', { name: 'Confirmar cierre de sesión' })
    .getByRole('button', { name: /cerrar sesión|salir/i })
    .click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('oona_session'))).toBeNull();

  await page.goto('/perfil?tab=reservas');
  await expect(page).toHaveURL(/auth/);
});
