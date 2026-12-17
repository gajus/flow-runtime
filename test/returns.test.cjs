'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const runtime = require('flow-runtime');
const {compile} = require('./compile.cjs');

for (const [name, body] of [
  ['declaration', 'const value = 1;'],
  ['expression', 'Math.abs(-1);'],
  ['one-sided branch', 'if (false) return "ok";'],
  ['while may not run', 'while (false) return "ok";'],
  ['for-of may not run', 'for (const value of []) return "ok";'],
  ['switch may not match', 'switch (2) {case 1: return "ok";}'],
  ['try-finally may fall through', 'try {Math.abs(-1);} finally {Math.abs(-2);}'],
  ['nested return is not an outer return', 'function inner() {return "ok";} inner();']
]) test('nonempty fallthrough after ' + name + ' checks undefined', () => {
  const output = compile('export function foo(): string {' + body + '}');
  assert.throws(() => output.foo(), /must be a string/);
});
test('the already-fixed empty body remains checked', () => {
  assert.throws(() => compile('export function foo(): string {}').foo());
});
test('the actual returned branch still succeeds', () => {
  const output = compile('export function foo(flag): string {if (flag) return "ok";}');
  assert.equal(output.foo(true), 'ok'); assert.throws(() => output.foo(false));
});
test('both returning branches retain their values', () => {
  const output = compile('export function foo(flag): string {if (flag) return "yes"; else return "no";}');
  assert.equal(output.foo(true), 'yes'); assert.equal(output.foo(false), 'no');
});
test('existing explicit invalid returns remain rejected', () => {
  assert.throws(() => compile('export function foo(): string {return 1;}').foo());
});
test('a thrown application exception is not replaced by a tail assertion', () => {
  const output = compile('export function foo(error): string {throw error;}');
  const failure = new Error('application'); assert.throws(() => output.foo(failure), error => error === failure);
});
test('void and nullable fallthrough remain allowed', () => {
  assert.equal(compile('export function foo(): void {const value = 1;}').foo(), undefined);
  assert.equal(compile('export function foo(): ?string {const value = 1;}').foo(), undefined);
});
test('unannotated functions remain unchecked', () => {
  assert.equal(compile('export function foo() {const value = 1;}').foo(), undefined);
});
test('assertions disabled do not add fallthrough checks', () => {
  assert.equal(compile('export function foo(): string {const value = 1;}', {assert: false, annotate: true}).foo(), undefined);
});
test('warn mode warns and preserves the undefined result', () => {
  const warnings = [], old = runtime.emitWarningMessage;
  runtime.emitWarningMessage = message => warnings.push(message);
  try {
    const output = compile('export function foo(): string {const value = 1;}', {assert: false, warn: true, annotate: false});
    assert.equal(output.foo(), undefined); assert.equal(warnings.length, 1);
  } finally { runtime.emitWarningMessage = old; }
});
test('an async explicit return keeps its existing resolution behavior', async () => {
  assert.equal(await compile('export async function foo(): Promise<string> {return "ok";}').foo(), 'ok');
});
test('a generator explicit return keeps yield and completion values', () => {
  const iterator = compile('export function* foo(): Generator<number, string, void> {yield 1; return "ok";}').foo();
  assert.deepEqual(iterator.next(), {value: 1, done: false});
  assert.deepEqual(iterator.next(), {value: 'ok', done: true});
});
test('a synchronous Promise return keeps its existing resolution behavior', async () => {
  assert.equal(await compile('export function foo(): Promise<string> {return Promise.resolve("ok");}').foo(), 'ok');
});

test('async Promise fallthrough checks the resolved type', async () => {
  const {read} = compile('export async function read(flag): Promise<string> {if (flag) return "ok";}');
  assert.equal(await read(true), 'ok');
  await assert.rejects(read(false), /Return Type/);
});

test('a missing synchronous Promise<void> is not a fulfilled promise', () => {
  for (const body of ['return;', 'const x = 1;']) {
    const {read} = compile('export function read(): Promise<void> {' + body + '}');
    assert.throws(read, /Promise/);
  }
});
