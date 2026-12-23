import os from 'node:os';

export const SOCKET = process.env.CBB_SOCK || `/tmp/claude-browser-bridge-${os.userInfo().username}.sock`;
const LARGEST = 256 * 1024 * 1024;

export const running = pid => {
  try {
    return process.kill(pid, 0);
  } catch (error) {
    return error.code === 'EPERM';
  }
};
export const pack = value => {
  const body = Buffer.from(JSON.stringify(value));
  const head = Buffer.alloc(4);
  head.writeUInt32LE(body.length, 0);
  return Buffer.concat([head, body]);
};
export const reader = (take, broken) => {
  let chunks = [];
  let held = 0;
  return chunk => {
    chunks.push(chunk);
    held += chunk.length;
    while (held >= 4) {
      if (chunks[0].length < 4) chunks = [Buffer.concat(chunks)];
      const size = chunks[0].readUInt32LE(0);
      if (size > LARGEST) return broken();
      if (held < size + 4) return;
      const all = chunks.length > 1 ? Buffer.concat(chunks) : chunks[0];
      const rest = all.subarray(size + 4);
      chunks = rest.length ? [rest] : [];
      held = rest.length;
      let message;
      try {
        message = JSON.parse(all.subarray(4, size + 4).toString('utf8'));
      } catch {
        return broken();
      }
      take(message);
    }
  };
};
