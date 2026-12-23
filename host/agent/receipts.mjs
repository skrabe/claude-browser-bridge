import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scrub, store } from './vault.mjs';

const DIR = process.env.CBB_RECEIPTS || path.join(os.homedir(), '.claude-browser-bridge/receipts');
const HOUR = 3_600_000;
const running = pid => {
  try {
    return process.kill(pid, 0);
  } catch (error) {
    return error.code === 'EPERM';
  }
};
const place = address => {
  try {
    const url = new URL(address);
    return url.origin + url.pathname;
  } catch {
    return '';
  }
};
const keyOf = ({ url, label }) => {
  try {
    return new URL(url).host + '|' + String(label).toLowerCase().trim();
  } catch {
    return '';
  }
};

export function createReceipts(owner = String(process.ppid)) {
  const file = path.join(DIR, `${owner}-${process.pid}.json`);
  const open = new Map();
  let last = 0;
  const write = () => {
    if (open.size) store(file, JSON.stringify([...open.values()].map(({ id, label, how, url, at, state, tabId, sending }) => ({ id, label: scrub(label), how, url: scrub(place(url)), at, state, tabId, sending }))));
    else try {
      fs.rmSync(file, { force: true });
    } catch {}
  };
  const start = entry => {
    const receipt = { id: ++last, at: Date.now(), state: 'going', ...entry };
    open.set(receipt.id, receipt);
    write();
    return receipt;
  };
  const end = receipt => receipt && open.delete(receipt.id) && write();
  const doubt = receipt => {
    receipt.state = 'unknown';
    open.set(receipt.id, receipt);
    write();
  };
  const doubted = wanted => [...open.values()].find(each => each.state === 'unknown' && Date.now() - each.at < HOUR && keyOf(each) === keyOf(wanted));
  const inherit = () => {
    const found = [];
    let names = [];
    try {
      names = fs.readdirSync(DIR);
    } catch {}
    for (const name of names) {
      const [, from, pid] = /^(\d+)-(\d+)\.json$/.exec(name) || [];
      if (!pid || running(+pid)) continue;
      const full = path.join(DIR, name);
      try {
        const old = Date.now() - fs.statSync(full).mtimeMs > HOUR;
        if (from !== owner && !old) continue;
        if (!old) for (const each of JSON.parse(fs.readFileSync(full, 'utf8'))) {
          const kept = { ...each, id: ++last, state: 'unknown' };
          open.set(kept.id, kept);
          found.push(kept);
        }
        fs.rmSync(full, { force: true });
      } catch {}
    }
    if (found.length) write();
    return found;
  };
  return { start, end, doubt, doubted, inherit, open: receipt => open.has(receipt.id) };
}
