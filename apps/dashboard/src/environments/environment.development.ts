/**
 * Build-time configuration used by the default `development` configuration.
 *
 * Keep `projectApiUrlOverride` undefined to use the URL declared in the selected
 * repository config. Use the `offline` configuration to test without network.
 */
export const environment = {
  production: false,
  projectApiUrlOverride: undefined as string | undefined,
};
