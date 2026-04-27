import { ArchivedTweet } from '../archive/parser';

export function selectExpired(
  tweets: ArchivedTweet[],
  cutoff: Date,
  alreadyDeleted: ReadonlySet<string>,
): string[] {
  const cutoffMs = cutoff.getTime();
  return tweets
    .filter((t) => t.createdAt.getTime() < cutoffMs && !alreadyDeleted.has(t.id))
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .map((t) => t.id);
}
