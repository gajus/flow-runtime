'use strict';

const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const {mkdirSync, mkdtempSync, rmSync, writeFileSync} = require('node:fs');
const {tmpdir} = require('node:os');
const path = require('node:path');
const {test} = require('node:test');

const cli = require.resolve('flow-runtime-cli/flow-runtime-cli.js');

function project(t) {
  const cwd = mkdtempSync(path.join(tmpdir(), 'flow-runtime-cli-'));
  t.after(() => rmSync(cwd, {recursive: true, force: true}));
  return {
    cwd,
    run(...args) {
      const result = spawnSync(process.execPath, [cli, ...args], {cwd, encoding: 'utf8'});
      if (result.error) throw result.error;
      return result;
    }
  };
}

test('CLI help and built-in definitions work without a project configuration', t => {
  const {run} = project(t);
  const help = run('--help');
  assert.equal(help.status, 0);
  assert.match(help.stderr, /^Usage: flow-runtime/);
  const defs = run('list-defs');
  assert.equal(defs.status, 0, defs.stderr);
  assert.equal(defs.stderr, '');
  assert.match(defs.stdout, /\bStorage\b/);
});

test('CLI preserves numeric paths and writes only generated declarations to stdout', t => {
  const {cwd, run} = project(t);
  mkdirSync(path.join(cwd, '123'));
  writeFileSync(path.join(cwd, '123', 'app.js'), 'function read(store: Storage) {}');
  const result = run('generate', '123');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  assert.match(result.stdout, /^import t from "flow-runtime"/);
  assert.match(result.stdout, /"Storage"/);
});

test('CLI reports failures without emitting partial output', t => {
  const {cwd, run} = project(t);
  writeFileSync(path.join(cwd, 'broken.js'), 'type Broken = ;');
  for (const args of [['unknown'], ['generate', 'missing.js'], ['list-types', 'broken.js']]) {
    const result = run(...args);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.ok(result.stderr.trim());
  }
});
