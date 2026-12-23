import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { TOOLS } from '../agent/tools.mjs';
import { GUIDE } from '../agent/guide.mjs';

const LONGEST = 2048;
const failed = [];
const check = (name, holds, detail = '') => {
  console.log(`  ${holds ? 'ok   ' : 'FAIL '} ${name}${holds ? '' : '  ' + detail}`);
  if (!holds) failed.push(name);
};

for (const tool of TOOLS) check(`${tool.name}: its description is short enough for every client`, tool.description.length <= LONGEST, tool.description.length);

check('only the two tools that just read call themselves read-only', TOOLS.filter(tool => tool.annotations?.readOnlyHint).map(tool => tool.name).join() === 'find,look');

const untyped = [];
const walk = (schema, path) => {
  if (!schema || typeof schema !== 'object') return;
  if (!schema.type && !schema.anyOf) untyped.push(path);
  for (const [name, each] of Object.entries(schema.properties || {})) walk(each, `${path}.${name}`);
  for (const each of schema.anyOf || []) walk(each, path);
  if (schema.type === 'array') walk(schema.items, path + '[]');
};
for (const tool of TOOLS) walk(tool.inputSchema, tool.name);
check('every field of a schema has a type', !untyped.length, untyped.join(', '));

const steps = TOOLS.find(tool => tool.name === 'act').inputSchema.properties.steps.items.properties.do;
const unexplained = steps.enum.filter(name => !GUIDE[name] && !new RegExp(`\\b${name}\\b`).test(steps.description));
check('every step is explained somewhere', !unexplained.length, unexplained.join(', '));

const { extractText, getDocumentProxy } = await import('../agent/vendor/unpdf/dist/index.mjs');
const words = 'BT /F1 24 Tf 20 100 Td (Hello PDF) Tj ET';
const pdf = `%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n4 0 obj<</Length ${words.length}>>stream\n${words}\nendstream endobj\n5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>`;
const read = await getDocumentProxy(new TextEncoder().encode(pdf)).then(document => extractText(document, { mergePages: true })).catch(error => ({ text: error.message }));
check('the PDF reader that comes with it works from its own folder', /Hello PDF/.test(read.text), read.text);

const child = spawn(process.execPath, [new URL('../bridge.mjs', import.meta.url).pathname], { stdio: ['pipe', 'pipe', 'inherit'], env: { ...process.env, CBB_SOCK: '/tmp/cbb-no-such-browser.sock' } });
const answers = new Map();
let text = '';
child.stdout.on('data', data => {
  text += data;
  for (let end = text.indexOf('\n'); end >= 0; end = text.indexOf('\n')) {
    const message = JSON.parse(text.slice(0, end));
    text = text.slice(end + 1);
    answers.get(message.id)?.(message);
  }
});
const ask = (id, method, params = {}) => new Promise(done => {
  answers.set(id, done);
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
});
const bell = setTimeout(() => {
  console.log('  FAIL  the server did not answer in 20 s');
  child.kill();
  process.exit(1);
}, 20_000);
const { result: hello } = await ask(1, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '0' } });
const { version } = JSON.parse(fs.readFileSync(new URL('../../extension/manifest.json', import.meta.url), 'utf8'));
const code = /const CODE = '([^']+)'/.exec(fs.readFileSync(new URL('../../extension/background.js', import.meta.url), 'utf8'))?.[1];
check('the extension code carries the version of its manifest, or it would be reloaded again and again', code === version, `${code} and ${version}`);
check('the server says its name and the version of the extension', hello.serverInfo.name === 'browser-bridge' && hello.serverInfo.version === version, JSON.stringify(hello.serverInfo));
const { result: list } = await ask(2, 'tools/list');
check('it lists five tools', list.tools.map(tool => tool.name).join() === 'open,act,find,look,dialog', list.tools.map(tool => tool.name).join());
const { error } = await ask(3, 'server/discover');
check('an unknown request gets a proper error', error?.code === -32601, JSON.stringify(error));
const { result: lost } = await ask(4, 'tools/call', { name: 'open', arguments: { url: 'https://example.com' } });
check('without a browser it says what to do', lost.isError && /browser|extension/i.test(lost.content[0].text), JSON.stringify(lost));
clearTimeout(bell);
child.kill();
console.log(failed.length ? `\n${failed.length} failed` : '\nall passed');
process.exit(failed.length ? 1 : 0);
