'use strict';

const {execFileSync} = require('node:child_process');
const {readFileSync} = require('node:fs');
const {setTimeout: sleep} = require('node:timers/promises');
const {packages, alreadyPublished} = require('./prepare-release.cjs');

function changelogEntry(markdown, version) {
  const sections = markdown.split(/^## /m);
  const entry = sections.find(section => section.startsWith(version + '\n'));
  if (!entry) throw new Error(`Missing changelog entry for ${version}`);
  return entry.slice(version.length).trim();
}

function githubReleases(items, sha) {
  const together = items.length === packages.length && items.every(pkg => pkg.version === items[0].version);
  const groups = together ? [items] : items.map(pkg => [pkg]);
  return groups.map(group => {
    const {name, version} = group[0];
    const tag = together ? `v${version}` : `${name}@${version}`;
    const links = group.map(pkg => {
      const npm = `https://www.npmjs.com/package/${pkg.name}/v/${pkg.version}`;
      const log = `https://github.com/gajus/flow-runtime/blob/${sha}/packages/${pkg.name}/CHANGELOG.md`;
      return `- [${pkg.name}@${pkg.version}](${npm}) · [Changelog](${log})`;
    });
    // Show shared release notes once. The package changelogs retain dependency details.
    const summaries = group.map(pkg => pkg.notes.split(/^- Updated dependencies \[/m)[0].trim());
    const shared = summaries[0] && summaries.every(note => note === summaries[0]);
    const notes = shared && together ? summaries[0] : group.map(pkg =>
      together ? `## ${pkg.name}\n\n${pkg.notes}` : pkg.notes
    ).join('\n\n');
    return {tag, body: `${notes}\n\n## Packages\n\n${links.join('\n')}\n`};
  });
}

// npm can accept a publish several minutes before the registry serves it.
async function waitForRegistry(pkg) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const response = await fetch(`https://registry.npmjs.org/${pkg.name}`, {
      signal: AbortSignal.timeout(15000),
      headers: {'cache-control': 'no-cache'}
    });
    if (response.ok) {
      const metadata = await response.json();
      if (alreadyPublished(metadata, pkg.version, pkg.integrity)) {
        console.log(`Verified ${pkg.name}@${pkg.version}`);
        return;
      }
    } else if (response.status !== 429 && response.status < 500) {
      throw new Error(`Registry lookup for ${pkg.name} returned ${response.status}`);
    }
    await sleep(15000);
  }
  throw new Error(`Timed out waiting for ${pkg.name}@${pkg.version} on npm`);
}

function createRelease({tag, body}, sha, run = execFileSync) {
  const ref = `refs/tags/${tag}`;
  if (run('git', ['tag', '--list', tag], {encoding: 'utf8'}).trim()) {
    const commit = run('git', ['rev-parse', ref + '^{commit}'], {encoding: 'utf8'}).trim();
    if (commit !== sha) throw new Error(`${tag} already points to ${commit}`);
    const existing = run('gh', ['release', 'list', '--limit', '1000', '--json', 'tagName,isDraft'], {encoding: 'utf8'});
    const release = JSON.parse(existing).find(item => item.tagName === tag);
    if (release?.isDraft) throw new Error(`Review the existing draft release for ${tag}`);
    if (release) {
      console.log(`Skipping existing GitHub release ${tag}`);
      return;
    }
  }
  run('gh', ['release', 'create', tag, '--target', sha, '--title', tag, '--notes-file', '-'],
    {input: body, stdio: ['pipe', 'inherit', 'inherit']});
}

async function main() {
  const {GITHUB_SHA: sha, RELEASE_PACKAGES} = process.env;
  const items = JSON.parse(RELEASE_PACKAGES);
  if (!/^[a-f0-9]{40}$/.test(sha) || !items.length || new Set(items.map(p => p.name)).size !== items.length) {
    throw new Error('Invalid release commit or package list');
  }
  for (const pkg of items) {
    if (!packages.includes(pkg.name) || !/^\d+\.\d+\.\d+$/.test(pkg.version) ||
        pkg.version !== require(`../packages/${pkg.name}/package.json`).version) {
      throw new Error('Unexpected package or version');
    }
    pkg.notes = changelogEntry(readFileSync(`packages/${pkg.name}/CHANGELOG.md`, 'utf8'), pkg.version);
  }
  await Promise.all(items.map(waitForRegistry));
  for (const release of githubReleases(items, sha)) createRelease(release, sha);
}

if (require.main === module) main();
module.exports = {changelogEntry, githubReleases, createRelease};
