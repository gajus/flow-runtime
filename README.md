# Flow Runtime

[![CI](https://github.com/gajus/flow-runtime/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/gajus/flow-runtime/actions/workflows/ci.yml)

Flow Runtime turns [Flow](https://flow.org/) annotations into JavaScript validators. You can also use the runtime directly.

```js
import t from 'flow-runtime';

const User = t.object(t.property('name', t.string()));
User.assert({name: 'Ada'});
User.accepts({name: 42}); // false
```

[Documentation](https://gajus.github.io/flow-runtime/) · [Playground](https://gajus.github.io/flow-runtime/#/try) · [Maintenance and compatibility notes](MAINTENANCE_PLAN.md) · [Issue resolutions and usage examples](ISSUE_REVIEW.md)

## Maintenance status

The repository has resumed development for existing Flow applications. The Babel plugin supports a subset of Flow syntax. See its [transform fixtures](packages/babel-plugin-flow-runtime/src/__tests__/__fixtures__) for examples. When upgrading to **0.20.1**, update `flow-runtime` and `babel-plugin-flow-runtime` together. The Babel 7 plugin can generate calls to new runtime helpers and now checks missing returns. Review the [upgrade notes](MAINTENANCE_PLAN.md#what-to-check-when-upgrading) before enabling assertions.

## Packages

| Workspace | Purpose |
| --- | --- |
| [flow-runtime](packages/flow-runtime) | Define, inspect and validate types at runtime |
| [babel-plugin-flow-runtime](packages/babel-plugin-flow-runtime) | Generate validators and optional checks from Flow annotations |
| [flow-runtime-cli](packages/flow-runtime-cli) | Generate runtime declarations from project and dependency types |
| [flow-runtime-loader](packages/flow-runtime-loader) | Load Flow declarations in webpack 5 |
| [flow-config-parser](packages/flow-config-parser) | Read Flow project configuration |
| [flow-runtime-validators](packages/flow-runtime-validators) | Reusable constraints |
| [flow-runtime-mobx](packages/flow-runtime-mobx) | MobX 3 integration |
| [babel-plugin-flow-prepack](packages/babel-plugin-flow-prepack) | Legacy Prepack integration |
| [flow-runtime-docs](packages/flow-runtime-docs) | Documentation site and interactive compiler |

## Development

Use Node.js 22.15 or newer and npm from the repository root. CI covers Node 22, 24 and 26.

```sh
npm ci
npm run ci
```

The CI script builds the libraries in dependency order, runs lint, checks the public Flow declarations with a consumer fixture, runs workspace and integration tests, and builds the docs. For a shorter development cycle, run `npm run build` once, then use a focused command.

```sh
npm test -w flow-runtime
npm test -w babel-plugin-flow-runtime
npm test -w flow-runtime-loader
npm start -w flow-runtime-docs
```

Rebuild changed packages before running the integration tests with `node --test test/*.test.cjs`. Those tests import built package entry points. The local docs server runs on port 3000.

When contributing, link the issue, check for existing PRs and include a regression test. For compiler changes, show the generated JavaScript and test the resulting behavior.

## Publishing to npm

[Changesets](.changeset/README.md) manages versions and changelogs for the [seven public packages](scripts/prepare-release.cjs). The docs app and webpack loader are private workspaces.

1. For a user-facing change, run `npm run changeset` from the root. Select the affected packages, choose the bump for each and describe the change. Commit the generated file under `.changeset/` with your PR. Leave version edits to Changesets.
2. After merge to `main`, the [Changesets workflow](.github/workflows/changesets.yml) opens or updates a single **Release packages to npm on merge** PR from `changeset-release/main`. Review the versions, changelogs, internal dependency ranges and lockfile. Check peer ranges carefully on breaking changes. Approve CI runs on the bot PR if GitHub requests it.
3. **Merging that PR starts the release.** The [publish workflow](.github/workflows/publish.yml) checks the merge, packs the bumped workspaces and installs the tarballs together outside the monorepo. After CI passes on Node 22, 24 and 26, an isolated job publishes the tested tarballs to `latest` in dependency order. Only that job can request an OIDC token for the `npm` environment, which allows only `main`.
4. A separate job waits for npm to serve the expected integrity hashes, then creates [GitHub Releases](https://github.com/gajus/flow-runtime/releases) with notes from the changelogs. When all seven packages share a new version, the job tags the merge commit once as `vX.Y.Z`. Otherwise it uses `package-name@X.Y.Z` for each bumped package.

To preview pending changesets, select **Run workflow** in [Publish to npm](https://github.com/gajus/flow-runtime/actions/workflows/publish.yml) on `main`, leave publishing unchecked and select **all** to test interdependent packages together.

For a partial release, wait until accepted versions appear on npm, then rerun **all jobs** on the original release run. If the merge is still the tip of `main`, manual dispatch with publishing checked also supports retrying one workspace. Both paths skip identical versions and stop on conflicting hashes. If only the GitHub release job failed, rerun that job. It skips existing releases and refuses to move a tag to a different commit. Corrections to a published package need a new changeset.
