import { z } from 'zod';
import { AiModels, ModelName } from './ai.ts';
import { Ok, Pin, RoomName, route, Username } from './api.ts';

/** Names a room can't take: they would read as part of the site, not a party. */
export const RESERVED_ROOM_NAMES: readonly string[] = ['admin', 'api', 'app', 'help', 'host', 'login', 'play', 'root', 'support', 'tv', 'www'];

/** Someone signed in to the admin portal. */
export const Account = z.object({
  id: z.string(),
  /** Their display name as host, in every room they make. */
  name: z.string(),
  /** What they sign in with, and their host username in every room they make. */
  username: z.string(),
});
export type Account = z.infer<typeof Account>;

export const AdminMe = z.object({
  account: Account.nullable(),
  /** True until the first account exists: the app then walks whoever opens it through setting it up. */
  needsSetup: z.boolean(),
  /** Whether more people can make accounts after the first (ALLOW_MULTIPLE_ADMINS). */
  signUpOpen: z.boolean(),
});
export type AdminMe = z.infer<typeof AdminMe>;

export const RoomSummary = z.object({
  id: z.string(),
  name: z.string(),
  createdAt: z.number(),
  /** The player the room's "Open" buttons sign in as. */
  host: z.object({ name: z.string(), username: z.string() }).nullable(),
  counts: z.object({ players: z.number(), teams: z.number(), games: z.number(), gamesPlayed: z.number() }),
});
export type RoomSummary = z.infer<typeof RoomSummary>;

const PersonName = z.string().trim().min(1, 'adminNameRequired').max(40);
export const Password = z.string().min(8, 'adminPasswordTooShort').max(128, 'adminPasswordTooLong');
/** An API key as pasted: spaces around it are a copying slip. */
export const ApiKey = z.string().trim().min(20, 'adminKeyTooShort').max(400, 'adminKeyTooLong').regex(/^\S+$/, 'adminKeyHasSpaces');

/** A key the server holds, shown only by its last characters so a screen never shows the whole key. */
export const AiKeyStatus = z.object({ set: z.boolean(), last4: z.string().nullable() });
export const AiSettings = z.object({
  openai: AiKeyStatus,
  gemini: AiKeyStatus,
  /** The models every room the account owns asks for: the account's picks over the defaults. */
  models: AiModels,
});
export type AiSettings = z.infer<typeof AiSettings>;
/** How the server is set up in `.env`, shown read-only in the portal. Never the secret key itself, only where it comes from. */
export const ServerSettings = z.object({
  customDomain: z.string().nullable(),
  trustProxy: z.array(z.string()),
  allowMultipleAdmins: z.boolean(),
  secureCookies: z.boolean(),
  /** `env` when SECRET_KEY is set, `file` when the key is DATA_DIR/secret.key. */
  secretKey: z.enum(['env', 'file']),
});
export type ServerSettings = z.infer<typeof ServerSettings>;

/** A key left out stays as it is; null removes it. A model set to null goes back to its default. */
export const AiSettingsBody = z.object({
  openai: ApiKey.nullable().optional(),
  gemini: ApiKey.nullable().optional(),
  models: z
    .object({ image: ModelName.nullable(), translation: ModelName.nullable(), speech: ModelName.nullable(), video: ModelName.nullable() })
    .partial()
    .optional(),
});
export type AiSettingsBody = z.infer<typeof AiSettingsBody>;

/** A new account: who it is in its rooms, and what it signs in with. */
export const SignUpBody = z.object({ name: PersonName, username: Username, password: Password });
/** The first account, made by the setup wizard, with the AI keys it may bring. */
export const SetupBody = SignUpBody.extend({ openai: ApiKey.nullable(), gemini: ApiKey.nullable() });
/** Any password is worth checking at sign-in: rules can change after an account was made. */
export const SignInBody = z.object({ username: Username, password: z.string().min(1, 'adminPasswordRequired').max(128) });
const SignedIn = z.object({ account: Account });

/** The host's name and username are the account's, so only the PIN is per room. */
export const CreateRoomBody = z.object({ name: RoomName, hostPin: Pin });
export const RenameRoomBody = z.object({ name: RoomName });
export const HostPinBody = z.object({ pin: Pin });
export const RoomNameCheckBody = z.object({ name: z.string().max(64) });
export const RoomNameCheck = z.object({ available: z.boolean(), reason: z.string().nullable() });
export const LaunchRoomBody = z.object({ to: z.enum(['remote', 'tv']) });
export type LaunchTarget = z.infer<typeof LaunchRoomBody>['to'];

/**
 * The admin portal's HTTP contract, in the same shape as `routes`, served by the game server under `/api/admin`.
 * `auth: 'user'` means a signed-in account, and an `:id` is always one of that account's rooms.
 */
export const adminRoutes = {
  me: route({ method: 'GET', path: '/api/admin/me', auth: 'public', response: AdminMe }),
  /** Makes the first account and signs it in. Refused once any account exists. */
  setup: route({ method: 'POST', path: '/api/admin/setup', auth: 'public', body: SetupBody, response: SignedIn }),
  /** Makes another account, only with ALLOW_MULTIPLE_ADMINS on. */
  signUp: route({ method: 'POST', path: '/api/admin/auth/signup', auth: 'public', body: SignUpBody, response: SignedIn }),
  signIn: route({ method: 'POST', path: '/api/admin/auth/signin', auth: 'public', body: SignInBody, response: SignedIn }),
  logout: route({ method: 'POST', path: '/api/admin/auth/logout', auth: 'user', response: Ok }),

  getAiSettings: route({ method: 'GET', path: '/api/admin/ai', auth: 'user', response: AiSettings }),
  setAiSettings: route({ method: 'PUT', path: '/api/admin/ai', auth: 'user', body: AiSettingsBody, response: AiSettings }),

  /** The server's `.env` settings that matter to an admin, read-only. */
  serverSettings: route({ method: 'GET', path: '/api/admin/server', auth: 'user', response: ServerSettings }),

  listRooms: route({ method: 'GET', path: '/api/admin/rooms', auth: 'user', response: z.array(RoomSummary) }),
  checkRoomName: route({ method: 'POST', path: '/api/admin/rooms/check', auth: 'user', body: RoomNameCheckBody, response: RoomNameCheck }),
  createRoom: route({ method: 'POST', path: '/api/admin/rooms', auth: 'user', body: CreateRoomBody, response: RoomSummary }),
  /** Makes a room named demo (demo-2, … when taken) with three teams of four, ten library games, and lineups dealt. Every PIN is 1234. */
  createDemoRoom: route({ method: 'POST', path: '/api/admin/demo-room', auth: 'user', response: RoomSummary }),
  getRoom: route({ method: 'GET', path: '/api/admin/rooms/:id', auth: 'user', response: RoomSummary }),
  renameRoom: route({ method: 'PATCH', path: '/api/admin/rooms/:id', auth: 'user', body: RenameRoomBody, response: RoomSummary }),
  setHostPin: route({ method: 'PUT', path: '/api/admin/rooms/:id/host-pin', auth: 'user', body: HostPinBody, response: Ok }),
  /** Marks the room deleted; the server removes its files and rows within seconds. */
  deleteRoom: route({ method: 'DELETE', path: '/api/admin/rooms/:id', auth: 'user', response: Ok }),
  /** A one-minute link that signs that browser in to the game as the room's host. */
  launchRoom: route({ method: 'POST', path: '/api/admin/rooms/:id/launch', auth: 'user', body: LaunchRoomBody, response: z.object({ url: z.string() }) }),
} as const;
