import { describe, expect, it } from 'vitest';
import { usernameFromEmail } from './username.util';

describe('usernameFromEmail', () => {
  const API_RULE = /^[a-zA-Z0-9._-]{3,20}$/;

  it.each([
    'maria.fernanda.gutierrez.rojas@example.com', 'ana+oona@example.com', 'josé.núñez@example.com', '+++@example.com', 'a@example.com',
  ])('genera un username que la API acepta para %s', email => {
    expect(usernameFromEmail(email, () => 0)).toMatch(API_RULE);
    expect(usernameFromEmail(email, () => 0.999)).toMatch(API_RULE);
  });

  it('conserva la parte reconocible del correo', () => {
    expect(usernameFromEmail('qa.user@example.com', () => 0)).toBe('qa.user100');
  });
});
