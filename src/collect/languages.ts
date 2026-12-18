import { graphql, graphqlPartial } from '../github/graphql.ts';
import type { ApiError, FetchLike } from '../github/graphql.ts';
import type { RepoActivity, RepoScan } from '../types.ts';

const PAGE_SIZE = 50;
const MAX_PAGES = 40;

// Deliberately asks for no repository name, owner or address: the result of this query is logged
// nowhere, but what is never fetched cannot leak.
const REPOSITORIES = `query($since: GitTimestamp!, $id: ID!, $cursor: String) { viewer {
  repositories(first: ${PAGE_SIZE}, after: $cursor, isFork: false,
    ownerAffiliations: [OWNER, COLLABORATOR, ORGANIZATION_MEMBER], orderBy: {field: PUSHED_AT, direction: DESC}) {
    pageInfo { hasNextPage endCursor }
    nodes { pushedAt
      languages(first: 20, orderBy: {field: SIZE, direction: DESC}) { totalSize edges { size node { name color } } }
      defaultBranchRef { target { ... on Commit { history(since: $since, author: {id: $id}) { totalCount } } } } } } } }`;

interface RepositoryNode {
  pushedAt: string | null;
  languages: { edges: { size: number; node: { name: string; color: string | null } }[] | null } | null;
  /** null for an empty repository. */
  defaultBranchRef: { target: { history?: { totalCount: number } } | null } | null;
}

interface RepositoriesPage {
  viewer: {
    repositories: {
      pageInfo: { hasNextPage: boolean; endCursor: string | null };
      nodes: (RepositoryNode | null)[];
    } | null;
  } | null;
}

/**
 * Positions in a page's `nodes` that the token was refused. A token limited to some repositories
 * (a fine-grained one cannot read another owner's private repository) gets FORBIDDEN for those
 * entries, or for one field of them, and the rest of the page as usual. Any other error, or a
 * refusal that cannot be pinned to one entry, means the page cannot be trusted.
 */
function refusedEntries(errors: ApiError[]): Set<number> {
  const refused = new Set<number>();
  for (const error of errors) {
    const [a, b, c, index] = error.path;
    if (error.type !== 'FORBIDDEN' || a !== 'viewer' || b !== 'repositories' || c !== 'nodes' || typeof index !== 'number') {
      throw new Error(`GitHub API error: ${error.type}`);
    }
    refused.add(index);
  }
  return refused;
}

/**
 * For every non-fork repository the token can see that was pushed since `sinceIso`: how many commits
 * the token's owner authored on the default branch since then, and the repository's language sizes.
 */
export async function collectRepoActivity(token: string, o: { sinceIso: string }, fetchImpl?: FetchLike): Promise<RepoScan> {
  const since = Date.parse(o.sinceIso);
  const pushedSince = (node: RepositoryNode | null | undefined) => !!node?.pushedAt && Date.parse(node.pushedAt) >= since;

  const { viewer } = await graphql<{ viewer: { id: string } }>('{ viewer { id } }', {}, token, fetchImpl);
  const repos: RepoActivity[] = [];
  let scanned = 0;
  let unreadable = 0;
  let cursor: string | null = null;
  for (let page = 0; page < MAX_PAGES; page++) {
    // Annotated because `cursor` is fed from this very response, which the type checker cannot untangle by itself.
    const response: { data: RepositoriesPage; errors: ApiError[] } =
      await graphqlPartial<RepositoriesPage>(REPOSITORIES, { since: o.sinceIso, id: viewer.id, cursor }, token, fetchImpl);
    const refused = refusedEntries(response.errors);
    const list = response.data.viewer?.repositories;
    if (!list) throw new Error('GitHub API error: NO_DATA');
    const { nodes, pageInfo } = list;

    scanned += nodes.length;
    nodes.forEach((node, i) => {
      if (!node || refused.has(i)) {
        unreadable++;
        return;
      }
      if (!pushedSince(node) || !node.defaultBranchRef) return;
      repos.push({
        commits: node.defaultBranchRef.target?.history?.totalCount ?? 0,
        languages: (node.languages?.edges ?? []).map((edge) => ({ name: edge.node.name, color: edge.node.color, bytes: edge.size })),
      });
    });

    // Newest push first, so once a page ends on a repository that is too old, the rest are too.
    // A refused entry has no date, so the last entry that has one decides.
    const lastDated = nodes.findLast((node) => node !== null);
    if (!pageInfo.hasNextPage || (lastDated !== undefined && !pushedSince(lastDated))) break;
    cursor = pageInfo.endCursor;
  }
  return { repos, scanned, unreadable };
}
