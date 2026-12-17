'use strict';

const assert = require('node:assert/strict');
const {test} = require('node:test');
const {mkdtempSync, mkdirSync, writeFileSync, rmSync} = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const babel = require('@babel/core');
const runtime = require('flow-runtime');
const generate = require('flow-runtime-cli/lib/generateDefinitions').default;
const {compile, execute} = require('./compile.cjs');

test('generated declarations validate aliased imports without replacing value imports', async t => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'paired-definition-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  const dir = path.join(root, 'node_modules/paired-example');
  mkdirSync(dir, {recursive: true});
  writeFileSync(path.join(dir, 'index.js'), 'exports.marker = 7;');
  writeFileSync(path.join(dir, 'index.js.flow'), 'export type Value = string;');

  const filename = path.join(root, 'consumer.js');
  const source = `
    import type {Value as Alias} from 'paired-example';
    import {marker} from 'paired-example';
    export function check(x: Alias): Alias {return x;}
    export const value = marker;
  `;
  writeFileSync(filename, source);
  const load = name => name === 'paired-example' ? {Value: runtime.number(), marker: 7} : require(name);
  const fallback = compile(source, {}, {filename, load});
  assert.equal(fallback.check(12), 12);
  assert.throws(() => fallback.check('wrong'), /must be a number/);

  const definitions = await generate([filename]);
  execute(babel.transformSync(definitions, {
    babelrc: false, configFile: false, plugins: ['@babel/plugin-transform-modules-commonjs']
  }).code);
  const consumer = compile(source, {}, {filename, load});
  assert.equal(consumer.value, 7);
  assert.equal(consumer.check('ok'), 'ok');
  assert.throws(() => consumer.check(12), /must be a string/);
});
