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

test('CLI declarations resolve globals and generic named types without JS exports (#91, #114, #116, #129, #179)', t => {
  const {spawnSync} = require('node:child_process');
  const root = mkdtempSync(path.join(os.tmpdir(), 'flow-typed-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  for (const name of ['src', 'flow-typed', 'definitions']) mkdirSync(path.join(root, name));
  writeFileSync(path.join(root, '.flowconfig'), '[libs]\n<PROJECT_ROOT>/definitions\n');
  writeFileSync(path.join(root, 'definitions/custom.js'), 'declare type ExternalId = number;');
  writeFileSync(path.join(root, 'flow-typed/globals.js'), 'declare type Label = string;');
  writeFileSync(path.join(root, 'flow-typed/models.js'),
    "declare module 'only-types' { declare type Box<T> = { item: T }; }");
  const source = `
    import type {Box as Container} from 'only-types';
    export function read(id: ExternalId, label: Label, box: Container<string>) { return box.item; }
  `;
  const cwd = path.join(root, 'src');
  writeFileSync(path.join(cwd, 'read.js'), source);
  const result = spawnSync(process.execPath, [
    require.resolve('flow-runtime-cli/flow-runtime-cli.js'), 'generate', 'read.js'
  ], {cwd, encoding: 'utf8'});
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /"ExternalId"/);
  assert.match(result.stdout, /"Label"/);
  execute(babel.transformSync(result.stdout, {
    babelrc: false, configFile: false, plugins: ['@babel/plugin-transform-modules-commonjs']
  }).code);
  const {read} = compile(source, {declarationModules: ['only-types'], useRequire: true});
  assert.equal(read(1, 'label', {item: 'yes'}), 'yes');
  assert.throws(() => read('bad', 'label', {item: 'yes'}));
  assert.throws(() => read(1, false, {item: 'yes'}));
  assert.throws(() => read(1, 'label', {item: false}));
});
