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

The repository has resumed development for existing Flow applications. The Babel plugin supports a subset of Flow syntax. See its [transform fixtures](packages/babel-plugin-flow-runtime/src/__tests__/__fixtures__) for examples. The latest changes on `master` are **unreleased**. The npm packages and hosted documentation may differ from this checkout.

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
