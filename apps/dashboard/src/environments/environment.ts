/**
 * Build-time configuration used by default (production builds).
 *
 * `projectApiUrlOverride` is optional: when set, it replaces the `projectApiUrl`
 * coming from `assets/config/<repo>.json`. This allows pointing the dashboard at
 * a local proxy instead of a remote API (see `proxy.offline.mjs`).
 */
export const environment = {
  production: true,
  projectApiUrlOverride: undefined as string | undefined,
};
