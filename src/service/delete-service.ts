import fs from 'fs/promises';
import path from 'path';
import { ApiResponseError, TwitterApi } from 'twitter-api-v2';

export interface DeletedState {
  ids: Set<string>;
}

interface PersistedState {
  ids: string[];
}

export async function loadState(statePath: string): Promise<DeletedState> {
  try {
    const raw = await fs.readFile(statePath, 'utf8');
    const parsed = JSON.parse(raw) as PersistedState;
    return { ids: new Set(parsed.ids ?? []) };
  } catch (err: unknown) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      return { ids: new Set() };
    }
    throw err;
  }
}

async function persistState(statePath: string, state: DeletedState): Promise<void> {
  await fs.mkdir(path.dirname(statePath), { recursive: true });
  const payload: PersistedState = { ids: Array.from(state.ids).sort() };
  await fs.writeFile(statePath, JSON.stringify(payload, null, 2) + '\n', 'utf8');
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export interface DeleteResult {
  deleted: number;
  notFound: number;
}

export async function deleteExpired(
  client: TwitterApi,
  ids: string[],
  state: DeletedState,
  statePath: string,
): Promise<DeleteResult> {
  let deleted = 0;
  let notFound = 0;

  for (const id of ids) {
    try {
      await client.v2.deleteTweet(id);
      deleted += 1;
      console.log(`deleted ${id}`);
    } catch (err) {
      if (err instanceof ApiResponseError) {
        if (err.code === 404) {
          notFound += 1;
          console.log(`already gone ${id}`);
        } else if (err.code === 429) {
          const resetSec = err.rateLimit?.reset;
          const waitMs = resetSec
            ? Math.max(0, resetSec * 1000 - Date.now()) + 1000
            : 60_000;
          console.log(`rate limited; sleeping ${Math.ceil(waitMs / 1000)}s`);
          await persistState(statePath, state);
          await sleep(waitMs);
          try {
            await client.v2.deleteTweet(id);
            deleted += 1;
            console.log(`deleted ${id}`);
          } catch (retryErr) {
            if (retryErr instanceof ApiResponseError && retryErr.code === 404) {
              notFound += 1;
            } else {
              await persistState(statePath, state);
              throw retryErr;
            }
          }
        } else {
          await persistState(statePath, state);
          throw err;
        }
      } else {
        await persistState(statePath, state);
        throw err;
      }
    }

    state.ids.add(id);
    if ((deleted + notFound) % 10 === 0) {
      await persistState(statePath, state);
    }
  }

  await persistState(statePath, state);
  return { deleted, notFound };
}
