/* @flow */
import crawlTypeDefinitions from '../crawlTypeDefinitions';
import {getDefinitionFolders} from '../generateDefinitions';
import loadFlowConfig from '../loadFlowConfig';

import type {Argv} from '../';
import type {FlowModule} from '../Graph';

export const name = 'list-defs';

export const description = 'Lists all the types found in definition files.';

export async function run (argv: Argv) {
  const config = await loadFlowConfig();
  const definitionFolders = getDefinitionFolders(config);
  const definitions = await crawlTypeDefinitions(definitionFolders);
  console.log(dumpModule(definitions));
};

function dumpModule (module: FlowModule, indent: number = 0): string {
  const lines = [
    module.name ? `Module: ${module.name}` : 'Global'
  ];

  let count = 0;

  for (const name in module.entities) {
    const entity = module.entities[name];
    if (!entity.path) {
      continue;
    }
    if (name !== 'module.exports') {
      count++;
    }
    lines.push(`  ${name}`);
  }

  for (const name in module.modules) {
    count++;
    lines.push(dumpModule(module.modules[name]));
  }

  if (count === 0) {
    return '';
  }

  return lines.filter(String).join('\n');
}
