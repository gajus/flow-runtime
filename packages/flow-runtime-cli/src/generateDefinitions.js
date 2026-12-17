/* @flow */
import generate from '@babel/generator';
import {format} from 'prettier';
import path from 'path';
import {existsSync} from 'fs';

import crawlTypeDependencies from './crawlTypeDependencies';
import crawlTypeDefinitions from './crawlTypeDefinitions';
import loadFlowConfig from './loadFlowConfig';
import buildProgram from './buildProgram';

import type {FlowConfig} from 'flow-config-parser';

export default async function generateDefinitions (searchPaths: string[]) {

  const config = await loadFlowConfig();
  const definitionFolders = getDefinitionFolders(config);
  const dependencies = await crawlTypeDependencies(searchPaths);

  const prog = buildProgram(
    config,
    dependencies,
    await crawlTypeDefinitions(definitionFolders, dependencies.packageDefinitions)
  );

  const {code} = generate(prog);
  return format(code, {parser: 'babel', trailingComma: 'none'});
};


export function getDefinitionFolders (config: ? FlowConfig): string[] {
  const dirnames = [path.resolve(__dirname, '..', 'flow-builtins')];
  const root = config && config.projectRoot || process.cwd();
  dirnames.push(path.resolve(root, 'flow-typed'));
  if (config) {
    for (const folder of [...config.get('include'), ...config.get('libs'), ...config.get('lib')]) {
      dirnames.push(path.resolve(root, folder.replace(/<PROJECT_ROOT>/g, root)));
    }
  }
  return dirnames.filter(existsSync);
}
