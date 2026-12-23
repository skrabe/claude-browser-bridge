import fs from 'node:fs';
import net from 'node:net';
import { pack, reader, SOCKET } from './agent/wire.mjs';

const PIECE = 250_000;
const run = process.pid.toString(36) + Date.now().toString(36);

const waiting = new Map();
let count = 0;
const toBrowser = message => {
  const text = JSON.stringify(message);
  if (text.length < PIECE) return process.stdout.write(pack(message));
  const pieces = Math.ceil(text.length / PIECE);
  for (let index = 0; index < pieces; index++) process.stdout.write(pack({ piece: index, of: pieces, key: message.id, text: text.slice(index * PIECE, (index + 1) * PIECE) }));
};

process.stdin.on('data', reader(message => {
  const entry = waiting.get(message.id);
  if (!entry) return;
  waiting.delete(message.id);
  if (!entry.client.destroyed) entry.client.write(pack({ id: entry.id, result: message.result, error: message.error }));
}, () => process.exit(1)));
process.stdin.on('end', () => process.exit(0));
process.stdout.on('error', () => process.exit(0));
setInterval(() => toBrowser({ keepalive: Date.now() }), 15_000);

const clients = new Set();
const server = net.createServer(client => {
  clients.add(client);
  const agents = new Set();
  client.on('error', () => {});
  client.on('data', reader(({ id, method, params = {} }) => {
    if (typeof params?.agent === 'string') agents.add(params.agent);
    if (method === 'hostInfo') return client.write(pack({ id, result: { browser: process.ppid, host: process.pid, clients: clients.size } }));
    const own = `${run}-${++count}`;
    waiting.set(own, { client, id });
    toBrowser({ id: own, method, params });
  }, () => client.destroy()));
  client.on('close', () => {
    clients.delete(client);
    for (const [own, entry] of waiting) if (entry.client === client) waiting.delete(own);
    for (const agent of agents) toBrowser({ id: `${run}-${++count}`, method: 'agentGone', params: { agent } });
  });
});

const occupant = () => new Promise(done => {
  const probe = net.createConnection(SOCKET);
  const end = answer => {
    probe.destroy();
    done(answer);
  };
  probe.on('error', () => end(null));
  probe.on('connect', () => probe.write(pack({ id: 'who', method: 'hostInfo' })));
  probe.on('data', reader(({ result }) => end(result?.browser || 'other'), () => end('other')));
  setTimeout(() => end(null), 1500);
});
let mine = null;
const holds = () => {
  try {
    return mine !== null && fs.statSync(SOCKET).ino === mine;
  } catch {
    return false;
  }
};
const listen = () => new Promise(done => {
  const mask = process.umask(0o177);
  const over = () => {
    process.umask(mask);
    server.off('error', over);
    server.off('listening', over);
    done();
  };
  server.once('error', over);
  server.once('listening', over);
  server.listen(SOCKET);
});
const keep = async () => {
  if (!holds()) {
    const other = await occupant();
    if (!other || other === process.ppid) {
      if (server.listening) await new Promise(done => {
        server.close(done);
        server.closeIdleConnections?.();
        setTimeout(done, 200);
      });
      try {
        fs.unlinkSync(SOCKET);
      } catch {}
      if (!server.listening) await listen();
      try {
        if (server.listening) mine = fs.statSync(SOCKET).ino;
      } catch {}
    }
  }
  setTimeout(keep, holds() ? 5000 : 1000);
};
keep();
