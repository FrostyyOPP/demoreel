#!/usr/bin/env node
import { build } from '../src/pipeline.mjs';

const [cmd, ...rest] = process.argv.slice(2);

function usage() {
  console.log(`
demoreel — narrated screen-demo videos from a script

Usage:
  demoreel build <script.yaml> [--out <dir>]

Examples:
  demoreel build examples/sql-join/script.yaml
`);
}

if (cmd !== 'build' || !rest[0]) {
  usage();
  process.exit(cmd ? 1 : 0);
}

const scriptPath = rest[0];
const outIdx = rest.indexOf('--out');
const opts = outIdx >= 0 ? { out: rest[outIdx + 1] } : {};

build(scriptPath, opts).catch((err) => {
  console.error('\n✗ ' + (err && err.message ? err.message : err));
  process.exit(1);
});
