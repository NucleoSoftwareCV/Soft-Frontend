import { dateInPeru, MEET_URL, MEETING_URL, unique } from './support/api';
import { expect, test, visit } from './support/fixtures';

test('la profesional crea y publica un evento', async ({ openAs, world }) => {
  const title = `Taller de porteo ${unique()}`;
  const page = await openAs(world.professional);
  await visit(page, '/profesional?seccion=events');
  await page.getByRole('button', { name: 'Nuevo evento' }).click();

  const form = page.getByRole('dialog', { name: 'Crear evento' });
  await form.locator('input[name="eventTitle"]').fill(title);
  await form.locator('select[name="eventCategory"]').selectOption({ index: 1 });
  await form.locator('select[name="eventExperienceType"]').selectOption({ index: 1 });
  await form.locator('select[name="eventStatus"]').selectOption('BORRADOR');
  await form.locator('textarea[name="eventDescription"]').fill('Aprende a portear con seguridad.');
  await form.getByRole('button', { name: 'Siguiente' }).click();

  await form.getByRole('button', { name: 'Online' }).click();
  await form.locator('input[name="eventPrice"]').fill('35');
  await form.getByRole('button', { name: 'Siguiente' }).click();

  await form.locator('input[name="eventStarts"]').fill(`${dateInPeru(8)}T18:00`);
  await form.locator('input[name="eventEnds"]').fill(`${dateInPeru(8)}T19:30`);
  await form.locator('input[name="eventCapacity"]').fill('12');
  await form.locator('input[name="eventMeeting"]').fill(MEETING_URL);
  await form.getByRole('button', { name: 'Siguiente' }).click();
  await form.getByRole('button', { name: 'Crear evento' }).click();
  await expect(page.getByText('Evento creado como borrador.')).toBeVisible();

  const item = page
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: title }) });
  await expect(item).toContainText('BORRADOR');
  await item.getByRole('button', { name: 'Publicar' }).click();
  await expect(item).toContainText('PUBLICADO');

  const visitor = await openAs();
  await visit(visitor, `/profesionales/${world.profile.slug}`);
  await expect(visitor.getByText(title).first()).toBeVisible();
});

test('cita 1 a 1: solicitar, aceptar, pagar y entrar', async ({ openAs, world }) => {
  const service = await world.oneToOneService('Acompañamiento');
  const client = await openAs(world.client);
  await visit(client, `/sesiones/${service.id}`);
  await client.getByRole('button', { name: 'Reservar una cita' }).click();

  const request = client.getByRole('region', { name: 'Solicitar una cita' });
  await request.getByRole('button', { name: 'Videollamada' }).click();
  await request.locator('input[name="date"]').fill(dateInPeru(7));
  await request.getByRole('button', { name: /^10:00/ }).click();
  await request.locator('textarea[name="reason"]').fill('Quiero dormir mejor.');
  await request.getByRole('button', { name: 'Revisar solicitud' }).click();
  await request.getByRole('button', { name: 'Enviar solicitud' }).click();
  await expect(request).toContainText('Pendiente de aceptación');

  const professional = await openAs(world.professional);
  await visit(professional, '/profesional?seccion=agenda');
  await professional
    .getByRole('navigation', { name: 'Vista de agenda' })
    .getByRole('button', { name: 'Pendientes' })
    .click();
  const pending = professional.getByRole('article').filter({ hasText: service.title });
  await pending.getByRole('button', { name: 'Aceptar' }).click();
  await expect(pending.getByRole('button', { name: 'Aceptar' })).toHaveCount(0);

  await visit(client, '/perfil?tab=reservas');
  const card = client.getByRole('article').filter({ hasText: service.title });
  await expect(card.getByRole('button', { name: 'Pagar cita' })).toBeVisible();
  await expect(card.getByRole('link', { name: 'Entrar a Google Meet' })).toHaveCount(0);
  await card.getByRole('button', { name: 'Pagar cita' }).click();
  const dialog = client.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Yape' }).click();
  await dialog.getByLabel('Número de celular').fill('999888777');
  await dialog.getByLabel('Código de aprobación').fill('123456');
  await dialog.getByRole('button', { name: 'Confirmar pago' }).click();
  await expect(client.getByRole('heading', { name: '¡Tu reserva está confirmada!' })).toBeVisible();
  await client.getByRole('button', { name: 'Entendido' }).click();

  await card.getByText('Ver detalle').click();
  await expect(card.getByRole('link', { name: 'Entrar a Google Meet' })).toHaveAttribute(
    'href',
    MEET_URL,
  );
});
