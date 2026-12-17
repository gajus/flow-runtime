/* @flow */

import Type from '../types/Type';
import ObjectType from '../types/ObjectType';
import getErrorMessage from '../getErrorMessage';
import compareTypes from '../compareTypes';

import invariant from '../invariant';

import ObjectTypeProperty from '../types/ObjectTypeProperty';
import TypeParameter from '../types/TypeParameter';
import IntersectionType from '../types/IntersectionType';
import UnionType from '../types/UnionType';
import EmptyType from '../types/EmptyType';
import FunctionType from '../types/FunctionType';


import type Validation, {ErrorTuple, IdentifierPath} from '../Validation';

type Mapper = <V: any, R: any> (v: V) => R;

// Map over the keys in an object.

export default class $ObjMapType<O: {}, M: Mapper> extends Type<$ObjMap<O, M>> {
  typeName: string = '$ObjMapType';

  object: Type<O>;
  mapper: Type<M>;

  *errors (validation: Validation<any>, path: IdentifierPath, input: any): Generator<ErrorTuple, void, void> {
    const {object, mapper} = this;
    const target = object.unwrap();
    invariant(target instanceof ObjectType, 'Target must be an object type.');

    if (input === null || (typeof input !== 'object' && typeof input !== 'function')) {
      yield [path, getErrorMessage('ERR_EXPECT_OBJECT'), this];
      return;
    }

    for (const prop: ObjectTypeProperty<*, *> of target.properties) {
      const returnType = mapProperty(mapper, prop);

      const value = input[prop.key];
      yield* returnType.errors(validation, path.concat(prop.key), value);
    }
  }

  accepts (input: any): boolean {
    const {object, mapper} = this;
    const target = object.unwrap();
    invariant(target instanceof ObjectType, 'Target must be an object type.');

    if (input === null || (typeof input !== 'object' && typeof input !== 'function')) {
      return false;
    }

    for (const prop: ObjectTypeProperty<*, *> of target.properties) {
      const returnType = mapProperty(mapper, prop);

      const value = input[prop.key];
      if (!returnType.accepts(value)) {
        return false;
      }
    }
    return true;
  }

  compareWith (input: Type<any>): -1 | 0 | 1 {
    return compareTypes(this.unwrap(), input);
  }

  unwrap (): Type<$ObjMap<O, M>> {

    const {object, mapper} = this;
    const target = object.unwrap();
    invariant(target instanceof ObjectType, 'Target must be an object type.');

    const {context} = this;
    const args = [];

    for (const prop: ObjectTypeProperty<*, *> of target.properties) {
      args.push(context.property(
        prop.key,
        mapProperty(mapper, prop)
      ));
    }

    return context.object(...args);
  }

  toString (): string {
    return `$ObjMap<${this.object.toString()}, ${this.mapper.toString()}>`;
  }

  toJSON () {
    return {
      typeName: this.typeName,
      object: this.object,
      mapper: this.mapper
    };
  }
}

function mapProperty (mapper, prop) {
  // Preserve the existing single-function API, which maps property keys.
  if (!(mapper instanceof IntersectionType || mapper instanceof UnionType)) {
    const fn = mapper.unwrap();
    invariant(fn instanceof FunctionType, 'Mapper must be a function type.');
    return fn.invoke(mapper.context.literal(prop.key));
  }
  return mapValue(mapper, prop.value);
}

// An intersection describes overloads. Try them in declaration order.
// A union keeps every applicable result. Each generic call gets fresh parameters.
function mapValue (mapper, value) {
  const {context} = mapper;
  if (mapper instanceof IntersectionType || mapper instanceof UnionType) {
    const results = [];
    for (const variant of mapper.types) {
      const result = mapValue(variant, value);
      if (result instanceof EmptyType) continue;
      if (mapper instanceof IntersectionType) return result;
      results.push(result);
    }
    return results.length ? context.union(...results) : context.empty();
  }
  const fn = mapper.unwrap();
  invariant(fn instanceof FunctionType, 'Mapper must be a function type.');
  const result = fn.invoke(value);
  const param = fn.params[0] && fn.params[0].type;
  if (!(result instanceof EmptyType) && param instanceof TypeParameter) {
    param.recorded = value;
  }
  return result;
}
