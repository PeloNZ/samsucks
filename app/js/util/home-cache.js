// The Home cache holds one user's hubs on one server. It paints only for that same user and server.

/**
 * @param {{ server?: string, user?: number | null } | undefined} cached
 * @param {{ server: { id: string } | null, userId: number | null }} session
 */
export function cacheFits(cached, session) {
  return (
    !!cached && !!session.server && cached.server === session.server.id && (cached.user == null ? null : cached.user) === session.userId
  );
}
