# flow-runtime-cli

A command line interface for working with [flow-runtime](https://github.com/gajus/flow-runtime) and [Flow](https://flow.org/).

## What?
Discovers imported and global type dependencies in your source code and produces a single file containing the flow-runtime type definitions for those dependencies.

## Example
Let's say you have some code like this:

```js
/* @flow */
function get (store: Storage, key: string) {
  return store.getItem(key);
}

get(localStorage, 'foo');
```

`Storage` is a global type, built in to Flow, but flow-runtime itself doesn't know anything about it - if you compile this code, flow-runtime will emit a warning about being unable to resolve a type called "Storage".
A possible solution to this would be to include all the type definitions which come with Flow as part of flow-runtime, but this is wasteful - the file would be very large and most definitions would go unused.

To solve this problem, `flow-runtime-cli`:

1. Crawls your project source code looking for these types.
2. Discovers the matching type definitions in `flow-typed` or wherever specified by your `.flowconfig` file.
3. Creates a graph of dependencies and generates the code for only the types you use, this produces a file that looks like this:

```js
import t from "flow-runtime";
t.declare(
  t.class(
    "Storage",
    t.object(
      t.property("length", t.number()),
      t.property(
        "getItem",
        t.function(t.param("key", t.string()), t.return(t.nullable(t.string())))
      ),
      t.property(
        "setItem",
        t.function(
          t.param("key", t.string()),
          t.param("data", t.string()),
          t.return(t.void())
        )
      ),
      t.property("clear", t.function(t.return(t.void()))),
      t.property(
        "removeItem",
        t.function(t.param("key", t.string()), t.return(t.void()))
      ),
      t.property(
        "key",
        t.function(
          t.param("index", t.number()),
          t.return(t.nullable(t.string()))
        )
      ),
      t.indexer("name", t.string(), t.nullable(t.string()))
    )
  )
);
```

You can then import this file once, in your entry point, and `flow-runtime` will be able to validate values of this type.

## Installation

```
npm install flow-runtime-cli
```
or
```
yarn add flow-runtime-cli
```


## Usage

If your source files are in a folder called `src`, run:

```sh
flow-runtime generate ./src > ./src/typedefs.js
```

On `master`, commands exit with a nonzero status for an unknown command, an unreadable input path or a parse error. Check the exit status before using generated output.

In your entry point (e.g. `index.js`) your first import should be:
```js
import './typedefs';
```

## Local declarations on master

Run `flow-runtime generate src` to collect referenced globals and modules from `flow-typed` and the directories in `[libs]` and `[include]`. Use paths relative to the nearest `.flowconfig`, or paths beginning with `<PROJECT_ROOT>`. For a dependency with a JavaScript implementation and a separate declaration such as `declare module 'models'`, set `{"declarationModules":["models"]}` on the Babel plugin. Named type imports will read from the registry populated by your generated file. Value imports still load JavaScript.

## Package declarations on master

For a named type import from a Node-resolvable package, the CLI looks for a companion such as `index.js.flow` beside the JavaScript entry point. A package that exports a type alias can supply a validator even when the JavaScript was compiled without Flow metadata. Load the generated declarations before using that type. Without those declarations, the plugin falls back to the runtime export. This feature covers named aliases and does not implement every Flow resolution rule.
