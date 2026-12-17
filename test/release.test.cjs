'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const {packages, selectPackages, alreadyPublished, planRelease} = require('../scripts/prepare-release.cjs');
const {changelogEntry, githubReleases, createRelease} = require('../scripts/github-release.cjs');

const manifests = Object.fromEntries(packages.map(name => [name, {
  name, version: '0.20.1', repository: {url: 'https://github.com/gajus/flow-runtime.git'}
}]));
const previous = Object.fromEntries(packages.map(name => [name, '0.20.1']));

test('manifest edits without a version bump never publish', () => {
  assert.deepEqual(selectPackages(manifests, previous), []);
  assert.throws(() => selectPackages(manifests, null, ''));
  assert.deepEqual(selectPackages(manifests, previous, 'all'), []);
  assert.deepEqual(selectPackages(manifests, previous, 'flow-runtime'), []);
});

test('publish only bumped workspaces and put dependencies first', () => {
  const before = {...previous, 'flow-runtime-cli': '0.20.0', 'flow-config-parser': '0.19.12'};
  assert.deepEqual(selectPackages(manifests, before), ['flow-config-parser', 'flow-runtime-cli']);
  for (const [index, name] of packages.entries()) {
    const pkg = require(`../packages/${name}/package.json`);
    for (const dep of Object.keys({...pkg.dependencies, ...pkg.peerDependencies})) {
      if (packages.includes(dep)) assert.ok(packages.indexOf(dep) < index);
    }
  }
});

test('reject downgrades, non-stable versions and workspaces outside the trusted set', () => {
  for (const version of ['0.19.0', '0.21.0-rc.0', 'invalid', '0.21.0+test']) {
    const pkg = {...manifests['flow-runtime'], version};
    assert.throws(() => selectPackages({...manifests, 'flow-runtime': pkg}, previous));
  }
  for (const name of ['flow-runtime-loader', 'flow-runtime-docs']) {
    assert.throws(() => selectPackages(manifests, previous, name));
  }
  const before = Object.fromEntries(packages.map(name => [name, '0.20.0']));
  assert.deepEqual(selectPackages(manifests, before, 'all'), packages);
  assert.deepEqual(selectPackages(manifests, before, 'flow-runtime'), ['flow-runtime']);
});

test('retry skips an identical tarball and refuses conflicting content or a stale release', () => {
  const registry = {name: 'pkg', 'dist-tags': {latest: '0.20.1'}, versions: {'0.20.1': {dist: {integrity: 'ok'}}}};
  assert.equal(alreadyPublished(registry, '0.20.1', 'ok'), true);
  assert.equal(alreadyPublished(registry, '0.20.2', 'new'), false);
  assert.throws(() => alreadyPublished(registry, '0.20.1', 'different'));
  assert.throws(() => alreadyPublished(registry, '0.19.9', 'old'));
});

test('Changesets versions a public package without narrowing compatible peers or releasing private workspaces', t => {
  const fs = require('node:fs');
  const path = require('node:path');
  const {execFileSync} = require('node:child_process');
  const root = path.resolve(__dirname, '..');
  const cwd = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'flow-changeset-'));
  t.after(() => fs.rmSync(cwd, {recursive: true, force: true}));
  const read = file => JSON.parse(fs.readFileSync(path.join(cwd, file), 'utf8'));
  const copy = file => {
    fs.mkdirSync(path.dirname(path.join(cwd, file)), {recursive: true});
    fs.copyFileSync(path.join(root, file), path.join(cwd, file));
  };
  copy('package.json');
  copy('package-lock.json');
  copy('.changeset/config.json');
  for (const name of [...packages, 'flow-runtime-docs', 'flow-runtime-loader']) {
    copy(`packages/${name}/package.json`);
    assert.equal(!read(`packages/${name}/package.json`).private, packages.includes(name));
  }

  const loader = 'packages/flow-runtime-loader/package.json';
  const peer = read(loader).peerDependencies['flow-runtime'];
  const before = Object.fromEntries(packages.map(name => [name, read(`packages/${name}/package.json`).version]));
  execFileSync('git', ['init', '-q', '-b', 'main'], {cwd});
  fs.writeFileSync(path.join(cwd, '.changeset/test.md'), '---\n"flow-runtime": patch\n---\n\nExample fix.\n');
  execFileSync(process.execPath, [path.join(root, 'node_modules/@changesets/cli/bin.js'), 'version'], {cwd, stdio: 'inherit'});

  const next = Object.fromEntries(packages.map(name => [name, read(`packages/${name}/package.json`)]));
  assert.deepEqual(selectPackages(next, before), ['flow-runtime']);
  assert.match(fs.readFileSync(path.join(cwd, 'packages/flow-runtime/CHANGELOG.md'), 'utf8'), /Example fix/);
  assert.equal(read(loader).peerDependencies['flow-runtime'], peer);
  for (const name of ['flow-runtime-docs', 'flow-runtime-loader']) {
    assert.equal(read(`packages/${name}/package.json`).version, require(`../packages/${name}/package.json`).version);
  }
});

test('a retry creates GitHub notes for the whole merge only when all packages are accounted for', () => {
  const items = packages.map(name => ({name, version: '1.0.0', integrity: 'hash', published: false}));
  assert.equal(planRelease(items, [packages[0]]).release.length, 0);
  const full = planRelease(items, packages);
  assert.equal(full.pending.length, packages.length);
  for (const pkg of items.slice(1)) pkg.published = true;
  const last = planRelease(items, [packages[0]]);
  assert.deepEqual(last.pending, [items[0]]);
  assert.deepEqual(last.release, full.release);
  items[0].published = true;
  assert.deepEqual(planRelease(items, packages), {pending: [], release: full.release});
});

test('one shared tag for coordinated releases, separate tags for partial or mixed versions', () => {
  const entries = packages.map(name => ({name, version: '0.20.3', notes: '### Patch Changes\n\n- A fix.'}));
  entries[1].notes += '\n- Updated dependencies [abc1234]\n  - some-package@1.0.0';
  const releases = githubReleases(entries, 'sha');
  assert.deepEqual(releases.map(r => r.tag), ['v0.20.3']);
  assert.equal(releases[0].body.match(/A fix/g).length, 1);
  for (const name of packages) assert.ok(releases[0].body.includes('npmjs.com/package/' + name + '/v/0.20.3'));
  assert.equal(githubReleases(entries.slice(1, 2), 'sha')[0].tag, 'flow-runtime@0.20.3');
  entries[1].version = '0.21.0';
  assert.deepEqual(githubReleases(entries, 'sha').map(r => r.tag), entries.map(p => p.name + '@' + p.version));
});

test('release notes only include the exact version from Changesets', () => {
  const log = '# Package\n\n## 0.20.30\n\nLater\n\n## 0.20.3\n\n### Patch Changes\n\n- Fix\n\n## 0.20.2\n\nPrevious';
  assert.equal(changelogEntry(log, '0.20.3'), '### Patch Changes\n\n- Fix');
  assert.throws(() => changelogEntry(log, '0.20.1'), /Missing changelog/);
});

test('GitHub creation pins the release commit, skips duplicate releases and rejects mismatched tags', () => {
  const release = {tag: 'v0.20.3', body: 'Notes'};
  const created = [];
  let tagCommit;
  let exists = false;
  function run(command, args, options) {
    if (command === 'git' && args[0] === 'tag') return tagCommit ? release.tag : '';
    if (command === 'git' && args[0] === 'rev-parse') return tagCommit;
    if (args[1] === 'list') return JSON.stringify(exists ? [{tagName: release.tag}] : []);
    created.push({command, args, input: options.input});
  }
  createRelease(release, 'sha', run);
  assert.deepEqual(created, [{command: 'gh', args: ['release', 'create', 'v0.20.3', '--target', 'sha', '--title', 'v0.20.3', '--notes-file', '-'], input: 'Notes'}]);
  tagCommit = 'sha';
  createRelease(release, 'sha', run);
  exists = true;
  createRelease(release, 'sha', run);
  assert.throws(() => createRelease(release, 'different', run), /already points/);
  assert.equal(created.length, 2);
});
