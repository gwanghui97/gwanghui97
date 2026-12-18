// TEMPORARY — removed before this branch is merged.
// Prints facts about PROFILE_STATS_TOKEN that are safe for a public log: kinds, counts, yes/no.
// Never prints a repository name, an account name, an API message or any part of the token.

const token = process.env.PROFILE_STATS_TOKEN ?? '';
const repoOwner = (process.env.GITHUB_REPOSITORY_OWNER ?? '').toLowerCase();
const say = (line: string) => console.log(`diagnose: ${line}`);

const headers = {
  Authorization: `Bearer ${token}`,
  'User-Agent': 'profile-token-diagnosis',
  'X-GitHub-Api-Version': '2022-11-28',
  Accept: 'application/vnd.github+json',
};

async function rest(path: string): Promise<{ status: number; headers: Headers; body: any }> {
  const res = await fetch(`https://api.github.com${path}`, { headers });
  let body: any = null;
  try { body = await res.json(); } catch { /* not JSON */ }
  return { status: res.status, headers: res.headers, body };
}

async function gql(query: string, variables: Record<string, unknown> = {}): Promise<{ status: number; body: any }> {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  let body: any = null;
  try { body = await res.json(); } catch { /* not JSON */ }
  return { status: res.status, body };
}

/** A label of our own for an API message, so the message itself is never printed. */
function category(message: unknown): string {
  const m = String(message ?? '');
  if (/SAML/i.test(m)) return 'saml';
  if (/lifetime/i.test(m)) return 'token-lifetime-policy';
  if (/fine-grained/i.test(m)) return 'fine-grained-policy';
  if (/not accessible by personal access token/i.test(m)) return 'not-accessible-by-token';
  if (/not accessible by integration/i.test(m)) return 'not-accessible-by-integration';
  if (/could not resolve/i.test(m)) return 'could-not-resolve';
  return 'other';
}

const tally = (items: string[]): string => {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  return [...counts].map(([k, n]) => `${k}=${n}`).join(', ') || 'none';
};

/** Field names of an error path after the list index; they come from our own query text. */
const fieldTail = (path: unknown): string => {
  const steps = Array.isArray(path) ? path.slice(4).filter((s) => typeof s === 'string' && /^[A-Za-z]{1,30}$/.test(s)) : [];
  return steps.length ? steps.join('.') : 'whole-entry';
};

async function main(): Promise<void> {
  if (!token) return say('token is empty');
  say(`token kind: ${token.startsWith('github_pat_') ? 'fine-grained' : token.startsWith('ghp_') ? 'classic' : 'other'}`);

  const user = await rest('/user');
  say(`GET /user: HTTP ${user.status}`);
  say(`token expires: ${user.headers.get('github-authentication-token-expiration') ?? 'not reported'}`);
  if (user.headers.get('x-oauth-scopes') !== null) say(`classic scopes: ${user.headers.get('x-oauth-scopes') || '(none)'}`);
  const login = typeof user.body?.login === 'string' ? user.body.login.toLowerCase() : '';
  say(`token's account is this repository's owner: ${login ? (login === repoOwner ? 'yes' : 'NO') : 'unknown'}`);

  const mine = { private: await rest('/user/repos?per_page=100&affiliation=owner&visibility=private'), public: await rest('/user/repos?per_page=100&affiliation=owner&visibility=public') };
  for (const [kind, r] of Object.entries(mine)) say(`REST own ${kind} repositories visible: HTTP ${r.status}, ${Array.isArray(r.body) ? r.body.length : 'n/a'}`);
  const others = await rest('/user/repos?per_page=100&affiliation=collaborator,organization_member');
  say(`REST repositories of other owners visible: HTTP ${others.status}, ${Array.isArray(others.body) ? `${others.body.length} (${others.body.filter((r: any) => r.private).length} private)` : 'n/a'}`);

  // One private repository of the account, never named: can its commits be read?
  const sample = Array.isArray(mine.private.body) ? mine.private.body[0] : undefined;
  if (sample) {
    const commits = await rest(`/repos/${sample.full_name}/commits?per_page=1`);
    say(`REST commits of one own private repository: HTTP ${commits.status}`);
    const one = await gql(
      'query($o: String!, $n: String!) { repository(owner: $o, name: $n) { pushedAt languages(first: 1) { totalSize } defaultBranchRef { target { ... on Commit { history(first: 1) { totalCount } } } } } }',
      { o: sample.owner.login, n: sample.name },
    );
    const repo = one.body?.data?.repository;
    say(`GraphQL same repository: HTTP ${one.status}, repository=${repo ? 'returned' : 'null'}, history=${repo?.defaultBranchRef?.target?.history ? 'returned' : 'missing'}, errors: ${tally((one.body?.errors ?? []).map((e: any) => `${e?.type}/${category(e?.message)}/${fieldTail(['', '', '', 0, ...(e?.path ?? []).slice(1)])}`))}`);
  } else {
    say('no own private repository is visible to this token through REST');
  }

  // The same listing the generator uses, plus two harmless fields.
  const id = (await gql('{ viewer { id } }')).body?.data?.viewer?.id;
  const list = await gql(
    `query($since: GitTimestamp!, $id: ID!) { viewer { repositories(first: 50, isFork: false,
      ownerAffiliations: [OWNER, COLLABORATOR, ORGANIZATION_MEMBER], orderBy: {field: PUSHED_AT, direction: DESC}) {
      nodes { isPrivate owner { id } pushedAt
        languages(first: 20, orderBy: {field: SIZE, direction: DESC}) { totalSize edges { size node { name color } } }
        defaultBranchRef { target { ... on Commit { history(since: $since, author: {id: $id}) { totalCount } } } } } } } }`,
    { since: new Date(Date.now() - 365 * 86_400_000).toISOString().replace(/\.\d{3}Z$/, 'Z'), id },
  );
  const nodes: any[] = list.body?.data?.viewer?.repositories?.nodes ?? [];
  const errors: any[] = list.body?.errors ?? [];
  const readable = nodes.filter((n) => n !== null);
  say(`GraphQL listing: HTTP ${list.status}, entries=${nodes.length}, null=${nodes.length - readable.length}, errors=${errors.length}`);
  say(`listing error types: ${tally(errors.map((e) => String(e?.type)).map((t) => (/^[A-Z_]+$/.test(t) ? t : 'UNKNOWN')))}`);
  say(`listing error kinds: ${tally(errors.map((e) => category(e?.message)))}`);
  say(`listing refused at: ${tally(errors.map((e) => fieldTail(e?.path)))}`);
  say(`listing readable entries: ${readable.length} (${readable.filter((n) => n.isPrivate).length} private, ${readable.filter((n) => n.owner?.id === id).length} owned by the token's account, ${readable.filter((n) => n.defaultBranchRef?.target?.history).length} with commit history)`);
}

try {
  await main();
} catch (error) {
  say(`stopped early: ${error instanceof Error ? error.name : 'unknown error'}`);
}
