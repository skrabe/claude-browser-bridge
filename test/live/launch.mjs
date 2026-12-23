import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chrome } from './chrome.mjs';
import { EXTENSION, HOST } from './where.mjs';

export const newProfile = name => {
  const home = os.homedir() + '/.cache/cbb-bench';
  fs.mkdirSync(home, { recursive: true });
  return fs.mkdtempSync(`${home}/${name}`);
};
export const prepare = (profile, sock, downloads = profile + '/downloads') => {
  fs.mkdirSync(profile + '/NativeMessagingHosts', { recursive: true });
  fs.writeFileSync(profile + '/host.sh', `#!/bin/sh\nexport CBB_SOCK="${sock}"\nexec "${process.execPath}" "${HOST}" --native-host\n`, { mode: 0o755 });
  fs.writeFileSync(profile + '/NativeMessagingHosts/com.claude.browserbridge.json', JSON.stringify({ name: 'com.claude.browserbridge', description: 'test', path: profile + '/host.sh', type: 'stdio', allowed_origins: ['chrome-extension://fejdlcnoenbffnjelifjljifbdnbnbjc/'] }));
  fs.mkdirSync(profile + '/Default', { recursive: true });
  if (!fs.existsSync(profile + '/Default/Preferences')) fs.writeFileSync(profile + '/Default/Preferences', JSON.stringify({ extensions: { ui: { developer_mode: true } }, download: { default_directory: downloads }, savefile: { default_directory: downloads } }));
};
export const openChrome = ({ profile, sock, port, extensions, flags = [] }) => spawn(chrome(), ['--headless=new', '--user-data-dir=' + profile, '--load-extension=' + extensions.join(), '--disable-features=DisableLoadExtensionCommandLineSwitch', '--no-first-run', '--disk-cache-size=1000000', '--remote-debugging-port=' + port, '--window-size=1440,900', ...flags, 'about:blank'], { env: { ...process.env, CBB_SOCK: sock }, stdio: 'ignore' });

export const launch = async (index, { extension = EXTENSION, downloads } = {}) => {
  const port = 9600 + index;
  const profile = newProfile('cbb-bench-');
  const sock = `/tmp/${path.basename(profile)}.sock`;
  prepare(profile, sock, downloads);
  const child = openChrome({ profile, sock, port, extensions: [extension] });
  const cdp = 'http://127.0.0.1:' + port;
  const close = () => new Promise(done => {
    child.once('exit', () => setTimeout(() => {
      try {
        fs.rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
        fs.rmSync(sock, { force: true });
      } catch {}
      done();
    }, 300));
    child.kill();
  });
  for (let round = 0; round < 200; round++) {
    if (fs.existsSync(sock) && (await fetch(cdp + '/json/version').then(reply => reply.ok, () => false))) return { port, sock, cdp, profile, close };
    await new Promise(done => setTimeout(done, 100));
  }
  child.kill();
  throw new Error('browser did not start');
};
