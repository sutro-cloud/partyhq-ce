import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';

const AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
export const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const ISSUERS = new Set(['https://accounts.google.com', 'accounts.google.com']);

/** What the browser carries from the sign-in redirect to the callback, in a short-lived cookie. */
export type Pending = { state: string; nonce: string; verifier: string };

export type GoogleProfile = { sub: string; email: string; emailVerified: boolean; name: string; picture: string | null };

const TokenResponse = z.object({ id_token: z.string() });
const IdToken = z.object({
  iss: z.string(),
  aud: z.string(),
  exp: z.number(),
  sub: z.string(),
  nonce: z.string().optional(),
  email: z.string(),
  email_verified: z.boolean().optional(),
  name: z.string().optional(),
  picture: z.string().optional(),
});

export class SignInError extends Error {}

const random = () => randomBytes(32).toString('base64url');

/**
 * Google sign-in with the authorization code flow, PKCE, and a nonce. The ID token comes straight
 * from Google's token endpoint over TLS, authenticated with our client secret, so its claims are
 * checked but its signature need not be (OpenID Connect Core 3.1.3.7).
 */
export function googleSignIn({
  clientId,
  clientSecret,
  redirectUri,
  fetch = globalThis.fetch,
  now = Date.now,
}: {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  fetch?: typeof globalThis.fetch;
  now?: () => number;
}) {
  return {
    start(): { pending: Pending; url: string } {
      const pending = { state: random(), nonce: random(), verifier: random() };
      const url = new URL(AUTHORIZE_URL);
      url.search = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: 'openid email profile',
        state: pending.state,
        nonce: pending.nonce,
        code_challenge: createHash('sha256').update(pending.verifier).digest('base64url'),
        code_challenge_method: 'S256',
        prompt: 'select_account',
      }).toString();
      return { pending, url: url.toString() };
    },

    async finish(code: string, pending: Pending): Promise<GoogleProfile> {
      const response = await fetch(TOKEN_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
          code_verifier: pending.verifier,
        }),
      });
      if (!response.ok) throw new SignInError(`Google refused the sign-in code (${response.status}).`);
      const { id_token } = TokenResponse.parse(await response.json());
      const claims = IdToken.parse(JSON.parse(Buffer.from(id_token.split('.')[1] ?? '', 'base64url').toString('utf8')));
      if (!ISSUERS.has(claims.iss) || claims.aud !== clientId) throw new SignInError('The ID token is not for this app.');
      if (claims.exp * 1000 < now()) throw new SignInError('The ID token has expired.');
      if (claims.nonce !== pending.nonce) throw new SignInError('The ID token does not match this sign-in.');
      return {
        sub: claims.sub,
        email: claims.email.toLowerCase(),
        emailVerified: claims.email_verified === true,
        name: claims.name ?? claims.email,
        picture: claims.picture ?? null,
      };
    },
  };
}

export type GoogleSignIn = ReturnType<typeof googleSignIn>;
