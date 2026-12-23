import { awake } from './link.mjs';
import { wait } from './page.mjs';
import { sentOf } from './traffic.mjs';

const J = JSON.stringify;

export const createForm = ({ page, task, Surprise, receipts, selectFrom, setInto, typeInto, resolve, sees, interrupts, pressSafely, watchTraffic, aftermath, counted, stake, gone, answered, closeReceipt, recordSent, unknown, nameOf, meet, keep, keptText }) => {
  const asDate = (value, hint) => {
    const date = /^(\d{4})-(\d\d)(?:-(\d\d))?$/.exec(value);
    if (!date) return value;
    const format = /(DD|MM|YYYY)([/.\- ])(DD|MM|YYYY)(?:\2(DD|MM|YYYY))?/i.exec(hint);
    if (!format) return value;
    const part = { DD: date[3] || '01', MM: date[2], YYYY: date[1] };
    return [format[1], format[3], format[4]].filter(Boolean).map(each => part[each.toUpperCase()]).join(format[2]);
  };
  const choose = (options, wanted) => {
    const plain = text => String(text).toLowerCase().trim();
    const exact = options.filter(option => plain(option.n) === plain(wanted));
    if (exact.length === 1) return exact[0];
    const near = options.filter(option => plain(option.n).includes(plain(wanted)) || (plain(option.n).length > 2 && plain(wanted).includes(plain(option.n))));
    return near.length === 1 ? near[0] : null;
  };
  const holdsWords = (text, words) => new RegExp(`(?<![\\p{L}\\p{N}])${words.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'iu').test(text);
  const tickOn = async (id, on, context, what) => {
    for (let attempt = 0; ; attempt++) {
      await pressSafely(id, context);
      const patience = Date.now() + 800;
      let now;
      do {
        now = await page().handsOn(id, 'tick', id).catch(() => null);
        if (!now || now.on === on) return;
        await wait(60);
      } while (Date.now() < patience);
      if (!now.once || attempt) throw new Surprise(`${what}: the click arrived but ${(await page().handsOn(id, 'wasCancelled').catch(() => false)) ? 'the page itself cancelled it' : 'the page did not take the choice'}`);
    }
  };
  const fillField = async (field, wanted, context) => {
    const value = String(wanted);
    const noted = async (id, kind, more) => {
      const met = await meet(id, context, kind);
      return () => keep(context, met && { ...met, label: field.q || met.label, kind, ...more, ...(more.text != null ? { text: keptText(met, more.text) } : {}) });
    };
    if (field.t === 'choice') {
      const option = choose(field.o, value);
      if (!option) return 'open';
      if (field.done && choose(field.o, field.v)?.id === option.id) return 'same';
      const done = await noted(option.id, 'check', { to: true });
      await tickOn(option.id, true, context, `${field.q} = ${option.n}`);
      done();
      return option.n;
    }
    if (field.t === 'select') {
      const option = choose(field.o, value);
      if (!option) return 'open';
      if (field.v === option.n) return 'same';
      const done = await noted(field.id, 'select', { text: option.n });
      await page().choose(field.id, option.n);
      done();
      return option.n;
    }
    if (field.t === 'tick') {
      const on = /^(yes|true|on)$/i.test(value);
      if (field.done === on) return 'same';
      const done = await noted(field.id, 'check', { to: on });
      await tickOn(field.id, on, context, `${field.q} = ${on ? 'on' : 'off'}`);
      done();
      return on ? 'on' : 'off';
    }
    if (field.t === 'pick') {
      if (field.v && holdsWords(field.v, value)) return 'same';
      const done = await noted(field.id, 'select', { text: value });
      await selectFrom(field.id, value, context);
      done();
      return value;
    }
    if (field.t === 'set') {
      if (field.v === value) return 'same';
      const done = await noted(field.id, 'type', { text: value });
      const entered = await setInto(field.id, value, context);
      done();
      return entered;
    }
    if (field.t === 'slide') {
      if (parseFloat(field.v) === parseFloat(value)) return 'same';
      const done = await noted(field.id, 'type', { text: value });
      await typeInto(field.id, { text: value }, context);
      done();
      return value;
    }
    const text = asDate(value, field.q + ' ' + (field.hint || ''));
    if (field.v === text) return 'same';
    const done = await noted(field.id, 'type', { text });
    await typeInto(field.id, { text }, context);
    done();
    return text;
  };
  const formScreen = async scope => {
    const list = await page().hands('fields', scope ?? null).catch(() => []);
    if (!scope) for (const inner of await page().eachFrame('fields', null).catch(() => [])) list.push(...(inner || []));
    return { asks: [...new Set(list.map(field => field.q))], ...(await page().run('({ path: location.origin + location.pathname, heads: [...document.querySelectorAll("h1,h2,h3,[role=heading]")].map(each => each.innerText).join("|") })')) };
  };
  const sameForm = (old, now) => old.path === now.path && now.asks.every(ask => old.asks.includes(ask)) && (now.heads === old.heads || (now.asks.length > 0 && now.asks.length === old.asks.length));
  const timesSeen = async condition => {
    const words = typeof condition === 'string' ? condition : Object.keys(condition).length === 1 && condition.text;
    return words ? page().hands('timesShown', words).catch(() => 0) : 0;
  };
  const reached = async (step, from) => (await sees(step.until)) && (!from || (await timesSeen(step.until)) > from);
  const movedOn = async (step, before, bad, start, first, from) => {
    const began = awake();
    let quiet = null;
    for (;;) {
      const { seen } = await page().pending(start.cursor, counted);
      const found = sentOf(seen, start.url);
      const sent = found.length ? found : first;
      if (sent.some(each => !each.status && each.failed)) return { sent };
      const lost = (await page().cursor()).boot !== start.cursor.boot;
      const open = lost || sent.some(each => !each.status);
      if (step.until ? await reached(step, from) : false) return { sent };
      if (!sameForm(before, await formScreen(step.in)) || (await page().hands('problems')).some(problem => !bad.has(problem))) return { sent };
      if (!open) quiet ??= awake();
      if (open ? awake() - began > 15_000 : awake() - quiet > (step.until ? 4000 : 800)) return { sent, stays: true, open };
      await wait(100);
    }
  };
  const interview = async (step, context) => {
    const { spent, asked } = task();
    const filled = [];
    const skipped = new Set();
    const used = new Set();
    const report = () => {
      if (filled.length) context.log.push('answered: ' + filled.map(([question, value]) => `${question} = ${value}`).join(' · '));
      if (skipped.size && step.next) context.log.push('left empty: ' + [...skipped].slice(0, 12).join(', '));
      const unused = (step.answers || []).filter(answer => !used.has(answer.q) && !step.next);
      return unused.length ? 'no field matched: ' + unused.map(answer => `"${answer.q}"`).join(', ') : '';
    };
    const tell = () => {
      const missed = report();
      if (missed) context.log.push(missed);
    };
    let pressed = '';
    let stuck = 0;
    let last = '';
    let from = 0;
    if (step.until && step.next && (await sees(step.until))) {
      await page().ready();
      const waiting = await page().hands('match', step.in ?? null, step.answers).catch(() => []);
      if (waiting.some(field => field.answer && !field.done)) from = await timesSeen(step.until);
      if (from) context.log.push(`${J(step.until)} was on the page from the start, so only another one counts as the end`);
    }
    for (let screen = 0; screen < (step.max || 15); screen++) {
      const earlier = filled.length;
      if (step.until && (await reached(step, from))) {
        tell();
        context.log.push('reached ' + J(step.until));
        return;
      }
      const open = new Map();
      const settled = new Set();
      let left = false;
      const where = await page().url();
      await page().ready();
      await page().discover(true).catch(() => {});
      const collect = async () => {
        const found = await page().hands('match', step.in ?? null, step.answers);
        if (!step.in) for (const inner of await page().eachFrame('match', null, step.answers || [])) found.push(...inner.filter(field => field.answer));
        return found;
      };
      for (let round = 0; round < 40; round++) {
        await interrupts(context);
        let fields = await collect();
        const began = awake();
        while (!screen && !round && step.answers?.length && !fields.some(field => field.answer) && awake() - began < (fields.length ? 1500 : 5000)) {
          await wait(150);
          await interrupts(context);
          await page().discover(true).catch(() => {});
          fields = await collect();
        }
        const strict = fields.some(field => field.opt === false);
        let acted = false;
        open.clear();
        for (const field of fields) {
          const before = field.answer && spent.get(field.answer.q);
          const recycled = before && before.a === field.answer.a && before.on !== field.q && before.where !== where && field.answer.cover < 0.75;
          const answer = recycled ? null : field.answer;
          if (!answer) {
            if (!field.done && !(field.t === 'tick' && field.opt)) {
              if (strict && field.opt) skipped.add(field.q);
              else open.set(field.q, field);
            }
            continue;
          }
          used.add(answer.q);
          if (!spent.has(answer.q) || spent.get(answer.q).a !== answer.a) spent.set(answer.q, { a: answer.a, on: field.q, where });
          const key = field.q + '\u0001' + field.t + '\u0001' + (field.id || '');
          if (settled.has(key)) continue;
          let outcome;
          try {
            outcome = await fillField(field, answer.a, context);
          } catch (error) {
            if (!/is gone/.test(error.message) || round > 30) {
              tell();
              throw error;
            }
            await wait(120);
            acted = true;
            break;
          }
          settled.add(key);
          if (outcome === 'open') {
            open.set(field.q, field);
            continue;
          }
          if (outcome === 'same') continue;
          const hidden = field.kind === 'password' || (await page().handsOn(field.id, 'inputKind', field.id).catch(() => ({}))).secret;
          if (hidden) context.masked.add(answer.a);
          filled.push([field.q, (hidden ? '(hidden)' : outcome) + (step.answers.some(each => each.done && each.q === answer.q && each.a === answer.a) ? ' (from an earlier form)' : '')]);
          acted = true;
          await page().settle(30, 300);
          if (field.t !== 'text' && field.t !== 'set') break;
        }
        if (acted) {
          left = false;
          continue;
        }
        if (left || filled.length === earlier || !(step.answers || []).some(answer => !used.has(answer.q))) break;
        left = true;
        const leaving = await watchTraffic();
        await page().chord('Tab');
        if (!(await aftermath(leaving)).changed) break;
        await page().discover(true).catch(() => {});
      }
      const unasked = [...open.values()].filter(field => !asked.has(field.q));
      if (unasked.length && step.next) {
        report();
        for (const field of unasked) asked.add(field.q);
        throw new Surprise('these questions have no answer yet: ' + unasked.map(field => `"${field.q}"${field.o ? ' (' + field.o.slice(0, 14).map(option => option.n).join(' | ') + ')' : ''} ${field.id ? `[${field.id}]` : (field.o || []).map(option => option.id).filter(Boolean).join('/')}`).join('; ') + '. Answer them with the form step again (earlier answers are remembered); a question you leave out a second time stays empty');
      }
      for (const field of open.values()) skipped.add(field.q);
      if (!step.next) {
        const missed = report();
        if (step.answers?.length && !used.size) throw new Surprise('none of the answers matches a field on this page' + (open.size ? '; it asks: ' + [...open.values()].slice(0, 12).map(field => `"${field.q}"`).join(', ') : ', which shows no fields'));
        if (missed && context.left && !context.onlyReads && !step.maybe) throw new Surprise(missed);
        if (missed) context.log.push(missed);
        return;
      }
      const mark = await page().run('location.href + document.body.innerText.length');
      if (mark === last && ++stuck > 1) {
        report();
        throw new Surprise('pressing next does not move the form on');
      }
      last = mark;
      const bad = new Set(await page().hands('problems'));
      const id = await resolve(step.next, context, screen && !step.until ? { maybe: true, secs: 1 } : {});
      if (!id) {
        report();
        context.log.push(`"${pressed}" was pressed and the form is done`);
        return;
      }
      const before = await formScreen(step.in);
      const start = await watchTraffic();
      const met = await meet(id, context);
      const label = nameOf(id, step.next);
      pressed = label;
      await stake(context, label, 'click', step.again);
      await pressSafely(id, context);
      gone(context);
      const after = await aftermath(start);
      keep(context, met && { ...met, kind: 'click', effect: 'saved' });
      const lost = (await page().cursor()).boot !== start.cursor.boot;
      const heard = after.sent.length > 0 || lost;
      const then = heard || before.asks.length ? await movedOn(step, before, bad, start, after.sent, from) : { sent: after.sent };
      recordSent(context, then.sent);
      answered(context, then.sent);
      if (then.stays) {
        report();
        const { receipt } = context.open;
        if (then.open) {
          receipts.doubt(receipt);
          context.open.receipt = null;
          throw Object.assign(new Surprise(`"${label}" was pressed once and the site has not answered yet; it was not pressed again. ${unknown(label)}`), { doubt: receipt });
        }
        closeReceipt(context);
        const refused = then.sent.find(each => each.status >= 400 && !each.own);
        if (refused) throw Object.assign(new Surprise(`the server answered ${refused.status} to ${refused.text}; "${label}" was not pressed again`), { delivered: true });
        const what = then.sent.length ? 'was sent and answered' : 'was pressed';
        if (step.until) throw Object.assign(new Surprise(`"${label}" ${what}, but ${J(step.until)} did not appear; it was not pressed again`), { delivered: true });
        context.log.push(`"${label}" ${what}; the same form is still on screen, so it was not pressed again`);
        return;
      }
      closeReceipt(context);
      const now = (await page().hands('problems')).filter(problem => !bad.has(problem));
      if (now.length) {
        report();
        throw new Surprise('the page reported a problem: ' + now.join('; '));
      }
    }
    report();
  };
  return { interview };
};
