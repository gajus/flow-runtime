// @flow
import t, {type Type} from 'flow-runtime';

const positive: Type<number> = t.refinement(t.number(), value => value > 0 ? null : 'expected positive');
const result: boolean = positive.accepts('unknown');
const valid: number = positive.assert(2);
const list: Array<number> = t.array(positive).assert([1, 2]);
const failed: boolean = t.validate(positive, 0).hasErrors();

// $FlowExpectedError[incompatible-type] accepts returns a boolean
const wrong: string = positive.accepts(2);
// $FlowExpectedError[prop-missing] a validator has no such method
positive.unknownMethod();
// $FlowExpectedError[extra-arg] accepts takes one argument
positive.accepts(2, 3);
