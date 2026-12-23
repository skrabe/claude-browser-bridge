import fs from 'node:fs';
import os from 'node:os';

const LINUX = process.platform === 'linux';
const CACHE = os.homedir() + (LINUX ? '/.cache/ms-playwright' : '/Library/Caches/ms-playwright');
export const chrome = () => {
  if (process.env.LAB_CHROME) return process.env.LAB_CHROME;
  const build = fs.existsSync(CACHE) && fs.readdirSync(CACHE).filter(name => /^chromium-\d+$/.test(name)).sort().at(-1);
  if (!build) throw new Error('no test browser: run "npx playwright install chromium", or set LAB_CHROME to a Chromium that accepts --load-extension');
  if (LINUX) return `${CACHE}/${build}/chrome-linux64/chrome`;
  const app = fs.readdirSync(`${CACHE}/${build}/chrome-mac-arm64`).find(name => name.endsWith('.app'));
  return `${CACHE}/${build}/chrome-mac-arm64/${app}/Contents/MacOS/${app.replace('.app', '')}`;
};
