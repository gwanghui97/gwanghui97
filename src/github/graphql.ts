export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

const ENDPOINT = 'https://api.github.com/graphql';

/**
 * Runs one GraphQL request and returns its `data`.
 *
 * Error messages never include what GitHub sent back: an API error can quote a private repository's
 * name, and these messages end up in a public workflow log. Only the HTTP status or the error's
 * machine-readable type is reported.
 */
export async function graphql<T>(
  query: string,
  variables: Record<string, unknown>,
  token: string,
  fetchImpl: FetchLike = fetch,
): Promise<T> {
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

  const { data, errors } = payload as { data?: T | null; errors?: unknown };
  if (Array.isArray(errors) && errors.length > 0) {
    const type = (errors[0] as { type?: unknown } | null)?.type;
    throw new Error(`GitHub API error: ${typeof type === 'string' && /^[A-Z_]+$/.test(type) ? type : 'UNKNOWN'}`);
  }
  if (data == null) throw new Error('GitHub API error: NO_DATA');
  return data;
}
