# Flow Runtime

[![CI](https://github.com/gajus/flow-runtime/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/gajus/flow-runtime/actions/workflows/ci.yml)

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

The [publish workflow](https://github.com/gajus/flow-runtime/actions/workflows/publish.yml) runs when a push to `master` changes a workspace manifest. It compares versions against the commit before the push. Only increases to stable `major.minor.patch` versions in the [seven trusted packages](scripts/prepare-release.cjs) publish to `latest`. The private docs app and the unpublished webpack loader are excluded.

1. Update the versions of the affected workspaces. For example, `npm version patch -w flow-runtime --no-git-tag-version` prepares a runtime patch. Update internal dependency ranges when needed and commit the resulting `package-lock.json` with the manifests.
2. Review the diff and run `npm run ci`. Merging the bump into `master` triggers a real release. The workflow previews the tarballs and installs them together outside the monorepo. CI runs against the same commit on Node 22, 24 and 26.
3. After checks pass, a separate job publishes the tested tarballs in dependency order. It uses GitHub OIDC in the `npm` environment, which is restricted to `master`. Only this job has permission to request an identity token.

For a preview, use **Run workflow** on `master` with publishing unchecked. If publication stops partway, wait for the accepted versions to appear on npm, then rerun **all jobs** on the original commit. The preparation step skips versions with identical npm integrity hashes and stops on conflicting content. Manual dispatch also supports a single workspace. Published versions are immutable, so corrections require a new version.
