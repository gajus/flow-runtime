'use strict';

const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// Exercise package resolution without workspace aliases or the repository's
// old per-package Flow configurations.
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'flow-runtime-api-'));
try {
  fs.cpSync(path.join(__dirname, 'flow'), root, {recursive: true});
  const lib = path.join(root, 'node_modules', 'flow-runtime');
  fs.mkdirSync(lib, {recursive: true});
  for (const file of ['package.json', 'dist']) {
    fs.cpSync(path.join(__dirname, '../packages/flow-runtime', file), path.join(lib, file), {recursive: true});
  }
  execFileSync(require('flow-bin'), ['full-check', '--max-workers', '2', '--max-warnings', '0', root], {stdio: 'inherit'});
} finally {
  fs.rmSync(root, {recursive: true, force: true});
}
