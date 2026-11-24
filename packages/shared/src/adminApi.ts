import { z } from 'zod';
import { Ok, Pin, RoomName, route, Username } from './api.ts';

/** Names a room can't take: they would read as part of the site, not a party. */
export const RESERVED_ROOM_NAMES: readonly string[] = ['admin', 'api', 'app', 'help', 'host', 'login', 'play', 'root', 'support', 'tv', 'www'];

/** Someone signed in to the admin service. */
export const Account = z.object({
  id: z.string(),
  email: z.string(),
  /** Their display name as host. Null until set, for a password account. */
  name: z.string().nullable(),
  /** Their host username in every room they make. Null until they set it, which they must before their first room. */
  username: z.string().nullable(),
  pictureUrl: z.string().nullable(),
});
export type Account = z.infer<typeof Account>;

export const AdminMe = z.object({
  account: Account.nullable(),
  /** False until GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are set, so the sign-in page can say so. */
  googleReady: z.boolean(),
  /** Whether people can make and use email-and-password accounts (ADMIN_PASSWORD_AUTH). */
  passwordAuth: z.boolean(),
  /** Where guests open the game, for the "join at" line. */
  playUrl: z.string(),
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

const PersonName = z.string().trim().min(1, 'Add a name').max(40);

export const Email = z.string().trim().toLowerCase().max(254).pipe(z.email('Use an email address, like you@example.com'));
export const Password = z.string().min(8, 'Passwords need at least 8 characters').max(128, 'Passwords can be at most 128 characters');
export const SignUpBody = z.object({ email: Email, password: Password });
/** Who the account is in its rooms. Set once, before the first room. */
export const HostProfileBody = z.object({ name: PersonName, username: Username });
/** Any password is worth checking at sign-in: rules can change after an account was made. */
export const SignInBody = z.object({ email: Email, password: z.string().min(1, 'Type your password').max(128) });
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
 * The admin service's HTTP contract, in the same shape as `routes`. `auth: 'user'` means a
 * signed-in account, and an `:id` is always one of that account's rooms. Google sign-in is
 * two browser redirects (`/api/auth/google` and its callback), not JSON routes, so it is not here.
 */
export const adminRoutes = {
  health: route({ method: 'GET', path: '/api/health', auth: 'public', response: Ok }),
  me: route({ method: 'GET', path: '/api/me', auth: 'public', response: AdminMe }),
  /** Makes an email-and-password account and signs it in. */
  signUp: route({ method: 'POST', path: '/api/auth/signup', auth: 'public', body: SignUpBody, response: SignedIn }),
  signIn: route({ method: 'POST', path: '/api/auth/signin', auth: 'public', body: SignInBody, response: SignedIn }),
  /** Sets the account's display name and username, once. */
  setHostProfile: route({ method: 'PUT', path: '/api/account/profile', auth: 'user', body: HostProfileBody, response: SignedIn }),
  logout: route({ method: 'POST', path: '/api/auth/logout', auth: 'user', response: Ok }),

  listRooms: route({ method: 'GET', path: '/api/rooms', auth: 'user', response: z.array(RoomSummary) }),
  checkRoomName: route({ method: 'POST', path: '/api/rooms/check', auth: 'user', body: RoomNameCheckBody, response: RoomNameCheck }),
  createRoom: route({ method: 'POST', path: '/api/rooms', auth: 'user', body: CreateRoomBody, response: RoomSummary }),
  getRoom: route({ method: 'GET', path: '/api/rooms/:id', auth: 'user', response: RoomSummary }),
  renameRoom: route({ method: 'PATCH', path: '/api/rooms/:id', auth: 'user', body: RenameRoomBody, response: RoomSummary }),
  setHostPin: route({ method: 'PUT', path: '/api/rooms/:id/host-pin', auth: 'user', body: HostPinBody, response: Ok }),
  /** Marks the room deleted; the game server removes its files and rows within seconds. */
  deleteRoom: route({ method: 'DELETE', path: '/api/rooms/:id', auth: 'user', response: Ok }),
  /** A one-minute link to the play site that signs that browser in as the room's host. */
  launchRoom: route({ method: 'POST', path: '/api/rooms/:id/launch', auth: 'user', body: LaunchRoomBody, response: z.object({ url: z.string() }) }),
} as const;
