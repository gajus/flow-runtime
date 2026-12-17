'use strict';

const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');
const {copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync} = require('node:fs');
const {tmpdir} = require('node:os');
const path = require('node:path');

// Only packages with npm trust configured, in dependency order.
const packages = [
  'flow-config-parser',
  'flow-runtime',
  'babel-plugin-flow-runtime',
  'flow-runtime-cli',
  'flow-runtime-mobx',
  'flow-runtime-validators',
  'babel-plugin-flow-prepack'
];

function compare(a, b) {
  const stable = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
  if (!stable.test(a) || !stable.test(b)) {
    throw new Error(`Only stable versions can be published to latest: ${a}, ${b}`);
  }
  const left = a.split('.').map(BigInt);
  const right = b.split('.').map(BigInt);
  for (let i = 0; i < 3; i++) {
    if (left[i] !== right[i]) return left[i] > right[i] ? 1 : -1;
  }
  return 0;
}

function selectPackages(manifests, previous, requested) {
  if (!previous) throw new Error('Missing version comparison base');
  if (requested && requested !== 'all' && !packages.includes(requested)) {
    throw new Error('Choose a trusted workspace or all');
  }
  return packages.filter(name => {
    const pkg = manifests[name];
    if (requested && requested !== 'all' && requested !== name) return false;
    if (previous[name] === pkg.version) return false;
    if (pkg.private || pkg.name !== name || pkg.repository.url !== 'https://github.com/gajus/flow-runtime.git') {
      throw new Error(`Unexpected package identity for ${name}`);
    }
    if (compare(pkg.version, previous[name]) <= 0) {
      throw new Error(`Version must increase for ${name}`);
    }
    return true;
  });
}

function npm(args, cwd = process.cwd()) {
  execFileSync('npm', args, {cwd, stdio: 'inherit'});
}

function pack(name, version) {
  const license = `packages/${name}/LICENSE.md`;
  const includeLicense = !existsSync(license);
  if (includeLicense) copyFileSync('LICENSE.md', license);
  try {
    npm(['pack', '--ignore-scripts', '--workspace', name, '--pack-destination', 'release']);
  } finally {
    if (includeLicense) rmSync(license);
  }
  const filename = `${name}-${version}.tgz`;
  const order = String(packages.indexOf(name) + 1).padStart(2, '0');
  const tarball = path.resolve('release', `${order}-${filename}`);
  renameSync(path.join('release', filename), tarball);
  return tarball;
}

function checkConsumer(names, tarballs) {
  const cwd = mkdtempSync(path.join(tmpdir(), 'flow-release-'));
  try {
    writeFileSync(path.join(cwd, 'package.json'), '{"private":true}\n');
    npm(['install', '--ignore-scripts', '--no-audit', '--no-fund', ...tarballs], cwd);
    // This process resolves from the new installation, outside the monorepo.
    execFileSync(process.execPath, ['-e', `
      for (const name of process.argv.slice(1)) {
        const pkg = require(name);
        if (name === 'flow-runtime') {
          const user = pkg.object(pkg.property('name', pkg.string()));
          user.assert({name: 'Ada'});
          if (user.accepts({name: 42})) throw new Error('Unexpected validation result');
        }
        console.log('Loaded', name);
      }
    `, ...names], {cwd, stdio: 'inherit'});
  } finally {
    rmSync(cwd, {recursive: true, force: true});
  }
}

// A retry may follow a partially successful publish. Never move latest
// backwards or assume an existing npm version has the expected contents.
function alreadyPublished(metadata, version, integrity) {
  const latest = metadata['dist-tags'].latest;
  const existing = metadata.versions[version];
  if (existing) {
    if (existing.dist.integrity !== integrity) throw new Error(`${metadata.name}@${version} differs from npm`);
    return true;
  }
  if (compare(version, latest) <= 0) throw new Error(`${metadata.name}@${version} would replace ${latest}`);
  return false;
}

// Retrying one package must not turn a coordinated release into a partial one.
function planRelease(candidates, selected) {
  const missing = candidates.filter(pkg => !pkg.published);
  const pending = missing.filter(pkg => selected.includes(pkg.name));
  const complete = pending.length === missing.length;
  const release = complete ? candidates.map(({name, version, integrity}) => ({name, version, integrity})) : [];
  return {pending, release};
}

async function main() {
  const {BEFORE, REQUESTED, GITHUB_OUTPUT} = process.env;
  if (!/^[a-f0-9]{40}$/.test(BEFORE)) throw new Error('Invalid version comparison base');
  const manifests = {};
  const previous = {};
  for (const name of packages) {
    const file = `packages/${name}/package.json`;
    manifests[name] = JSON.parse(readFileSync(file, 'utf8'));
    previous[name] = JSON.parse(execFileSync('git', ['show', `${BEFORE}:${file}`], {encoding: 'utf8'})).version;
  }

  const selected = selectPackages(manifests, previous, REQUESTED);
  if (!selected.length) {
    console.log('No package version changes.');
    return;
  }
  const names = selectPackages(manifests, previous);
  console.log('Release candidates:', names.map(name => name + '@' + manifests[name].version));
  npm(['ci']);
  npm(['run', 'build']);
  mkdirSync('release');
  const tarballs = names.map(name => pack(name, manifests[name].version));
  checkConsumer(names, tarballs);
  const candidates = [];
  for (const [i, name] of names.entries()) {
    const response = await fetch(`https://registry.npmjs.org/${name}`, {signal: AbortSignal.timeout(30000)});
    if (!response.ok) throw new Error(`Registry lookup for ${name} returned ${response.status}`);
    const integrity = 'sha512-' + createHash('sha512').update(readFileSync(tarballs[i])).digest('base64');
    const {version} = manifests[name];
    const published = alreadyPublished(await response.json(), version, integrity);
    candidates.push({name, version, integrity, published, tarball: tarballs[i]});
  }

  const {pending, release} = planRelease(candidates, selected);
  for (const pkg of candidates) {
    if (!pending.includes(pkg)) {
      console.log(pkg.published ? `Skipping identical release of ${pkg.name}` : `Deferring ${pkg.name}`);
      rmSync(pkg.tarball);
      continue;
    }
    npm(['publish', '--dry-run', '--ignore-scripts', '--access', 'public', '--tag', 'latest', pkg.tarball]);
    console.log(`Ready: ${pkg.name}@${pkg.version} ${pkg.integrity}`);
  }
  if (GITHUB_OUTPUT && (pending.length || release.length)) {
    const outputs = ['ready=true', `pending=${pending.length > 0}`];
    if (release.length) outputs.push(`release=${JSON.stringify(release)}`);
    writeFileSync(GITHUB_OUTPUT, outputs.join('\n') + '\n', {flag: 'a'});
  }
}

if (require.main === module) main();
module.exports = {packages, selectPackages, alreadyPublished, planRelease};
