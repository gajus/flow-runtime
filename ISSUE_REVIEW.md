# Issue review and usage notes

This review covers the 55 issues open on 17 December 2026 after the [pull request review](MAINTENANCE_PLAN.md). All changes described here are on `master` and unreleased. Use the runtime and Babel plugin from the same checkout. Newer generated code may call helpers that older npm releases lack.

## Validation and introspection

The [regression tests](test/issues.test.cjs) compile examples and run the generated code against the built runtime.

| Issues | Resolution |
| --- | --- |
| [#252](https://github.com/gajus/flow-runtime/issues/252) | `$Values<typeof KINDS>` preserves a union of literals when the object is built entirely from explicitly literal-typed constants. Unannotated mutable values still widen. |
| [#203](https://github.com/gajus/flow-runtime/issues/203), [#204](https://github.com/gajus/flow-runtime/issues/204), [#230](https://github.com/gajus/flow-runtime/issues/230) | Spreads resolve imported types and intersections, distribute over union branches, and apply overrides in source order. Exact spreads reject extra fields. |
| [#209](https://github.com/gajus/flow-runtime/issues/209) | Opaque aliases validate the underlying representation, including generic arguments. Static opacity still belongs to Flow. |
| [#182](https://github.com/gajus/flow-runtime/issues/182) | An explicit union such as `Many<number \| string>` remains valid for every array element. |
| [#195](https://github.com/gajus/flow-runtime/issues/195) | Function intersections in `$ObjMap` select the first matching overload. Unions combine matching results. These forms map property values. The existing single-function form retains its key-based behavior. |
| [#214](https://github.com/gajus/flow-runtime/issues/214) | `$PropertyType` can resolve an override on an annotated subclass through a bounded generic. |
| [#192](https://github.com/gajus/flow-runtime/issues/192), [#134](https://github.com/gajus/flow-runtime/issues/134) | An assigned decorated field gets an enumerable, configurable accessor on its instance. Copying with object spread preserves the value and a property can be redefined. The historical hot-reloading stack was not run. |
| [#127](https://github.com/gajus/flow-runtime/issues/127) | Annotated classes expose their direct `implements` list through `t.getAnnotation(MyClass).interfaces`. Constructor checks continue to work. |
| [#121](https://github.com/gajus/flow-runtime/issues/121) | `t.makeWarningMessage(t.validate(type, input))` returns the formatted string without logging. Success returns `undefined`. For exception text use `t.makeTypeError(validation)?.message`. |
| [#94](https://github.com/gajus/flow-runtime/issues/94), [#227](https://github.com/gajus/flow-runtime/issues/227) | Execution tests pass for generic null checks and nested functions that capture outer type parameters. |
| [#5](https://github.com/gajus/flow-runtime/issues/5), [#217](https://github.com/gajus/flow-runtime/issues/217), [#154](https://github.com/gajus/flow-runtime/issues/154), [#120](https://github.com/gajus/flow-runtime/issues/120) | For introspection use `t.getAnnotation(MyClass)?.properties.map(p => p.key)`. This can include methods. Use an explicit data shape for JSON, then assert the parsed value to obtain a typed result. |

```js
import t from 'flow-runtime';

const User = t.object(t.property('name', t.string()));
const user = User.assert(JSON.parse('{"name":"Ada"}'));
const validation = t.validate(User, {name: false});
const message = t.makeWarningMessage(validation);
```

## Compiler, declarations and tooling

| Issues | Resolution |
| --- | --- |
| [#117](https://github.com/gajus/flow-runtime/issues/117), [#243](https://github.com/gajus/flow-runtime/issues/243) | The runtime build includes `dist/flow-runtime.js.flow` for the main entry point. The [consumer fixture](test/flow/consumer.js) checks the core validation API, including invalid calls. Some advanced APIs still have broad types. |
| [#189](https://github.com/gajus/flow-runtime/issues/189) | Root ESLint and `npm run typecheck` run on CI. Flow checks the built public declarations in an isolated consumer project. Migrating all historical implementation files remains separate work. |
| [#132](https://github.com/gajus/flow-runtime/issues/132), [#167](https://github.com/gajus/flow-runtime/issues/167), [#89](https://github.com/gajus/flow-runtime/issues/89) | Set `optInOnly: true` to require a runtime pragma. A bare pragma honors explicitly disabled checks. `@flow-runtime assert` overrides warning mode, even above a strict directive. |
| [#239](https://github.com/gajus/flow-runtime/issues/239) | With assertions, warnings and annotations disabled, unused type imports can be dropped before bundling. Types needed by aliases and value imports stay available. |
| [#242](https://github.com/gajus/flow-runtime/issues/242), [#183](https://github.com/gajus/flow-runtime/issues/183), [#207](https://github.com/gajus/flow-runtime/issues/207) | The plugin marks modules when Babel detects Flow-only input as a script in unambiguous mode. Use the CommonJS transform for application imports and exports. `useRequire: true` controls the injected runtime binding. |
| [#91](https://github.com/gajus/flow-runtime/issues/91), [#116](https://github.com/gajus/flow-runtime/issues/116), [#129](https://github.com/gajus/flow-runtime/issues/129) | The CLI collects global declarations from `flow-typed` and configured libraries together, resolving paths relative to the project config. Use directory paths in `[libs]` and `[include]`. A regex such as `.*node_modules/@zp*` is not a directory. Paired package definitions resolve from the importing file. |
| [#114](https://github.com/gajus/flow-runtime/issues/114), [#179](https://github.com/gajus/flow-runtime/issues/179) | Named types from a declaration-only module can use [`declarationModules`](packages/flow-runtime-cli/README.md). Generate and load the declarations first. The plugin skips the corresponding JavaScript type import. [Integration tests](test/package-definitions.test.cjs) cover aliases, generics and missing value exports. |
| [#165](https://github.com/gajus/flow-runtime/issues/165), [#202](https://github.com/gajus/flow-runtime/issues/202) | The [webpack 5 loader](packages/flow-runtime-loader) converts dependency declarations recursively. Its tests validate real DraftJS data and nested imports. |
| [#212](https://github.com/gajus/flow-runtime/issues/212) | The rebuilt UMD bundle runs in the webpack docs app without a separate regenerator import. |
| [#118](https://github.com/gajus/flow-runtime/issues/118) | Set `propTypes: true` for React class prop validation independent of assertions. |
| [#198](https://github.com/gajus/flow-runtime/issues/198), [#196](https://github.com/gajus/flow-runtime/issues/196) | React types can lack JavaScript exports, and browser event types can describe fields absent in a particular browser. Validate the data you consume. To skip a specific type, configure `suppressTypes: ["React.Node", "SyntheticInputEvent"]`. This disables validation of those annotations. |
| [#216](https://github.com/gajus/flow-runtime/issues/216) | A regression test covers a qualified type whose root variable is declared in conditional branches. Babel now resolves the hoisted binding. |
| [#223](https://github.com/gajus/flow-runtime/issues/223), [#229](https://github.com/gajus/flow-runtime/issues/229) | The plugin needs access to Babel before Flow syntax is stripped. Limit transformation to application files and let the host bundler handle modules. In a closed Babel setup, use the runtime API directly or precompile a separate validation module. |
| [#232](https://github.com/gajus/flow-runtime/issues/232) | Keep the config parser as a workspace dependency of the plugin and CLI. Keep the tested MobX 3 and Prepack integrations available for existing applications. |
| [#234](https://github.com/gajus/flow-runtime/issues/234) | The [compiler mapping](packages/babel-plugin-flow-runtime/src/ConversionContext.js) tracks supported utility types, including `$ReadOnlyArray`. The historical checklist also mentions `$Rest`, `$ElementType`, `$NonMaybeType`, `$Call`, `$ReadOnly`, `$CharSet`, `$Compose` and `$ComposeReverse`. These have no dedicated conversion here. |

## Closed without a planned change

| Issues | Decision |
| --- | --- |
| [#23](https://github.com/gajus/flow-runtime/issues/23), [#241](https://github.com/gajus/flow-runtime/issues/241) | JSON Schema round trips and arbitrary input conversions need separate policies for metadata, unsupported types and coercion. Keep conversion in application code and validate its result. |
| [#222](https://github.com/gajus/flow-runtime/issues/222) | Keep explicit assertions and file-level options. Use a reified validator's `.assert(input)` for a single argument. |
| [#237](https://github.com/gajus/flow-runtime/issues/237) | An unbound class parameter intentionally remembers its first value. Specify a union element type for heterogeneous data or bind `any` when no check is intended. The [existing fixtures](packages/flow-runtime/src/__tests__/__fixtures__/bugs/237-generic-arrays-1.js) exercise both cases. |
| [#178](https://github.com/gajus/flow-runtime/issues/178) | Keep named references for registered built-ins and ambient declarations. The [Map regression test](test/integration.test.cjs) covers transformed constructors and key and value validation. |
| [#163](https://github.com/gajus/flow-runtime/issues/163) | The moved-file report lacks a reproduction against the current plugin. Rebuild with a fresh bundler cache and check relative imports if it recurs. |
| [#170](https://github.com/gajus/flow-runtime/issues/170), [#193](https://github.com/gajus/flow-runtime/issues/193), [#205](https://github.com/gajus/flow-runtime/issues/205) | These reports depend on historical React Native internals and bundler configurations. The reduced qualified-name failure is covered above. Full device and framework compatibility is unverified. |
| [#218](https://github.com/gajus/flow-runtime/issues/218) | The browser build targets modern JavaScript. Applications supporting older embedded browsers need their own transpilation and polyfills. |
| [#231](https://github.com/gajus/flow-runtime/issues/231) | Git tags and npm releases diverged. No old tag will be published as part of this cleanup. The [release follow-up](MAINTENANCE_PLAN.md#follow-up-work) tracks version alignment and consumer verification. |
