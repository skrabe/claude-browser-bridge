import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');
export const CODE = ROOT + '/host/agent';
export const SERVER = process.env.LAB_SERVER || ROOT + '/host/bridge.mjs';
export const HOST = process.env.LAB_HOST || ROOT + '/host/bridge.mjs';
export const EXTENSION = process.env.LAB_EXTENSION || ROOT + '/extension';
