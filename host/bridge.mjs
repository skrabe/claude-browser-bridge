#!/usr/bin/env node
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 20 || (major === 20 && minor < 11)) {
  console.error(`Claude Browser Bridge needs Node 20.11 or newer, and this is ${process.version} (${process.execPath}). Install a newer Node, then run host/setup.mjs install with it.`);
  process.exit(1);
}
await import(process.argv.includes('--native-host') ? './relay.mjs' : './agent/server.mjs');
