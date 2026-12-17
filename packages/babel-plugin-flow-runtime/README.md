# Babel Plugin Flow Runtime

A babel plugin which transforms [Flow](https://flow.org/) annotations into `Type` instances available at runtime, and optionally checks values against those types.

The plugin targets Babel 7. Check the [fixtures](./src/__tests__/__fixtures__) for supported syntax and [report compatibility issues](https://github.com/gajus/flow-runtime/issues) with a minimal reproduction.


## What?

Turns code like this:

```js
type User = {
  id: number;
  name: string;
};
```

Into code like this:

```js
import t from 'flow-runtime';
const User = t.type('User', t.object(
  t.property('id', t.number()),
  t.property('name', t.string())
));
```

Which you can then use like this:

```js
User.assert({id: 123, name: 'Sally'}); // ok
User.assert({id: false, name: 'Bob'}); // throws
```


## Installation

This plugin has a runtime dependency on [flow-runtime](https://github.com/gajus/flow-runtime/tree/master/packages/flow-runtime), so make sure you install that along with this package:

```sh
npm install --save-dev babel-plugin-flow-runtime @babel/core@7 @babel/preset-flow@7
npm install --save flow-runtime
```

Next, add the following to your babel configuration or `.babelrc`:

```json
{
  "presets": ["@babel/preset-flow"],
  "plugins": [["flow-runtime", {
    "assert": true,
    "annotate": true
  }]]
}
```

## Changes in 0.20.1

Upgrade `flow-runtime` to 0.20.1 alongside the plugin so that generated calls can use the new helpers.

`$ReadOnlyArray<T>` validates the elements and preserves array identity. Flow handles write restrictions. Functions with checked return types now validate fallthrough, including async functions declared to return a Promise.

## Options

The plugin supports the following options:

- `assert` - Boolean, indicates whether types should be asserted at runtime. Defaults to `true` if `process.env.NODE_ENV === 'development'`, otherwise `false`.
- `warn` reports validation failures and formatting exceptions while returning the input. A custom warning hook can still throw.
- `optInOnly` limits transformation to files marked with `/* @flow-runtime */`. A bare pragma respects explicit plugin settings. Use `/* @flow-runtime assert */` to override warning mode or `/* @flow-runtime enable */` for the configured defaults.
- `propTypes` controls React prop validation independently. Set it to `true` to generate prop types with assertions disabled.
- `suppressTypes` accepts an array of names to skip, including qualified names like `React.Node`. Skipping a type removes its runtime check.
- `declarationModules` lists modules whose named type imports should use the CLI-generated registry. Load the generated file first. Ordinary value imports still load from JavaScript.
- `annotate` - Boolean, indicates whether object or function values that have type annotations should be decorated with those types at runtime. Defaults to `true`.
- `libraryName` - String, indicates which runtime to use. Defaults to `flow-runtime`
- `useRequire` - Boolean, defaults to `false`. When `true`, the generated runtime binding is `const t = require('flow-runtime')` (using `libraryName` when configured), so CommonJS input needs no additional module transform for this binding. The runtime must expose the CommonJS API directly. Existing user-authored imports and exports are not converted; they still need their normal module pipeline. A top-level binding that shadows `require` produces a compile error when a runtime load is needed.


If `assert` is `true`, the following code:
```js
const add = (a: number, b: number): number => a + b;
```
will be transformed into:
```js
import t from 'flow-runtime';
const add = (a, b) => {
  let _aType = t.number();
  let _bType = t.number();
  const _returnType = t.return(t.number());
  t.param('a', _aType).assert(a);
  t.param('b', _bType).assert(b);
  return _returnType.assert(a + b);
};
```

Which is very safe, and can be very useful during development, but has a non-trivial performance overhead. It's usually a good idea to disable this feature in production.


If `annotate` is `true`, the following:
```js
const add = (a: number, b: number): number => a + b;
```
will be transformed into:
```js
import t from 'flow-runtime';
const add = t.annotate(
  (a, b) => a + b,
  t.function(
    t.param('a', t.number()),
    t.param('b', t.number()),
    t.return(t.number())
  )
);
```

Now invoking `add(x, y)` does not incur any overhead, as the parameters are not checked, but the type information is preserved and available for inspection:
```js
console.log(String(t.typeOf(add))); // (a: number, b: number) => number
```

If both `assert` and `annotate` are `false` then value annotations are ignored, but type aliases are still transformed:
```js
type User = {
  id: number;
  name: string;
};
```
turns into:
```js
import t from 'flow-runtime';
const User = t.type('User', t.object(
  t.property('id', t.number()),
  t.property('name', t.string())
));
```

## React Prop Types

When the plugin encounters a React component with a `props` type annotation, the annotation is converted to react prop types:

```js
import React from 'react';

type Props = {
  name: string;
};

export class App extends React.Component<Props> {
  render () {
    return <h1>{this.props.name}</h1>;
  }
}
```

Becomes

```js
import t from 'flow-runtime';
import React from 'react';

const Props = t.type('Props', t.object(
  t.property('name', t.string())
));

export class App extends React.Component {
  static propTypes = t.propTypes(Props);
  render () {
    return <h1>{this.props.name}</h1>;
  }
}
```
