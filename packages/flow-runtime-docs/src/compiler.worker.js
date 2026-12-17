/* @flow */

import './typedefs';

import {parse} from '@babel/parser';
import {transform} from 'babel-plugin-flow-runtime';
import * as Babel from '@babel/standalone';

declare var self: DedicatedWorkerGlobalScope;

type AST = {
  type: string;
};

function getAST (input: string): AST {
  return parse(input, {
    filename: 'unknown',
    sourceType: 'module',
    allowReturnOutsideFunction: true,
    plugins: [
      'jsx',
      'flow',
      'doExpressions',
      'objectRestSpread',
      'decorators-legacy',
      'classProperties',
      'exportDefaultFrom',
      'exportNamespaceFrom',
      'asyncGenerators',
      'functionBind',
      'functionSent'
    ]
  });
}

function transformFlowRuntime (ast: AST, input: string, options: Object): string {
  transform(ast, options);

  const {code} = Babel.transformFromAst(ast, input, { plugins: ['transform-flow-strip-types']});
  return code;
}

function compileBabel (ast: AST, input: string): string {
  const {code} = Babel.transformFromAst(ast, input, {
    presets: ['react'],
    plugins: [
      'transform-flow-strip-types',
      ['proposal-decorators', {legacy: true}],
      ['transform-class-properties', {loose: true}],
      'transform-modules-commonjs'
    ]
  });
  return code;
}


(self: any).addEventListener('message', (event: MessageEvent) => {
  const [id, input, options] = (event: any).data;
  let ast;
  let result;
  try {
    ast = getAST(input);
    result = [
      id,
      transformFlowRuntime(ast, input, options),
      compileBabel(ast, input)
    ];
  }
  catch (e) {
    result = [
      id,
      '',
      '',
      e.stack
    ];
  }
  self.postMessage(result);
}, false);