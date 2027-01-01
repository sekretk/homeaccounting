/** What an API key may do; each level includes the previous ones. Client-safe. */
export const API_SCOPES = ['read', 'add', 'write'] as const;
export type ApiScope = (typeof API_SCOPES)[number];
export const SCOPE_LABEL: Record<ApiScope, string> = {
  read: 'read only',
  add: 'read & add',
  write: 'full access',
};
export const isScope = (s: string): s is ApiScope =>
  (API_SCOPES as readonly string[]).includes(s);
export const scopeAllows = (has: ApiScope, needs: ApiScope) =>
  API_SCOPES.indexOf(has) >= API_SCOPES.indexOf(needs);
