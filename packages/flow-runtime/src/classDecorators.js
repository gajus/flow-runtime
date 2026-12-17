/* @flow */

import type Type from './types/Type';

type ValueDescriptor<T> = {
  writable: boolean;
  initializer?: () => T;
  enumerable: boolean;
  configurable: boolean;
};

type AccessorDescriptor<T> = {
  get: () => ? T;
  set: (value: T) => void;
  enumerable: boolean;
  configurable: boolean;
};

export type Descriptor<T>
 = AccessorDescriptor<T>
 | ValueDescriptor<T>
 ;

type TypeSource<T>
 = (() => Type<T>)
 | Type<T>
 ;

export function makePropertyDescriptor <O: {} | Function, T> (typeSource: TypeSource<T>, input: O, propertyName: string, descriptor: Descriptor<T>, shouldAssert: boolean): ? Descriptor<T> {
  if (typeof descriptor.get === 'function' && typeof descriptor.set === 'function') {
    return augmentExistingAccessors(typeSource, input, propertyName, (descriptor: $FlowIssue<AccessorDescriptor<T>>), shouldAssert);
  }
  else {
    return propertyToAccessor(typeSource, input, propertyName, (descriptor: $FlowIssue<ValueDescriptor<T>>), shouldAssert);
  }
}

function makePropertyName (name: string): string {
  return `_flowRuntime$${name}`;
}

function getClassName (input: Function | Object): string {
  if (typeof input === 'function') {
    return input.name || '[Class anonymous]';
  }
  else if (typeof input.constructor === 'function') {
    return getClassName(input.constructor);
  }
  else {
    return '[Class anonymous]';
  }
}

function resolveType <T> (receiver: any, typeSource: TypeSource<T>): Type<T> {
  if (typeof typeSource === 'function') {
    return typeSource.call(receiver);
  }
  else {
    return typeSource;
  }
}

function propertyToAccessor <O: {}, T> (typeSource: TypeSource<T>, input: O, propertyName: string, descriptor: ValueDescriptor<T>, shouldAssert: boolean): AccessorDescriptor<T> {
  const safeName = Symbol(makePropertyName(propertyName));
  const className = getClassName(input);
  const {initializer, writable, ...config} = descriptor;

  const propertyPath = [className, propertyName];

  function store (receiver, value) {
    Object.defineProperty(receiver, safeName, {writable: true, configurable: true, value});
    // Keep validation on later writes while exposing the field to keys, spread and clone.
    if (receiver !== input && !Object.prototype.hasOwnProperty.call(receiver, propertyName)) {
      Object.defineProperty(receiver, propertyName, accessor);
    }
  }

  const accessor = {
    ...config,
    type: 'accessor',
    get (): ? T {
      if (Object.prototype.hasOwnProperty.call(this, safeName)) {
        return (this: any)[safeName];
      }
      else if (initializer) {
        const type = resolveType(this, typeSource);
        const value = initializer.call(this);
        const context = type.context;
        context.check(type, value, 'Default value for property', propertyPath);
        store(this, value);
        return value;
      }
      else {
        store(this, undefined);
      }
    },
    set (value: T): void {
      const type = resolveType(this, typeSource);
      const context = type.context;
      if (shouldAssert) {
        context.assert(type, value, 'Property', propertyPath);
      }
      else {
        context.warn(type, value, 'Property', propertyPath);
      }
      if (Object.prototype.hasOwnProperty.call(this, safeName)) {
        this[safeName] = value;
      }
      else {
        store(this, value);
      }
    }
  };
  return accessor;
}

function augmentExistingAccessors <O: {}, T> (typeSource: TypeSource<T>, input: O, propertyName: string, descriptor: AccessorDescriptor<T>, shouldAssert: boolean) {

  const className = getClassName(input);
  const propertyPath = [className, propertyName];

  const originalSetter = descriptor.set;

  descriptor.set = function set (value: T): void {
    const type = resolveType(this, typeSource);
    const context = type.context;
    if (shouldAssert) {
      context.assert(type, value, 'Property', propertyPath);
    }
    else {
      context.warn(type, value, 'Property', propertyPath);
    }
    originalSetter.call(this, value);
  };

}

