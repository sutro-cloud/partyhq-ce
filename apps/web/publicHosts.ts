/**
 * The hostnames in PLAY_URL and ADMIN_SERVICE_URL. Vite's dev servers turn away any other host, so
 * these let `just dev` run behind a proxy on your own domains. Unset, only localhost and IPs work.
 */
export const publicHosts = (env: Record<string, string>): string[] =>
  [env.PLAY_URL, env.ADMIN_SERVICE_URL].filter((url): url is string => Boolean(url?.trim())).map((url) => new URL(url.trim()).hostname);
