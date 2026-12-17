# flow-runtime-loader

Import Flow declaration files as `flow-runtime` validators with webpack. The loader converts types before removing Flow syntax, so a named type export remains a runtime value that can validate data.

## Inline imports

```js
import t from 'flow-runtime';
import { RawDraftContentState } from 'flow-runtime-loader!draft-js/lib/RawDraftContentState.js.flow';

function storePost(body) {
  t.param('body', RawDraftContentState).assert(body);
  return storePostInDb({ body });
}
```

Type-only imports inside that declaration file are resolved using webpack, including aliases. A sibling `.js.flow` file is preferred over the resolved JavaScript implementation. Declaration-only relative imports also work. Dependencies are passed through this loader recursively, so callers do not need a second rule to transform the library's type dependencies. Value imports in a mixed `import { type Model, value }` keep using the JavaScript implementation. Type re-exports and circular type references are supported.

## Rules

```js
module.exports = {
  module: {
    rules: [{
      test: /\.js\.flow$/,
      use: [{ loader: 'flow-runtime-loader', options: { annotate: false } }]
    }]
  }
};
```

Options are JSON-serializable `babel-plugin-flow-runtime` options, such as `libraryName`, `assert`, and `annotate`. They also apply to recursively imported declarations. Project Babel configuration is disabled for these dependency files. Webpack source maps and incoming maps are preserved. Resolution or conversion errors fail the build, including type modules explicitly disabled by webpack aliases. File paths containing webpack request delimiters (`!`, `?`, `#`) are rejected with an explicit error.

## Development

This workspace targets webpack 5 and Babel 7. It uses the unreleased workspace plugin and runtime. From the repository root run `npm ci`, `npm run build` and `npm test -w flow-runtime-loader`. Tests compile real webpack bundles and check DraftJS data, nested types, aliases, mixed imports, cycles, source maps and build failures.
