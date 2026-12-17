import {nodeResolve} from "@rollup/plugin-node-resolve";
import {babel} from '@rollup/plugin-babel';

const plugins = () => [
  nodeResolve(),
  babel({
    babelHelpers: 'bundled',
    babelrc: false,
    presets: [
      ['@babel/preset-env', {targets: 'defaults', modules: false}],
      '@babel/preset-flow'
    ]
  })
];

export default [
  {
    input: 'src/index.cjs.js',
    output: [
      {file: 'dist/flow-runtime.js', format: 'cjs', exports: 'default'},
      {file: 'dist/flow-runtime.umd.js', format: 'umd', name: 'flow-runtime', exports: 'default'}
    ],
    plugins: plugins()
  },
  {
    input: 'src/index.js',
    output: {file: 'dist/flow-runtime.es2015.js', format: 'es'},
    plugins: plugins()
  }
];
