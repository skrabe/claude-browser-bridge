import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.join(import.meta.dirname, '../..');
const files = ['host/test', 'extension/test'].flatMap(folder => fs.readdirSync(path.join(root, folder)).filter(file => file.endsWith('.test.mjs')).map(file => `${folder}/${file}`));
const results = await Promise.all(files.map(file => new Promise(done => {
  const child = spawn(process.execPath, [file], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  let text = '';
  for (const stream of [child.stdout, child.stderr]) stream.on('data', data => (text += data));
  child.once('close', code => done({ file, text, good: code === 0 }));
})));
for (const { file, text, good } of results) console.log(`${good ? 'ok  ' : 'FAIL'} ${file}\n${text}`);
process.exit(results.every(each => each.good) ? 0 : 1);
