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
  if (config) {
    dirnames.push(...config.get('include'), ...config.get('libs'));
  }
  if (dirnames.length === 1) {
    dirnames.push('./flow-typed');
  }
  return dirnames.filter(existsSync);
}
