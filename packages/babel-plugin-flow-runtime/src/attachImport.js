/* @flow */
import * as t from '@babel/types';

import type ConversionContext from './ConversionContext';
import type {NodePath} from '@babel/traverse';

export default function attachImport (context: ConversionContext, program: NodePath) {

  let importDeclaration;
  if (context.useRequire) {
    if (program.scope.hasBinding('require')) {
      throw program.buildCodeFrameError('useRequire cannot load the runtime because require is shadowed by a local binding.');
    }
    importDeclaration = t.variableDeclaration('const', [
      t.variableDeclarator(
        t.identifier(context.libraryId),
        t.callExpression(t.identifier('require'), [t.stringLiteral(context.libraryName)])
      )
    ]);
  }
  else {
    importDeclaration = t.importDeclaration(
      [t.importDefaultSpecifier(t.identifier(context.libraryId))],
      t.stringLiteral(context.libraryName)
    );
    importDeclaration.importKind = 'value';
  }

  context.shouldImport = false;

  let last;
  for (const item of program.get('body')) {
    if (item.isDirective() || item.isImportDeclaration()) {
      last = item;
      continue;
    }

    const [inserted] = item.insertBefore(importDeclaration);
    if (context.useRequire) context.lastImportDeclaration = inserted;
    return;
  }

  if (last) {
    const [inserted] = last.insertAfter(importDeclaration);
    if (context.useRequire) context.lastImportDeclaration = inserted;
  }
  else {
    program.get('body').unshiftContainer('body', importDeclaration);
  }
}
