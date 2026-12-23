import fs from 'node:fs';
import os from 'node:os';
import { client } from './client.mjs';
import { launch } from './launch.mjs';
import { report } from './lab.mjs';
import { EXTENSION, SERVER } from './where.mjs';

const { check, end } = report();
const copy = fs.mkdtempSync(os.tmpdir() + '/update-');
fs.cpSync(EXTENSION, copy, { recursive: true });
const file = copy + '/background.js';
const now = fs.readFileSync(file, 'utf8');
fs.writeFileSync(file, now.replace(/const CODE = '[^']*'/, "const CODE = '0.9.0'"));
const lab = await launch(+(process.env.LAB_INDEX || 58), { extension: copy });
const env = { CBB_SOCK: lab.sock, CBB_NOTES: '0', CBB_MAPS: '0' };
const page = 'data:text/html,<h1>Ready</h1>';
try {
  fs.writeFileSync(file, now);
  const first = client(SERVER, env);
  const one = await first.call('open', { url: page });
  check('new files are taken up without anyone pressing reload', /Ready/.test(one.s), one.s);
  first.end();
  fs.writeFileSync(file, now.replace(/const CODE = '[^']*'/, "const CODE = '0.8.0'"));
  fs.rmSync(lab.sock + '.reloaded', { force: true });
  const stale = client(SERVER, env);
  const two = await stale.call('open', { url: page });
  check('an extension that fits is left alone', /Ready/.test(two.s) && !fs.existsSync(lab.sock + '.reloaded'), two.s);
  stale.end();
} finally {
  await lab.close();
  fs.rmSync(copy, { recursive: true, force: true });
  fs.rmSync(lab.sock + '.reloaded', { force: true });
}
process.exit(end() ? 1 : 0);
