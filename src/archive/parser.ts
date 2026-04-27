import fs from 'fs/promises';
import path from 'path';

export interface ArchivedTweet {
  id: string;
  createdAt: Date;
}

interface RawArchiveEntry {
  tweet: {
    id_str: string;
    created_at: string;
  };
}

const ASSIGNMENT_PREFIX = /^window\.YTD\.tweets\.part\d+\s*=\s*/;

function parseArchiveContents(contents: string): ArchivedTweet[] {
  const json = contents.replace(ASSIGNMENT_PREFIX, '').trimEnd().replace(/;$/, '');
  const entries = JSON.parse(json) as RawArchiveEntry[];
  return entries.map((entry) => ({
    id: entry.tweet.id_str,
    createdAt: new Date(entry.tweet.created_at),
  }));
}

export async function loadArchive(archivePath: string): Promise<ArchivedTweet[]> {
  const stat = await fs.stat(archivePath).catch(() => null);
  if (!stat) {
    throw new Error(`Archive file not found: ${archivePath}`);
  }

  if (stat.isDirectory()) {
    const files = (await fs.readdir(archivePath))
      .filter((f) => /^tweets.*\.js$/.test(f))
      .sort();
    if (files.length === 0) {
      throw new Error(`No tweets*.js files found in ${archivePath}`);
    }
    const all: ArchivedTweet[] = [];
    for (const f of files) {
      const contents = await fs.readFile(path.join(archivePath, f), 'utf8');
      all.push(...parseArchiveContents(contents));
    }
    return all;
  }

  const contents = await fs.readFile(archivePath, 'utf8');
  return parseArchiveContents(contents);
}
