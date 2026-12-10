const MAX_USERNAME = 20;
const SUFFIX_LENGTH = 3;

/** Username a partir del correo que respeta las reglas de la API: 3 a 20 caracteres de [a-zA-Z0-9._-]. */
export function usernameFromEmail(email: string, random = Math.random): string {
  const base = email.split('@')[0]
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .slice(0, MAX_USERNAME - SUFFIX_LENGTH) || 'oona';
  return base + Math.floor(100 + random() * 900);
}
