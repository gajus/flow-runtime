/* @flow */
import './typedefs';

import minimist from 'minimist';

import * as generate from './commands/GenerateCommand';
import * as listDefinitions from './commands/ListDefinitionsCommand';
import * as listTypes from './commands/ListTypesCommand';

// minimist has no runtime export for its Flow type.
export type Argv = {
  _: string[];
  help?: boolean;
};

const commands = {
  [generate.name]: generate,
  [listDefinitions.name]: listDefinitions,
  [listTypes.name]: listTypes
};

export default async function run (args: string[]) {
  const argv: Argv = minimist(args, {string: '_', boolean: 'help'});
  const [name] = argv._;

  if (argv.help || !name) {
    showUsage();
    return;
  }
  if (!Object.hasOwn(commands, name)) {
    throw new Error(`Unknown command: ${name}`);
  }
  return commands[name].run(argv);
}

function showUsage () {
  console.error(`Usage: flow-runtime [OPTIONS]`);
  for (const key in commands) {
    const command = commands[key];
    console.error(`\t${command.name}:\t${command.description}`);
  }
}
