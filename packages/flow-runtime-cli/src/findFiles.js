/* @flow */
import {readdir, stat} from 'fs/promises';
import path from 'path';

export default async function findFiles (...input: string[]): Promise<string[]> {
  const found = new Set();
  for (const item of input) {
    try {
      await collectFiles(item, found);
    }
    catch (error) {
      console.error(`Ignore files from ${item}: ${error}`);
    }
  }
  return Array.from(found);
}

async function collectFiles (filename: string, found: Set<string>): Promise<void> {
  const info = await stat(filename);
  if (info.isDirectory()) {
    for (const item of await readdir(filename)) {
      await collectFiles(path.join(filename, item), found);
    }
  }
  else if (info.isFile() && /\.js(x|m|\.flow)?$/.test(filename)) {
    // Direct file arguments and directory scans must agree on the same file.
    if (filename.endsWith('.js')) {
      const companion = filename + '.flow';
      try {
        if ((await stat(companion)).isFile()) {
          found.add(companion);
          return;
        }
      }
      catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }
    found.add(filename);
  }
}
