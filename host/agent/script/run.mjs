import dgram from 'node:dgram';
import dns from 'node:dns';
import { syncBuiltinESMExports } from 'node:module';
import net from 'node:net';
import { runScript } from './browserapi.mjs';

const refuse = () => {
  throw new Error('a script has no network of its own; use page.evaluate(() => fetch(…)) to ask as the page');
};
net.Socket.prototype.connect = refuse;
net.Server.prototype.listen = refuse;
dgram.Socket.prototype.send = refuse;
for (const holder of [dns, dns.promises, dns.Resolver.prototype, dns.promises.Resolver.prototype]) for (const name of Object.getOwnPropertyNames(holder)) if (/^(lookup|resolve|reverse)/.test(name)) holder[name] = refuse;
syncBuiltinESMExports();

const waiting = new Map();
let next = 0;
const callHost = (method, params) => new Promise((done, fail) => {
  const id = ++next;
  waiting.set(id, { done, fail });
  process.send({ id, method, params });
});
process.on('message', async message => {
  if (message.id) {
    const entry = waiting.get(message.id);
    waiting.delete(message.id);
    if (message.error) entry.fail(new Error(message.error));
    else entry.done(message.result);
    return;
  }
  const { tabId, script, timeoutMs, secrets } = message;
  const out = await runScript({ callHost, tabId, script, timeoutMs, secrets: new Map(secrets) });
  process.send({ over: out }, () => process.exit());
});
