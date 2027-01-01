import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const root = path.join(import.meta.dirname, '../..');
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'cbb-'));
process.env.HOME = home;
process.env.CBB_SOCK = path.join(home, 's.sock');
const config = process.platform === 'darwin' ? 'Library/Application Support' : '.config';
const chrome = process.platform === 'darwin' ? 'Google/Chrome' : 'google-chrome';
const at = (...names) => path.join(home, config, ...names);
const manifest = dir => at(dir, 'NativeMessagingHosts/com.claude.browserbridge.json');
const browser = (dir, ownFolder) => {
  fs.mkdirSync(at(dir, 'Default'), { recursive: true });
  fs.writeFileSync(at(dir, 'Local State'), '{}');
  fs.writeFileSync(at(dir, 'Default/Secure Preferences'), '{}');
  if (ownFolder) fs.mkdirSync(at(dir, 'NativeMessagingHosts'));
};
const failed = [];
const holds = (name, good) => {
  console.log(`  ${good ? 'ok   ' : 'FAIL '} ${name}`);
  if (!good) failed.push(name);
};
const install = path.join(home, 'bridge');
for (const part of ['host', 'extension', 'skill']) fs.cpSync(path.join(root, part), path.join(install, part), { recursive: true });
const setup = command => spawnSync(process.execPath, [path.join(install, 'host/setup.mjs'), command], { encoding: 'utf8', env: process.env });

const app = dir => {
  browser(dir, false);
  fs.writeFileSync(at(dir, 'Preferences'), '{}');
};
app('SomeApp');
holds('refuses to install without a browser', setup('install').status !== 0);

const own = ['Vivaldi', 'Microsoft Edge', 'Google/Chrome Beta', 'net.imput.helium', 'com.openai.atlas/browser-data/host'];
const shared = ['BraveSoftware/Brave-Browser', 'Comet', 'Arc/User Data', 'Dia/User Data', 'com.operasoftware.Opera'];
for (const dir of shared) {
  browser(dir, false);
  setup('install');
  holds(`${dir} alone is registered in Chrome's folder, where it looks`, fs.existsSync(manifest(chrome)));
  fs.rmSync(at(dir), { recursive: true });
  fs.rmSync(at(chrome), { recursive: true });
}
for (const dir of own) browser(dir, false);
browser(shared[0], false);
holds('installs', setup('install').status === 0);
for (const dir of own) holds(`${dir} is registered in its own folder`, fs.existsSync(manifest(dir)));
holds('leaves an app that is no browser alone', !fs.existsSync(at('SomeApp/NativeMessagingHosts')));
holds('status has nothing to report', !setup('status').stderr.includes('not registered'));

const registered = fs.readFileSync(manifest(chrome), 'utf8');
fs.rmSync(at(chrome), { recursive: true });
fs.rmSync(at('Vivaldi'), { recursive: true });
browser('Newer Browser', false);
const report = setup('status').stderr;
holds('status names what is not registered', /not registered: .*Newer Browser/.test(report) && report.split('not registered')[1].includes(path.join(config, chrome)));

const { pack, reader } = await import('../agent/wire.mjs');
const { connect, WANTED } = await import('../agent/link.mjs');
const answers = { hostInfo: { browser: process.pid, clients: 1 }, hello: {}, getInfo: { version: WANTED, code: WANTED } };
const relay = net.createServer(client => client.on('data', reader(({ id, method }) => client.write(pack({ id, result: answers[method] || { method } })))));
const extension = setInterval(() => {
  if (!fs.existsSync(manifest(chrome))) return;
  clearInterval(extension);
  setTimeout(() => relay.listen(process.env.CBB_SOCK), 7000);
}, 50);
const link = connect();
const answer = await link.call('ping').catch(error => error);
holds('connects by itself after the file was deleted', answer?.method === 'ping');
if (answer?.method !== 'ping') console.log(answer);
holds('writes the same file again', fs.existsSync(manifest(chrome)) && fs.readFileSync(manifest(chrome), 'utf8') === registered);
holds('does not bring back a browser that was removed', !fs.existsSync(at('Vivaldi')));
holds('registers a browser installed since', fs.existsSync(manifest('Newer Browser')));

setup('uninstall');
holds('uninstall removes every file', ![chrome, ...own, shared[0], 'Newer Browser'].some(dir => fs.existsSync(manifest(dir))));
fs.rmSync(home, { recursive: true, force: true });
console.log(failed.length ? `\n${failed.length} failed` : '\nall passed');
process.exit(failed.length ? 1 : 0);
