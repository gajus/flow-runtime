/* @flow */

import createConversionContext from './createConversionContext';

import collectProgramOptions from './collectProgramOptions';
import attachImport from './attachImport';
import firstPassVisitors from './firstPassVisitors';
import annotateVisitors from './annotateVisitors';
import patternMatchVisitors from './patternMatchVisitors';
import preTransformVisitors from './preTransformVisitors';
import transformVisitors from './transformVisitors';
import type {NodePath} from '@babel/traverse';

import transform from './transform';
import findIdentifiers from './findIdentifiers';
import getTypeParameters from './getTypeParameters';

export default function babelPluginFlowRuntime () {
  return {
    visitor: {
      Program (path: NodePath, state: Object) {
        const {opts} = state;

        const context = createConversionContext(opts || {});
        if (!collectProgramOptions(context, path.node)) {
          return;
        }
        // Flow-only imports and exports may have been parsed as a script.
        if (state.file.opts.sourceType === 'unambiguous' && !context.useRequire) {
          path.node.sourceType = 'module';
        }
        path.traverse(firstPassVisitors(context));
        if (context.shouldImport) {
          // We need to do this here because the Program visitor
          // in firstPassVisitors will never receive a node as
          // we're already travsersing a Program.
          attachImport(context, path);
        }
        path.traverse(patternMatchVisitors(context));

        if (context.shouldAnnotate) {
          context.isAnnotating = true;
          path.traverse(annotateVisitors(context));
          context.isAnnotating = false;
          context.visited = new WeakSet();
        }
        path.traverse(preTransformVisitors(context));
        path.traverse(transformVisitors(context));
        if (context.typeImports.size && !context.shouldAssert && !context.shouldWarn && !context.shouldAnnotate) {
          pruneUnusedImports(path, context);
        }
      }
    }
  };
}


export {
  transform,
  findIdentifiers,
  getTypeParameters
};

export {default as findPackageDefinition} from './findPackageDefinition';

// Type-only dependencies can have no JavaScript entry point. Keep imports
// referenced by generated aliases, reified types and other runtime expressions.
function pruneUnusedImports (program, context) {
  const used = new Set();
  program.traverse({
    Flow (path) { path.skip(); },
    ReferencedIdentifier (path) { used.add(path.node.name); }
  });
  for (const item of program.get('body')) {
    if (!item.isVariableDeclaration() || item.node.declarations.length !== 1) continue;
    const {name} = item.node.declarations[0].id;
    const specifier = context.typeImports.get(name);
    if (!specifier || used.has(name)) continue;
    item.remove();
    const declaration = specifier.parentPath;
    specifier.remove();
    if (!declaration.node.specifiers.length) declaration.remove();
  }
}
