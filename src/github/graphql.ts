export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

const ENDPOINT = 'https://api.github.com/graphql';

/** One entry of a response's `errors`, reduced to what is safe to keep: never the message. */
export interface ApiError {
  /** GitHub's machine-readable type such as FORBIDDEN, or UNKNOWN. */
  type: string;
  /** Where in the response the error applies, e.g. ['viewer', 'repositories', 'nodes', 3]. */
  path: (string | number)[];
}

/*
 * Error messages never include what GitHub sent back: an API error can quote a private repository's
 * name, and these messages end up in a public workflow log. Only the HTTP status or the error's
 * machine-readable type is reported.
 */

function toApiError(raw: unknown): ApiError {
  const { type, path } = (typeof raw === 'object' && raw !== null ? raw : {}) as { type?: unknown; path?: unknown };
  return {
    type: typeof type === 'string' && /^[A-Z_]+$/.test(type) ? type : 'UNKNOWN',
    path: Array.isArray(path) ? path.filter((step): step is string | number => typeof step === 'string' || typeof step === 'number') : [],
  };
}

async function request(
  query: string,
  variables: Record<string, unknown>,
  token: string,
  fetchImpl: FetchLike,
): Promise<{ data: unknown; errors: ApiError[] }> {
  const res = await fetchImpl(ENDPOINT, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'gwanghui97-profile',
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) throw new Error(`GitHub API HTTP ${res.status}`);

  let payload: unknown;
  try {
    payload = await res.json();
  } catch {
    // The parser's own message quotes the start of the body.
    throw new Error('GitHub API error: BAD_RESPONSE');
  }
  if (typeof payload !== 'object' || payload === null) throw new Error('GitHub API error: BAD_RESPONSE');

  const { data, errors } = payload as { data?: unknown; errors?: unknown };
  return { data: data ?? null, errors: Array.isArray(errors) ? errors.map(toApiError) : [] };
}

/** Runs one GraphQL request and returns its `data`. Any error in the response is a failure. */
export async function graphql<T>(
  query: string,
  variables: Record<string, unknown>,
  token: string,
  fetchImpl: FetchLike = fetch,
): Promise<T> {
  const { data, errors } = await request(query, variables, token, fetchImpl);
  if (errors.length > 0) throw new Error(`GitHub API error: ${errors[0].type}`);
  if (data === null) throw new Error('GitHub API error: NO_DATA');
  return data as T;
}

/**
 * Like graphql(), but a response that has data is returned together with its errors, for the
 * caller to decide which of them it can live with. Fails only when there is no data at all.
 */
export async function graphqlPartial<T>(
  query: string,
  variables: Record<string, unknown>,
  token: string,
  fetchImpl: FetchLike = fetch,
): Promise<{ data: T; errors: ApiError[] }> {
  const { data, errors } = await request(query, variables, token, fetchImpl);
  if (data === null) throw new Error(`GitHub API error: ${errors[0]?.type ?? 'NO_DATA'}`);
  return { data: data as T, errors };
}
