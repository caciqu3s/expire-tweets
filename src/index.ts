import 'dotenv/config';
import { makeClient } from './config/twitter-client.config';
import { loadArchive } from './archive/parser';
import { selectExpired } from './expiry/filter';
import { deleteExpired, loadState } from './service/delete-service';

const ARCHIVE_PATH = process.env.ARCHIVE_PATH ?? './data/tweets.js';
const STATE_PATH = process.env.STATE_PATH ?? './state/deleted-ids.json';
const CUTOFF_DATE = process.env.CUTOFF_DATE ?? '2023-01-01T00:00:00Z';
const MAX_DELETES_PER_RUN = Number(process.env.MAX_DELETES_PER_RUN ?? 50);

async function main(): Promise<void> {
  const cutoff = new Date(CUTOFF_DATE);
  if (Number.isNaN(cutoff.getTime())) {
    throw new Error(`Invalid CUTOFF_DATE: ${CUTOFF_DATE}`);
  }

  const client = makeClient();
  const tweets = await loadArchive(ARCHIVE_PATH);
  const state = await loadState(STATE_PATH);

  const candidates = selectExpired(tweets, cutoff, state.ids);
  const targets = candidates.slice(0, MAX_DELETES_PER_RUN);
  const capHit = candidates.length > targets.length;

  console.log(
    `archive=${tweets.length} pre-cutoff=${candidates.length} this-run=${targets.length} cutoff=${cutoff.toISOString()}`,
  );

  if (targets.length === 0) {
    console.log('Nothing to delete.');
    return;
  }

  const result = await deleteExpired(client, targets, state, STATE_PATH);
  console.log(`done deleted=${result.deleted} notFound=${result.notFound}`);

  if (capHit) {
    const remaining = candidates.length - targets.length;
    console.log(`${remaining} more remain — re-run the workflow to continue.`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
