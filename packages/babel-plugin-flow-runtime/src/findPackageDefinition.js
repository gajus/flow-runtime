/* @flow */
import {statSync} from 'fs';
import {createRequire} from 'module';
import path from 'path';

// The CLI and the compiler must select the same companion for each importer.
// Virtual files and browser transforms have no Node resolution context.
export default function findPackageDefinition (filename: ?string, source: string): ?string {
  if (!filename || !path.isAbsolute(filename) || typeof createRequire !== 'function'
      || source.startsWith('.') || path.isAbsolute(source)) {
    return;
  }
  let resolved;
  try {
    resolved = createRequire(filename).resolve(source);
  }
  catch (error) {
    if (error.code === 'MODULE_NOT_FOUND' || error.code === 'ERR_PACKAGE_PATH_NOT_EXPORTED') {
      return;
    }
    throw error;
  }
  if (path.isAbsolute(resolved)) {
    const companion = resolved + '.flow';
    const stat = statSync(companion, {throwIfNoEntry: false});
    if (stat && stat.isFile()) {
      return companion;
    }
  }
}
