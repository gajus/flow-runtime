# Maintenance notes and next steps

The December 2026 refresh covers all 61 pull requests open at [a9b7e1d](https://github.com/gajus/flow-runtime/commit/a9b7e1da4a655be52a4eb8949644a257e1f75f33). It integrates 14 PRs, including two incorporated by later contributors. The remaining 27 contributor proposals overlap with those changes, and the npm lockfile supersedes 20 dependency updates. Thanks to everyone who contributed fixes, tests and alternative designs.

## What to check when upgrading

- **Validation**. Checked functions can now fail on a missing return, including when an async function resolves to an invalid value. `$ReadOnlyArray<T>` checks elements and preserves the original array. Flow enforces write restrictions. Typed Maps check keys and values even with a polyfilled constructor.
- **Warnings**. Warning mode reports failures during validation and error formatting. A custom warning handler can still throw. Assertions remain strict.
- **Compilation**. The plugin targets Babel 7. ES imports remain the default. Set [`useRequire`](packages/babel-plugin-flow-runtime/README.md) to emit a CommonJS runtime import. Package discovery prefers a paired `.js.flow` declaration. Try the [experimental webpack 5 loader](packages/flow-runtime-loader) for imports of declaration files.
- **CLI**. The command now exits with a failure status for unreadable inputs, parse errors and unknown commands. Check the exit status when generating declarations in a build.
- **Development**. Follow the [npm workspace instructions](README.md#development). Use Node 22.15 or newer for the repository. [CI](.github/workflows/ci.yml) tests Node 22, 24 and 26 and builds the docs on 26. It runs lint, transform fixtures, runtime and integration tests. The subsequent [issue review](ISSUE_REVIEW.md) added Flow checks for the public runtime API. Legacy implementation sources remain outside that check.

## Contributor PRs

The merge commits preserve the original contributions. Some include edits to narrow scope, combine fixes or move test cases into the regular suites.

| Area | Integrated | Decision on alternatives |
| --- | --- | --- |
| Babel documentation | [#303](https://github.com/gajus/flow-runtime/pull/303) | Corrected the typo and updated the setup instructions and compatibility guidance. |
| Tree shaking | [#240](https://github.com/gajus/flow-runtime/pull/240) | A Rollup test checks that unused wrappers disappear and used types and side effects survive. |
| [Disabled assertions](https://github.com/gajus/flow-runtime/issues/180) | [#329](https://github.com/gajus/flow-runtime/pull/329) | [#285](https://github.com/gajus/flow-runtime/pull/285), [#292](https://github.com/gajus/flow-runtime/pull/292) and [#316](https://github.com/gajus/flow-runtime/pull/316) covered narrower cases. The selected fix covers generic declarations and standalone casts, including expressions with side effects. |
| [Warning mode](https://github.com/gajus/flow-runtime/issues/113) | [#317](https://github.com/gajus/flow-runtime/pull/317) | [#283](https://github.com/gajus/flow-runtime/pull/283) focused on `$Shape`. [#291](https://github.com/gajus/flow-runtime/pull/291) could call a throwing warning handler twice. [#293](https://github.com/gajus/flow-runtime/pull/293), [#304](https://github.com/gajus/flow-runtime/pull/304) and [#326](https://github.com/gajus/flow-runtime/pull/326) left gaps when formatting failed. |
| [Implicit returns](https://github.com/gajus/flow-runtime/issues/2) | [#306](https://github.com/gajus/flow-runtime/pull/306) via [#313](https://github.com/gajus/flow-runtime/pull/313), plus [#318](https://github.com/gajus/flow-runtime/pull/318) | [#302](https://github.com/gajus/flow-runtime/pull/302) broke the generator fixture. [#327](https://github.com/gajus/flow-runtime/pull/327) changed its expected output. The combined version retains the generator behavior and exercises the emitted code. |
| [Typed Maps](https://github.com/gajus/flow-runtime/issues/177) | [#308](https://github.com/gajus/flow-runtime/pull/308) via [#311](https://github.com/gajus/flow-runtime/pull/311) | Kept the runtime predicate and focused tests. [#286](https://github.com/gajus/flow-runtime/pull/286) lost key and value checks. [#289](https://github.com/gajus/flow-runtime/pull/289) relied on the brand tag. [#315](https://github.com/gajus/flow-runtime/pull/315) needed a new runtime API. [#330](https://github.com/gajus/flow-runtime/pull/330) had weaker iterator checks and unrelated generated files. |
| [Read-only arrays](https://github.com/gajus/flow-runtime/issues/199) | [#290](https://github.com/gajus/flow-runtime/pull/290) | [#236](https://github.com/gajus/flow-runtime/pull/236) froze the input, [#322](https://github.com/gajus/flow-runtime/pull/322) froze a copy, [#323](https://github.com/gajus/flow-runtime/pull/323) introduced snapshots and [#328](https://github.com/gajus/flow-runtime/pull/328) added a public runtime type. Element validation leaves ownership with the caller. |
| [CommonJS](https://github.com/gajus/flow-runtime/issues/207) | [#319](https://github.com/gajus/flow-runtime/pull/319) | [#287](https://github.com/gajus/flow-runtime/pull/287) could reuse a nested binding. [#312](https://github.com/gajus/flow-runtime/pull/312) failed two custom runtime tests. [#324](https://github.com/gajus/flow-runtime/pull/324) proposed a second option for the same choice. |
| [Package declarations](https://github.com/gajus/flow-runtime/issues/27) | [#307](https://github.com/gajus/flow-runtime/pull/307) and [#320](https://github.com/gajus/flow-runtime/pull/320) | [#288](https://github.com/gajus/flow-runtime/pull/288) could collect both files. The combined fix covers file and directory inputs, importer-relative aliases and value fallback. |
| [webpack loader](https://github.com/gajus/flow-runtime/issues/165) | [#310](https://github.com/gajus/flow-runtime/pull/310) | [#284](https://github.com/gajus/flow-runtime/pull/284) and [#305](https://github.com/gajus/flow-runtime/pull/305) lacked recursive handling. [#309](https://github.com/gajus/flow-runtime/pull/309) also handled dependencies. The selected version includes cycle and mixed-import tests. [#314](https://github.com/gajus/flow-runtime/pull/314) rejected mixed imports. [#325](https://github.com/gajus/flow-runtime/pull/325) relied on regex rewriting and committed a generated bundle. |

## Dependency PRs

The [npm lockfile](package-lock.json) replaces the Yarn and Lerna setup. The versions below record the refresh, so later lockfile updates may differ.

| Dependency | Resolved version | Dependency removed from the tree |
| --- | --- | --- |
| [#282](https://github.com/gajus/flow-runtime/pull/282) express | 4.22.3 | [#281](https://github.com/gajus/flow-runtime/pull/281) decode-uri-component |
| [#280](https://github.com/gajus/flow-runtime/pull/280) terser | 5.51.4 | [#279](https://github.com/gajus/flow-runtime/pull/279) moment |
| [#275](https://github.com/gajus/flow-runtime/pull/275) minimist | 1.2.8 | [#278](https://github.com/gajus/flow-runtime/pull/278) eventsource |
| [#272](https://github.com/gajus/flow-runtime/pull/272) follow-redirects | 1.16.3 | [#277](https://github.com/gajus/flow-runtime/pull/277) trim-off-newlines |
| [#268](https://github.com/gajus/flow-runtime/pull/268) path-parse | 1.0.7 | [#274](https://github.com/gajus/flow-runtime/pull/274) url-parse |
| [#267](https://github.com/gajus/flow-runtime/pull/267) ws | 8.23.3 | [#271](https://github.com/gajus/flow-runtime/pull/271) node-sass |
| [#266](https://github.com/gajus/flow-runtime/pull/266) dns-packet | 5.6.1 | [#264](https://github.com/gajus/flow-runtime/pull/264) hosted-git-info |
| [#265](https://github.com/gajus/flow-runtime/pull/265) codemirror | 5.65.21 | [#262](https://github.com/gajus/flow-runtime/pull/262) handlebars |
| [#261](https://github.com/gajus/flow-runtime/pull/261) ua-parser-js | 0.7.42 | [#260](https://github.com/gajus/flow-runtime/pull/260) ssri |
| [#259](https://github.com/gajus/flow-runtime/pull/259) y18n | 5.0.8 | [#256](https://github.com/gajus/flow-runtime/pull/256) ini |

## Follow-up work

1. Before publishing, reconcile package versions with npm. The workspace plugin needs `flow-config-parser@^0.20.0`. A local workspace can satisfy that range even when a registry install cannot. Repeat the isolated consumer tests with the release artifacts, then verify the parser, runtime and plugin together from the release channel.
2. Establish a supported Flow syntax baseline and a static checking strategy for the legacy source. Expand execution tests when adding syntax support.
3. Update the docs UI dependencies together. The site still uses React 16, MobX 3 and an early Bootstrap 4 version. Check the playground and bundle size after each change.
4. Review incoming PRs weekly. Link overlapping work early, request a regression case for each fix and keep the CI matrix passing.
