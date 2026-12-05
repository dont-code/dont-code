/**
 * Build-time configuration used by the `offline` configuration.
 *
 * The URL below is a hard-coded proxy handled by `proxy.offline.mjs` in the
 * Angular dev server. It returns a fixed list of apps, so the dashboard list
 * page can be tested without any internet access.
 */
export const environment = {
  production: false,
  projectApiUrlOverride: '/offline-api/project',
};
