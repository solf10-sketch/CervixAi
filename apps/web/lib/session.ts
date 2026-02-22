/**
 * Auth state helpers — web dashboard.
 *
 * O JWT de acesso fica em um cookie httpOnly (cervixai_token) setado pelo
 * servidor Next.js em /api/auth/login. O JS nunca lê esse token.
 *
 * Um segundo cookie não-httpOnly (cervixai_authenticated=1) serve apenas como
 * flag para o client saber se o usuário está logado — não expõe o token.
 */

const AUTH_FLAG = 'cervixai_authenticated';

/** Retorna truthy se o usuário está autenticado (cookie flag presente). */
export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return document.cookie.split('; ').some((c) => c.startsWith(`${AUTH_FLAG}=`))
    ? '1'
    : null;
}

/** No-op: o cookie httpOnly é setado pelo servidor em /api/auth/login. */
export function saveToken(_token: string): void {
  // Intencional: não armazenar o token no lado do cliente.
}

/** Limpa a flag de auth do lado do cliente. O cookie httpOnly é limpo em /api/auth/logout. */
export function clearToken(): void {
  if (typeof window === 'undefined') return;
  document.cookie = `${AUTH_FLAG}=; Max-Age=0; path=/`;
}
