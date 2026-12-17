'use strict';

const assert = require('node:assert/strict');
const {test} = require('node:test');
const t = require('flow-runtime');
const {compile, transform} = require('./compile.cjs');

const classes = {
  plugins: [
    ['@babel/plugin-proposal-decorators', {legacy: true}],
    ['@babel/plugin-transform-class-properties', {loose: true}]
  ]
};

test('conditional var bindings can supply qualified types (#216)', () => {
  const {read} = compile(`
    if (true) { var Foo = {BAR: Date}; } else { var Foo = {BAR: Date}; }
    export function read(item: Foo.BAR) { return item; }
  `);
  const date = new Date();
  assert.equal(read(date), date);
  assert.throws(() => read(123));
});

test('opaque aliases validate their representation, including type arguments (#209)', () => {
  const {Id, read} = compile(`
    export opaque type Id = string;
    opaque type Box<T> = {value: T};
    export function read(box: Box<Id>) { return box.value; }
  `);
  assert.ok(Id.accepts('ok'));
  assert.equal(read({value: 'ok'}), 'ok');
  assert.throws(() => read({value: 3}));
});

test('a class field remains enumerable, configurable and validated (#192, #134)', () => {
  const {Item} = compile('export class Item { value: number; constructor(x) {this.value = x;} }', {}, classes);
  const item = new Item(2);
  assert.deepEqual({...item}, {value: 2});
  assert.throws(() => { item.value = false; });
  assert.equal(item.value, 2);
  assert.equal(new Item(3).value, 3);
  Object.defineProperty(item, 'value', {value: 4});
  assert.equal(item.value, 4);
});

test('class metadata lists implemented interfaces and inherited properties once (#127, #217, #214)', () => {
  const {Child, read} = compile(`
    interface Named { name: string }
    class Parent { value: any; name: string; }
    export class Child extends Parent implements Named { value: number; }
    type Value<C: Parent> = $PropertyType<C, 'value'>;
    export function read(x: Value<Child>) { return x; }
  `, {annotate: true}, classes);
  const annotation = t.getAnnotation(Child);
  assert.deepEqual(annotation.interfaces.map(type => type.name), ['Named']);
  assert.deepEqual(annotation.properties.map(prop => prop.key).sort(), ['constructor', 'name', 'value']);
  assert.equal(read(3), 3);
  assert.throws(() => read('bad'));
});

test('generic unions accept heterogeneous arrays and keep checking every member (#182)', () => {
  const {read} = compile(`
    type Many<T> = T | T[];
    export function read(x: Many<number | string>) {return x;}
  `);
  assert.deepEqual(read([1, 'a']), [1, 'a']);
  assert.throws(() => read([1, false]));
});

test('nested functions can reuse outer generic parameters (#94, #227)', () => {
  const {make} = compile(`
    export function make<T>(x: T) {
      return function inner(y: ?T = x): T {
        if (y == null) throw new Error('empty');
        return y;
      };
    }
  `, {annotate: true});
  assert.equal(make(1)(), 1);
  assert.throws(() => make(1)('bad'));
});

test('literal constants stay narrow through $Values<typeof object> (#252)', () => {
  const {Kind, Other} = compile(`
    export const ONE: 'one' = 'one';
    export const TWO: 'two' = 'two';
    const KINDS = {ONE, OTHER: TWO};
    export type Kind = $Values<typeof KINDS>;
    const other = {name: 'widened'};
    export type Other = $Values<typeof other>;
  `);
  assert.equal(Kind.accepts('one'), true);
  assert.equal(Kind.accepts('two'), true);
  assert.equal(Kind.accepts('other'), false);
  assert.equal(Other.accepts('other'), true);
});

test('object spreads distribute over unions and merge intersections in order (#203, #204)', () => {
  const {Entry} = compile(`
    type A = {tag: 'a'} & {x: number};
    type B = {tag: 'b', y: string};
    type Either = A | B;
    export type Entry = {|id: boolean, ...Either, id: number|};
  `);
  assert.ok(Entry.accepts({id: 1, tag: 'a', x: 2}));
  assert.ok(Entry.accepts({id: 1, tag: 'b', y: 'yes'}));
  assert.equal(Entry.accepts({id: 1, tag: 'a', y: 'no'}), false);
  assert.equal(Entry.accepts({id: 1, tag: 'b', y: 'yes', x: 2}), false);
  assert.equal(Entry.accepts({id: true, tag: 'a', x: 2}), false);
});

test('an imported alias can supply properties to a spread (#230)', () => {
  const models = compile('export type Model = {n: number};');
  const {Item} = compile("import type {Model} from 'models'; export type Item = {...Model, id: string};",
    {}, {load: name => name === 'models' ? models : require(name)});
  assert.ok(Item.accepts({n: 2, id: 'ok'}));
  assert.throws(() => Item.assert({n: 'bad', id: 'ok'}));
});

test('overloaded object mappers handle nested shapes and union alternatives (#195)', () => {
  const {Partial, Results} = compile(`
    type Deep<O: Object> = Object & $Shape<$ObjMap<O, (<V: Object>(V) => Deep<V>) & (<V>(V) => V)>>;
    export type Partial = Deep<{a: string, nested: {b: number, c: string}}>;
    export type Results = $ObjMap<{a: number}, ((number) => string) | ((number) => boolean)>;
  `);
  assert.ok(Partial.accepts({nested: {b: 2}}));
  assert.throws(() => Partial.assert({nested: {b: 'wrong'}}));
  assert.ok(Results.accepts({a: true}));
  assert.ok(Results.accepts({a: 'ok'}));
  assert.throws(() => Results.assert({a: 2}));
});

test('unambiguous input can be compiled to CommonJS (#242)', () => {
  const {code} = transform('type X = number; const a: X = 2;', {}, {
    sourceType: 'unambiguous', plugins: ['@babel/plugin-transform-modules-commonjs']
  });
  assert.doesNotMatch(code, /\bimport\b/);
  assert.match(code, /require\("flow-runtime"\)/);
});

test('unchecked parameters need no type-only import, but aliases and values do (#239)', () => {
  const {code} = transform(`
    import type {Unused} from 'empty';
    import {type Model, type Extra, load} from 'models';
    export type Data = Model;
    export function read(x: Unused): Extra {return load(x);}
  `, {assert: false, annotate: false});
  assert.doesNotMatch(code, /empty|Unused|Extra/);
  assert.match(code, /Model/);
  assert.match(code, /load/);
});

test('pragmas respect plugin defaults, strict directives and explicit assertion mode (#89, #132, #167)', () => {
  const source = 'export function read(x: number) {return x;}';
  const opts = {optInOnly: true, assert: false, annotate: false};
  assert.equal(compile(source, {optInOnly: true}).read(false), false);
  assert.equal(compile('/* @flow-runtime */\n' + source, opts).read(false), false);
  assert.throws(() => compile('/* @flow-runtime */\n' + source, {assert: undefined}).read(false));
  const {read} = compile('// @flow-runtime assert\n"use strict";\n' + source, {...opts, warn: true});
  assert.throws(() => read(false), /number/);
});

test('React propTypes can be enabled separately from assertions (#118)', () => {
  const {View} = compile(`
    import React from 'react';
    export class View extends React.Component<{name: string}> {}
  `, {assert: false, propTypes: true}, classes);
  assert.equal(typeof View.propTypes.name, 'function');
});

test('the warning formatter returns text without emitting a warning (#121)', () => {
  assert.match(t.makeWarningMessage(t.validate(t.number(), 'bad')), /must be a number/);
  assert.equal(t.makeWarningMessage(t.validate(t.number(), 1)), undefined);
});

test('suppression can target React.Node without disabling other checks (#196, #198)', () => {
  const {render} = compile(`
    import React from 'react';
    export function render(child: React.Node, count: number) {return child;}
  `, {suppressTypes: ['React.Node']});
  assert.equal(render('text', 1), 'text');
  assert.throws(() => render('text', 'wrong'));
});
