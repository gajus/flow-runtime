'use strict';

const assert = require('node:assert/strict');
const {test} = require('node:test');
const {rollup} = require('rollup');
const {compile, transform} = require('./compile.cjs');

test('unchecked generic declarations and casts preserve side effects', () => {
  const {read} = compile(`
    export function read<T>(fn) {
      let item: T;
      (fn(): T);
      return item;
    }
  `, {assert: false, annotate: true});
  let calls = 0;
  assert.equal(read(() => ++calls), undefined);
  assert.equal(calls, 1);
});

test('$ReadOnlyArray checks elements while preserving the original array', () => {
  const {read} = compile('export function read(xs: $ReadOnlyArray<number>) {return xs;}');
  const values = [1];
  assert.equal(read(values), values);
  values.push(2);
  assert.throws(() => read([1, 'bad']), /must be a number/);
});

test('transform-runtime polyfills retain Map key and value assertions', () => {
  const {Store} = compile('export class Store { items: Map<string, number> = new Map(); }', {}, {
    plugins: [
      ['@babel/plugin-proposal-decorators', {legacy: true}],
      ['@babel/plugin-transform-class-properties', {loose: true}],
      ['@babel/plugin-transform-runtime', {corejs: 3}]
    ]
  });
  const store = new Store();
  const MapImpl = store.items.constructor;
  assert.notEqual(MapImpl, Map);
  store.items = new MapImpl([['a', 1]]);
  assert.equal(store.items.get('a'), 1);
  assert.throws(() => {store.items = new MapImpl([[2, 1]]);});
  assert.throws(() => {store.items = new MapImpl([['a', 'bad']]);});
});

test('Rollup drops unused type wrappers and preserves live types and side effects', async () => {
  const {code} = transform(`
    import type {Unused, Used} from 'models';
    import 'side-effects';
    export function read(x: Used) {return x;}
  `);
  const bundle = await rollup({
    input: 'entry',
    external: ['models', 'side-effects', 'flow-runtime'],
    plugins: [{name: 'fixture', resolveId: id => id === 'entry' ? id : null, load: () => code}]
  });
  try {
    const {output} = await bundle.generate({format: 'es'});
    assert.doesNotMatch(output[0].code, /Unused/);
    assert.match(output[0].code, /Used/);
    assert.match(output[0].code, /side-effects/);
    assert.equal(output[0].code.match(/\.tdz\(/g).length, 1);
  } finally {
    await bundle.close();
  }
});
