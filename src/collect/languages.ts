import { graphql } from '../github/graphql.ts';
import type { FetchLike } from '../github/graphql.ts';
import type { RepoActivity } from '../types.ts';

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
    };
  };
}

/**
 * For every non-fork repository the token can see that was pushed since `sinceIso`: how many commits
 * the token's owner authored on the default branch since then, and the repository's language sizes.
 */
export async function collectRepoActivity(token: string, o: { sinceIso: string }, fetchImpl?: FetchLike): Promise<RepoActivity[]> {
  const since = Date.parse(o.sinceIso);
  const pushedSince = (node: RepositoryNode | null | undefined) => !!node?.pushedAt && Date.parse(node.pushedAt) >= since;

  const { viewer } = await graphql<{ viewer: { id: string } }>('{ viewer { id } }', {}, token, fetchImpl);
  const activity: RepoActivity[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < MAX_PAGES; page++) {
    const data: RepositoriesPage = await graphql<RepositoriesPage>(REPOSITORIES, { since: o.sinceIso, id: viewer.id, cursor }, token, fetchImpl);
    const { nodes, pageInfo } = data.viewer.repositories;
    for (const node of nodes) {
      if (!node || !pushedSince(node) || !node.defaultBranchRef) continue;
      activity.push({
        commits: node.defaultBranchRef.target?.history?.totalCount ?? 0,
        languages: (node.languages?.edges ?? []).map((edge) => ({ name: edge.node.name, color: edge.node.color, bytes: edge.size })),
      });
    }
    // Newest push first, so once a page ends on a repository that is too old, the rest are too.
    if (!pageInfo.hasNextPage || !pushedSince(nodes[nodes.length - 1])) break;
    cursor = pageInfo.endCursor;
  }
  return activity;
}
