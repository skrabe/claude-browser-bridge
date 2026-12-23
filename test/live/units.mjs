import { CODE } from './where.mjs';
import fs from 'node:fs';
import os from 'node:os';

const box = fs.mkdtempSync(os.tmpdir() + '/units-');
process.env.CBB_NOTES = box + '/notes';
process.env.CBB_RECEIPTS = box + '/receipts';
const { hide, scrub, store, withoutPasswords } = await import(`${CODE}/vault.mjs`);
const { pack, reader } = await import(`${CODE}/wire.mjs`);
const { createMemory } = await import(`${CODE}/memory.mjs`);
const { createAtlas } = await import(`${CODE}/appmap.mjs`);
let bad = 0;
const check = (name, good, seen = '') => {
  if (!good) bad++;
  console.log(`${good ? 'ok  ' : 'FAIL'} ${name}${good ? '' : '\n       ' + (typeof seen === 'string' ? seen : JSON.stringify(seen))}`);
};

const memory = createMemory();
hide('swordfish', 'pw');
memory.tip('https://shop.example/', 'log in with swordfish first');
const kept = fs.readFileSync(box + '/notes/shop.example.json', 'utf8');
check('a named secret reaches no note, also when it is a plain word', !kept.includes('swordfish') && kept.includes('(secret pw)'), kept);
hide('demo');
hide('4242 4242 4242 4242');
check('a short plain word that was typed is not hidden everywhere', scrub('demo shop') === 'demo shop', scrub('demo shop'));
check('a card is hidden in any spelling', scrub('card 4242424242424242 and 4242-4242-4242-4242') === 'card (hidden) and (hidden)', scrub('card 4242424242424242 and 4242-4242-4242-4242'));
hide('a+b "c"/ž', 'odd');
check('a secret is hidden in JSON and in addresses', scrub(`${JSON.stringify('a+b "c"/ž')} ${encodeURIComponent('a+b "c"/ž')}`) === '"(secret odd)" (secret odd)', scrub(`${JSON.stringify('a+b "c"/ž')} ${encodeURIComponent('a+b "c"/ž')}`));

const bodies = ['{"user":"mila","password":"kvakac \\"77\\"","n":1}', 'user=mila&user%5Bpassword%5D=kvakac77&go=1', 'login_pwd=kvakac77', '------x\r\nContent-Disposition: form-data; name="passwd"\r\n\r\nkvakac77\r\n------x--', '{"variables":{"input":{"newPassword":"kvakac77","cvc":"kvakac77"}}}'];
const masked = bodies.map(withoutPasswords);
check('a password in sent data is not shown, the rest is', !masked.join().includes('kvakac') && masked[0].includes('"user":"mila"') && masked[1].endsWith('&go=1') && withoutPasswords('{"passenger":"Ana","passport":"HR1"}') === '{"passenger":"Ana","passport":"HR1"}', masked.join('\n'));

const { createPage } = await import(`${CODE}/page.mjs`);
const repeated = [];
const lone = createPage({ tabId: 1, ids: {}, link: { epoch: () => 0, generation: () => 0, call: async (method, params, more) => (more?.again && repeated.push(params.cdpMethod), {}) } });
for (const method of ['DOM.setFileInputFiles', 'Page.reload', 'Input.insertText', 'DOM.describeNode']) await lone.cdp(method, {});
check('after a lost connection only what changes nothing is asked again', repeated.join() === 'DOM.describeNode', repeated.join());

const locked = box + '/locked';
fs.mkdirSync(locked, { mode: 0o500 });
check('a folder that cannot be written fails nothing', process.getuid?.() === 0 || (store(locked + '/deep/x.json', 'x') === false && !!createAtlas(locked + '/maps')));
const trail = ['/100%/start', '/100%/next', '/100%/done'].flatMap(place => [{ kind: 'type', text: 'chair', role: 'textbox', name: 'Name', url: 'https://sale.example' + place }, { kind: 'click', name: 'Next', role: 'button', url: 'https://sale.example' + place }]);
let learned = null;
try {
  learned = memory.learn({ goal: 'book a chair', trail, start: 'https://sale.example/100%/start', values: {}, calls: 2, ran: '', clean: true });
} catch (error) {
  learned = error;
}
check('an address with a bare % can be learned from', !(learned instanceof Error), String(learned));

const seen = [];
let broken = 0;
const take = reader(message => seen.push(message), () => broken++);
const stream = Buffer.concat([pack({ id: 1, text: 'ž'.repeat(5000) }), pack({ id: 2 }), pack(3)]);
for (let at = 0; at < stream.length; at += 7) take(stream.subarray(at, at + 7));
check('messages come out whole from any cut', seen.length === 3 && seen[0].text.length === 5000 && seen[2] === 3, seen.length);
const head = Buffer.alloc(4);
head.writeUInt32LE(3, 0);
reader(() => {}, () => broken++)(Buffer.concat([head, Buffer.from('{x}')]));
check('a broken message is told', broken === 1, broken);

fs.chmodSync(locked, 0o700);
fs.rmSync(box, { recursive: true, force: true });
process.exit(bad ? 1 : 0);
