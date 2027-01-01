import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const HOME = os.homedir();
const mac = process.platform === 'darwin';
const CONFIG_ROOT = mac ? path.join(HOME, 'Library', 'Application Support') : path.join(HOME, '.config');
const CHROME = path.relative(HOME, path.join(CONFIG_ROOT, mac ? 'Google/Chrome' : 'google-chrome'));
export const NH_NAME = 'com.claude.browserbridge';
export const STATE = path.join(HOME, '.claude-browser-bridge', 'install-state.json');

const isFile = file => fs.statSync(file, { throwIfNoEntry: false })?.isFile() || false;
const isFolder = file => fs.statSync(file, { throwIfNoEntry: false })?.isDirectory() || false;
const foldersIn = dir => {
  try {
    return fs.readdirSync(dir, { withFileTypes: true }).filter(entry => entry.isDirectory() && !entry.name.startsWith('.')).map(entry => path.join(dir, entry.name));
  } catch {
    return [];
  }
};
const foldersUnder = (dir, depth) => depth ? foldersIn(dir).flatMap(folder => [folder, ...foldersUnder(folder, depth - 1)]) : [];

function isUserDataDir(dir) {
  if (!isFile(path.join(dir, 'Local State'))) return false;
  const profiles = foldersIn(dir).filter(folder => /^(Default|Profile \d+)$/.test(path.basename(folder)));
  if (isFolder(path.join(dir, 'NativeMessagingHosts'))) return profiles.length > 0;
  const electron = isFile(path.join(dir, 'Preferences'));
  return !electron && profiles.some(profile => isFile(path.join(profile, 'Secure Preferences')));
}
export const detectedBrowsers = () => foldersUnder(CONFIG_ROOT, 3).filter(isUserDataDir).map(dir => path.relative(HOME, dir)).sort();
export const manifestDirs = browsers => [...new Set([...browsers, CHROME])];
export const manifestFile = dir => path.join(HOME, dir, 'NativeMessagingHosts', NH_NAME + '.json');
export function writeManifest(dir, { extId, root }) {
  const file = manifestFile(dir);
  const manifest = { name: NH_NAME, description: 'Claude Browser Bridge native host', path: path.join(root, 'host', 'native-host'), type: 'stdio', allowed_origins: [`chrome-extension://${extId}/`] };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(manifest, null, 2) + '\n');
}

export function restoreManifests() {
  try {
    const { extId, bridgePath: root } = JSON.parse(fs.readFileSync(STATE, 'utf8'));
    if (!extId || !isFile(path.join(root, 'host', 'native-host'))) return false;
    const missing = manifestDirs(detectedBrowsers()).filter(dir => !fs.existsSync(manifestFile(dir)));
    for (const dir of missing) writeManifest(dir, { extId, root });
    return missing.length > 0;
  } catch {
    return false;
  }
}
