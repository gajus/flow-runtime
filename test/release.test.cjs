'use strict';

const {test} = require('node:test');
const assert = require('node:assert/strict');
const {packages, selectPackages, alreadyPublished} = require('../scripts/prepare-release.cjs');

const manifests = Object.fromEntries(packages.map(name => [name, {
  name, version: '0.20.1', repository: {url: 'https://github.com/gajus/flow-runtime.git'}
}]));
const previous = Object.fromEntries(packages.map(name => [name, '0.20.1']));

test('manifest edits without a version bump never publish', () => {
  assert.deepEqual(selectPackages(manifests, previous), []);
  assert.throws(() => selectPackages(manifests, null, ''));
  assert.throws(() => selectPackages(manifests, previous, 'all'));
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
    assert.throws(() => selectPackages(manifests, null, name));
  }
  assert.deepEqual(selectPackages(manifests, null, 'all'), packages);
  assert.deepEqual(selectPackages(manifests, null, 'flow-runtime'), ['flow-runtime']);
});

test('retry skips an identical tarball and refuses conflicting content or a stale release', () => {
  const registry = {name: 'pkg', 'dist-tags': {latest: '0.20.1'}, versions: {'0.20.1': {dist: {integrity: 'ok'}}}};
  assert.equal(alreadyPublished(registry, '0.20.1', 'ok'), true);
  assert.equal(alreadyPublished(registry, '0.20.2', 'new'), false);
  assert.throws(() => alreadyPublished(registry, '0.20.1', 'different'));
  assert.throws(() => alreadyPublished(registry, '0.19.9', 'old'));
});
