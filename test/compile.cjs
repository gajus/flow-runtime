'use strict';

const babel = require('@babel/core');
const plugin = require('babel-plugin-flow-runtime').default;

// Exercise the same built plugin and runtime entry points a consumer imports.
function transform(source, options = {}, {sourceType = 'module', plugins = [], filename = 'case.js'} = {}) {
  return babel.transformSync('// @flow\n' + source, {
    filename, sourceType, babelrc: false, configFile: false, ast: true,
    presets: [require.resolve('@babel/preset-flow')],
    plugins: [[plugin, {assert: true, annotate: false, ...options}], ...plugins]
  });
}

function execute(code, load = require) {
  const module = {exports: {}};
  new Function('module', 'exports', 'require', code)(module, module.exports, load);
  return module.exports;
}

function compile(source, options, settings = {}) {
  const plugins = [...(settings.plugins || []), require.resolve('@babel/plugin-transform-modules-commonjs')];
  return execute(transform(source, options, {...settings, plugins}).code, settings.load);
}

module.exports = {transform, execute, compile};
