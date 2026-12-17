#!/usr/bin/env node
'use strict';

const argv = process.argv.slice(2);

const run = require('./lib').default;

run(argv).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
