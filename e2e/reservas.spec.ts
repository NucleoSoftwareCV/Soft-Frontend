import type { Page } from '@playwright/test';
import { MEETING_URL } from './support/api';
import { expect, test, visit } from './support/fixtures';

const bookingCard = (page: Page, title: string) =>
  page.locator('.saved-card--booking').filter({ hasText: title });

async function payWithCard(page: Page, number: string): Promise<void> {
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Número de tarjeta').fill(number);
  await dialog.getByLabel('Fecha de expiración').fill('12/30');
  await dialog.getByLabel('CVV').fill('123');
  await dialog.getByLabel('Nombre del titular').fill('Lucia Prueba');
  await dialog.getByRole('button', { name: 'Confirmar pago' }).click();
}

test('reservar, aceptar, pagar y ver el enlace de la reunión', async ({ openAs, world }) => {
  const event = await world.onlineEvent('Respiración consciente');
  const client = await openAs(world.client);

  await visit(client, `/evento/${event.id}`);
  await client.getByRole('button', { name: 'Solicitar reserva' }).first().click();
  await client.getByRole('dialog').getByRole('button', { name: 'Enviar solicitud' }).click();
  await expect(client.getByText('Solicitud enviada correctamente')).toBeVisible();

  await visit(client, '/perfil?tab=reservas');
  const card = bookingCard(client, event.title);
  await expect(card).toContainText('Pendiente');
  await expect(card.getByRole('link', { name: 'Unirse a la reunión' })).toHaveCount(0);

  const professional = await openAs(world.professional);
  await visit(professional, '/profesional?seccion=reservations');
  const row = professional.getByRole('row').filter({ hasText: event.title });
  await row.getByRole('button', { name: /Ver reserva/ }).click();
  await professional.getByRole('button', { name: 'Aceptar reserva' }).click();
  await professional.getByRole('button', { name: 'Confirmar decisión' }).click();
  await expect(row).toContainText('Aceptada');

  await visit(client, '/perfil?tab=reservas');
  await expect(card.getByRole('button', { name: 'Pagar reserva' })).toBeVisible();
  await expect(card.getByRole('link', { name: 'Unirse a la reunión' })).toHaveCount(0);
  await card.getByRole('button', { name: 'Pagar reserva' }).click();
  await payWithCard(client, '4111111111111111');
  await expect(client.getByRole('heading', { name: '¡Tu reserva está confirmada!' })).toBeVisible();
  await client.getByRole('button', { name: 'Entendido' }).click();

  await expect(card).toContainText('Confirmada y pagada');
  await expect(card.getByRole('link', { name: 'Unirse a la reunión' })).toHaveAttribute(
    'href',
    MEETING_URL,
  );
});

test('un pago rechazado se puede reintentar', async ({ openAs, world }) => {
  const event = await world.onlineEvent('Yoga suave');
  await world.acceptedBooking(event);
  const client = await openAs(world.client);
  await visit(client, '/perfil?tab=reservas');
  const card = bookingCard(client, event.title);

  await card.getByRole('button', { name: 'Pagar reserva' }).click();
  await payWithCard(client, '4111222233334444');
  await expect(client.getByRole('dialog').getByRole('alert')).toContainText(/fondos|rechaz/i);

  await payWithCard(client, '4111111111111111');
  await expect(client.getByRole('heading', { name: '¡Tu reserva está confirmada!' })).toBeVisible();
  await client.getByRole('button', { name: 'Entendido' }).click();
  await expect(card).toContainText('Confirmada y pagada');
});

test('cancelar una reserva antes de pagar', async ({ openAs, world }) => {
  const event = await world.onlineEvent('Meditación guiada');
  await world.acceptedBooking(event);
  const client = await openAs(world.client);
  await visit(client, '/perfil?tab=reservas');
  const card = bookingCard(client, event.title);

  await card.getByRole('button', { name: 'Cancelar reserva' }).click();
  await client.getByRole('alertdialog').getByRole('button', { name: 'Cancelar reserva' }).click();
  await expect(card).toContainText('Cancelada');
  await expect(card.getByRole('button', { name: 'Pagar reserva' })).toHaveCount(0);
});

test('pedir un reembolso, aprobarlo y ver el resultado', async ({ openAs, world }) => {
  const event = await world.onlineEvent('Sonido y calma');
  const { orderCode } = await world.paidBooking(event);

  const client = await openAs(world.client);
  await visit(client, '/soporte/reembolsos/nuevo');
  const operation = client.locator('select[name="transaction"]');
  const option = operation.locator('option').filter({ hasText: orderCode });
  await operation.selectOption((await option.getAttribute('value'))!);
  await client.locator('input[name="amount"]').fill('20');
  await client.locator('select[name="reason"]').selectOption({ index: 1 });
  await client.locator('textarea[name="description"]').fill('No podré asistir.');
  await client.getByRole('button', { name: 'Enviar solicitud' }).click();
  await expect(client).not.toHaveURL(/reembolsos\/nuevo/);

  // El pago se identifica por su número para no decidir sobre la solicitud de otra prueba.
  await visit(client, '/soporte/reembolsos');
  const payment = await client
    .getByText(/^Pago #\d+$/)
    .first()
    .innerText();

  const admin = await openAs(world.admin);
  await visit(admin, '/admin/soporte/reembolsos');
  const request = admin.getByRole('row').filter({ has: admin.getByText(payment, { exact: true }) });
  await request.getByRole('button', { name: 'Ver detalle' }).click();
  await admin.getByRole('button', { name: 'Iniciar evaluación' }).click();
  await expect(admin.getByRole('button', { name: 'Iniciar evaluación' })).toHaveCount(0);
  await admin.locator('input[name="approved"]').fill('20');
  await admin.locator('textarea[name="reason"]').fill('Corresponde');
  await admin.getByRole('button', { name: 'Aprobar' }).click();
  await expect(admin.getByText('Decisión registrada · Aprobado')).toBeVisible();

  await visit(client, '/perfil?tab=reservas');
  const card = bookingCard(client, event.title);
  await expect(card).toContainText('Reembolso aprobado');
  await expect(card.getByRole('link', { name: 'Unirse a la reunión' })).toHaveCount(0);
});
