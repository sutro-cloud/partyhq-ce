/**
 * The hostname in CUSTOM_DOMAIN. Vite's dev server turns away any other host, so this lets `just dev` run behind a
 * proxy on your own domain. Unset, only localhost and IPs work.
 */
export const publicHosts = (env: Record<string, string>): string[] => {
  const domain = env.CUSTOM_DOMAIN?.trim();
  if (!domain) return [];
  return [new URL(/^https?:\/\//i.test(domain) ? domain : `https://${domain}`).hostname];
};
