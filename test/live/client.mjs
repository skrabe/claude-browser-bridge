import { spawn } from 'node:child_process';

export const client = (server, env = {}) => {
  const child = spawn(process.execPath, [server], { stdio: ['pipe', 'pipe', 'inherit'], env: { ...process.env, ...env } });
  const waiting = new Map();
  let text = '';
  let last = 0;
  child.stdout.on('data', data => {
    text += data;
    for (let end = text.indexOf('\n'); end >= 0; end = text.indexOf('\n')) {
      const message = JSON.parse(text.slice(0, end));
      text = text.slice(end + 1);
      waiting.get(message.id)?.(message);
      waiting.delete(message.id);
    }
  });
  const ask = (method, params) => new Promise(done => {
    const id = ++last;
    waiting.set(id, done);
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
  const call = async (name, given) => {
    const started = performance.now();
    const answer = await ask('tools/call', { name, arguments: given });
    const parts = answer.result?.content || [{ text: JSON.stringify(answer) }];
    return { ms: Math.round(performance.now() - started), s: parts.map(part => part.text || '<image>').join('\n'), images: parts.filter(part => part.data).map(part => part.data), err: answer.result?.isError };
  };
  return { ask, call, end: () => child.stdin.end() };
};
