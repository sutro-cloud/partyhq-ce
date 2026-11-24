import {
  ApiError as ApiErrorBody,
  buildPath,
  buildQuery,
  type PathParams,
  type RouteBody,
  type RouteDef,
  type RouteQuery,
  type RouteResponse,
} from '@playgiving/shared';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

type ParamsOption<R extends RouteDef> = keyof PathParams<R['path']> extends never
  ? { params?: undefined }
  : { params: PathParams<R['path']> };
type BodyOption<R extends RouteDef> = undefined extends RouteBody<R> ? { body?: RouteBody<R> } : { body: RouteBody<R> };
type QueryOption<R extends RouteDef> = R['query'] extends undefined ? { query?: undefined } : { query?: RouteQuery<R> };

export type CallOptions<R extends RouteDef> = ParamsOption<R> & BodyOption<R> & QueryOption<R>;
type CallArgs<R extends RouteDef> =
  Record<never, never> extends CallOptions<R> ? [options?: CallOptions<R>] : [options: CallOptions<R>];

type LooseOptions = { params?: Record<string, string>; body?: unknown; query?: Record<string, string | undefined> };

function encodeBody(route: RouteDef, body: unknown): Pick<RequestInit, 'body' | 'headers'> {
  if (route.body === undefined) return {};
  if (route.body === 'multipart') {
    const form = new FormData();
    form.append('file', body as Blob);
    return { body: form };
  }
  const parsed = route.body.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new ApiError(400, issue?.message ?? 'That does not look right.');
  }
  return { body: JSON.stringify(parsed.data), headers: { 'content-type': 'application/json' } };
}

/** The one way the app talks HTTP: every call goes through the shared route table and is parsed on the way back. */
export async function call<R extends RouteDef>(route: R, ...args: CallArgs<R>): Promise<RouteResponse<R>> {
  const options = (args[0] ?? {}) as LooseOptions;
  const url = buildPath(route.path, (options.params ?? {}) as PathParams<string>) + buildQuery(options.query);
  const encoded = encodeBody(route, options.body);

  let response: Response;
  try {
    response = await fetch(url, { method: route.method, credentials: 'same-origin', ...encoded });
  } catch {
    throw new ApiError(0, "Can't reach the party server. Check the Wi-Fi.");
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = ApiErrorBody.safeParse(payload);
    throw new ApiError(response.status, error.success ? error.data.error : `Something went wrong (${response.status}).`);
  }

  const parsed = route.response.safeParse(payload);
  if (!parsed.success) {
    console.error(`Contract drift on ${route.method} ${route.path}`, parsed.error.issues);
    throw new ApiError(response.status, `The server sent an unexpected reply for ${route.method} ${route.path}.`);
  }
  return parsed.data as RouteResponse<R>;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong.';
}
