import { awake } from './link.mjs';
import { wait } from './page.mjs';
import { hide, isCard } from './vault.mjs';

const J = JSON.stringify;

export const createTyping = ({ page, Surprise, stillness, interrupts, pressSafely }) => {
  const fixedNote = async id => ((await page().handsOn(id, 'locked', id).catch(() => false)) ? ' because it is read-only' : '');
  const markedInList = async (id, wanted, picked, context, search, found, clear) => {
    const marked = (option, fresh) => page().handsOn(id, 'choiceMarked', option, wanted, fresh).catch(() => false);
    if (await marked(picked)) return true;
    const shown = () => page().handsOn(id, 'optionsShown', id).catch(() => false);
    if (await shown()) return false;
    await page().handsOn(id, 'markOptions', false, id);
    try {
      await pressSafely(id, context);
      clear();
      await search(6);
      return !!found()?.id && (await marked(found().id, true));
    } catch {
      return false;
    } finally {
      if (await shown()) await pressSafely(id, context).catch(() => page().chord('Escape'));
      await page().settle(40, 400);
    }
  };
  const selectFrom = async (id, wanted, context) => {
    if (await page().handsOn(id, 'isNativeSelect', id)) {
      const start = await page().mutations();
      await page().choose(id, wanted);
      await page().hands('quietAfter', start, 150);
      return;
    }
    for (const each of [].concat(wanted)) {
      await stillness();
      const open = await page().handsOn(id, 'isOpen', id);
      await page().handsOn(id, 'markOptions', open, id);
      let start = await page().mutations();
      const ticked = open ? [] : await page().handsOn(id, 'tickNames', id).catch(() => []);
      if (!open) await pressSafely(id, context);
      await page().hands('quietAfter', start);
      await page().handsOn(id, 'bless', id).catch(() => {});
      const typable = await page().handsOn(id, 'typable', id);
      let option = null;
      const search = async rounds => {
        for (let round = 0; round < rounds && !option; round++) {
          option = await page().handsOn(id, 'option', each, id, round < rounds - 1);
          if (option) break;
          if (round === 2) await page().learn();
          await wait(80);
        }
      };
      await search(typable ? 4 : 14);
      if (!option && !typable) {
        await stillness();
        await search(6);
      }
      let typed = null;
      if (!option && typable) {
        typed = { held: await page().handsOn(id, 'heldByCursor', id).catch(() => ''), changes: await page().handsOn(id, 'changes') };
        if (typed.held) await page().chord('Control+a');
        await page().type(String(each));
        await search(16);
        typed.heard = (await page().handsOn(id, 'changes')) !== typed.changes;
        const words = String(each).trim().split(/\s+/);
        const shorter = typed.heard ? [words.slice(0, 2).join(' '), words[0]].filter((query, at) => query.length > 2 && words.length > 2 - at) : [];
        for (const query of shorter) {
          if (option || (await page().handsOn(id, 'optionNames', id)).length) break;
          await page().handsOn(id, 'focus', id);
          await page().chord('Control+a');
          await page().type(query);
          await search(16);
          if (option) context.log.push(`the search found nothing for "${each}" as a whole, so it was looked up with "${query}"`);
        }
      }
      const boxes = async () => (await page().handsOn(id, 'tickNames', id).catch(() => [])).filter(name => !ticked.includes(name));
      if (!option && !(await page().handsOn(id, 'optionNames', id)).length && (await boxes()).length) throw new Surprise(`${id} opened a list of boxes to tick, not of options: ${(await boxes()).map(name => `"${name}"`).join(', ')}. Use check on the ones you want`);
      if (!option && !(await page().handsOn(id, 'optionNames', id)).length) {
        await pressSafely(id, context);
        await search(12);
      }
      if (!option && typed && !(await page().handsOn(id, 'optionNames', id)).length) throw new Surprise(`"${each}" was typed into ${id}, but no list came up${typed.heard ? '' : ': the page did not react to the typing'}${typed.held ? `; it held "${typed.held}" before` : ''}`);
      if (!option) throw new Surprise(`opened ${id} but no option "${each}" showed up. Options now: ${(await page().handsOn(id, 'optionNames', id)).join(' | ') || 'none'}`);
      if (option.many) throw new Surprise(`several options match "${each}":\n${option.many.join('\n')}`);
      if (option.twins > 1) context.log.push(`${option.twins} options read alike for "${each}", so the first was taken: check that it is the right one`);
      start = await page().mutations();
      for (let attempt = 0; ; attempt++) {
        try {
          await pressSafely(option.id, context);
          break;
        } catch (error) {
          if (attempt > 2 || !/gone from the page/.test(error.message)) throw error;
          option = null;
          await page().settle(80, 900);
          await search(14);
          if (!option?.id) throw error;
        }
      }
      await page().hands('quietAfter', start);
      await page().handsOn(id, 'bless', id).catch(() => {});
      const patience = Date.now() + 2500;
      let shows = await page().handsOn(id, 'showsChoice', id, each);
      while (shows === false && Date.now() < patience) {
        await wait(100);
        shows = await page().handsOn(id, 'showsChoice', id, each).catch(() => null);
      }
      if (shows === false && (await markedInList(id, each, option.id, context, search, () => option, () => (option = null)))) context.log.push(`"${each}" is marked in the list, though ${id} does not show it`);
      else if (shows === false) throw new Surprise(`picked "${each}" but ${id} does not show it`);
    }
  };
  const turnDial = async (id, text, context) => {
    const wanted = Number(String(text).replace(/[^\d.+-]/g, ''));
    let dial = await page().handsOn(id, 'dialOf', id);
    if (!/\d/.test(text) || Number.isNaN(wanted) || dial.now == null) throw new Surprise(`${id} is a dial at ${dial.text || dial.now} (${dial.min} to ${dial.max}); give a number, or drag it`);
    await page().handsOn(id, 'focus', id, true);
    const tap = async (key, times = 1) => {
      const changes = await page().handsOn(id, 'changes');
      for (let count = 0; count < times; count++) await page().chord(key);
      await page().handsOn(id, 'quietAfter', changes, 200);
      const before = dial.now;
      dial = await page().handsOn(id, 'dialOf', id);
      return dial.now - before;
    };
    const pull = async () => {
      const reached = await page().slide(id, wanted);
      if (reached !== wanted) context.log.push(`slider ${id} stands at ${reached}, not ${wanted}: its steps or limits allow no closer`);
    };
    if ((dial.max != null && wanted > dial.max) || (dial.min != null && wanted < dial.min)) return pull();
    const steps = {};
    for (const key of ['ArrowRight', 'ArrowUp']) {
      const up = dial.now < dial.max;
      const moved = Math.abs(await tap(up ? key : key === 'ArrowRight' ? 'ArrowLeft' : 'ArrowDown'));
      if (moved) {
        Object.assign(steps, { size: moved, up: key, down: key === 'ArrowRight' ? 'ArrowLeft' : 'ArrowDown' });
        break;
      }
    }
    if (!steps.size || Math.abs(dial.now - wanted) / steps.size > 60) return pull();
    for (let round = 0; round < 12 && Math.abs(dial.now - wanted) > steps.size / 2; round++) {
      const [low, high] = [Math.abs(wanted - dial.min), Math.abs(dial.max - wanted)];
      const far = Math.abs(dial.now - wanted);
      if (round === 0 && Math.min(low, high) + steps.size * 5 < far && dial.min != null && dial.max != null) await tap(low < high ? 'Home' : 'End');
      const left = Math.round((wanted - dial.now) / steps.size);
      if (left) await tap(left > 0 ? steps.up : steps.down, Math.min(Math.abs(left), 300));
    }
    if (Math.abs(dial.now - wanted) > steps.size / 2) throw new Surprise(`${id} stopped at ${dial.text || dial.now}, not ${wanted} (${dial.min} to ${dial.max})`);
  };
  const setValue = async (id, text, context) => {
    const { problem, note: told, value } = await page().handsOn(id, 'setField', id, text);
    if (problem) throw new Surprise(problem);
    if (told) context.log.push(told);
    return value;
  };
  const enterCode = async id => {
    for (let attempt = 0; ; attempt++) {
      try {
        await page().press(id, { at: 'code' });
        break;
      } catch (error) {
        if (!/is covered by/.test(error.message)) throw error;
        if (attempt > 3) throw new Surprise(error.message);
        await page().stepOff(attempt);
        await wait(150);
      }
    }
    await wait(60);
  };
  const pasteOnce = async (id, text, sheet) => {
    const hand = (name, ...args) => (id ? page().handsOn(id, name, ...args) : page().hands(name, ...args));
    const value = async () => (id ? (await hand('typedOk', id, '').catch(() => ({}))).value : '');
    const [changes, before] = [await hand('changes'), await value()];
    for (const keyed of sheet ? [false, true] : [false]) {
      if (!(await hand('handOver', 'paste', text, keyed)).taken) return { taken: false };
      for (const end = awake() + 2000; awake() < end; ) if ((await hand('quietAfter', changes)) || (await value()) !== before) return { taken: true, changed: true };
    }
    return { taken: true, changed: false };
  };
  const UNSEEN = 'the page took the text but has shown no change for seconds. Look before you type it again: it may still come';
  const readCode = async id => {
    await enterCode(id);
    await page().chord('Control+a');
    await wait(60);
    const { text } = await page().handsOn(id, 'handOver', 'copy');
    return text || (await page().handsOn(id, 'editorText', id));
  };
  const markCode = async (id, spotIn) => {
    const whole = (await readCode(id)).replace(/\r/g, '');
    const [from, to] = await spotIn(whole);
    const lines = whole.slice(0, from).split('\n');
    const tap = async (key, times) => {
      for (let count = 0; count < times; count++) await page().chord(key);
    };
    const copied = async () => (await page().handsOn(id, 'handOver', 'copy')).text?.replace(/\r/g, '') ?? '';
    await page().chord('Control+Home');
    await tap('ArrowDown', lines.length - 1);
    await tap('ArrowRight', lines.at(-1).length);
    let settled = !from;
    for (let round = 0; round < 4 && !settled; round++) {
      await page().chord('Control+Shift+Home');
      await wait(40);
      const off = from - (await copied()).length;
      await page().chord('ArrowRight');
      settled = !off;
      if (settled) break;
      await tap(off > 0 ? 'ArrowRight' : 'ArrowLeft', Math.min(Math.abs(off), 400));
    }
    if (to === from && !settled) throw new Surprise('the cursor could not be placed in the editor. Nothing was typed');
    if (to === from) return;
    await tap('Shift+ArrowRight', to - from);
    await wait(60);
    const text = await copied();
    if (text !== whole.slice(from, to)) throw new Surprise(`the editor selected ${J(text.slice(0, 80))} instead of ${J(whole.slice(from, to).slice(0, 80))}. Nothing was typed; type the whole text into ${id} instead`);
  };
  const bare = text => String(text ?? '').replace(/[^\p{L}\p{N}]+/gu, '');
  const typeInEditor = async (id, kind, step, text, context) => {
    const squash = value => String(value ?? '').replace(/\s+/g, '');
    if (!step.here) {
      if (kind === 'code') await enterCode(id);
      else await page().handsOn(id, 'focus', id, !!step.append);
      if (kind === 'code') await page().chord(step.append ? 'Control+End' : 'Control+a');
      else if (step.append) await page().handsOn(id, 'caretToEnd', id);
    }
    await wait(80);
    if (text === '') return page().chord('Delete');
    const changes = await page().handsOn(id, 'changes');
    const shown = kind === 'code' ? await page().handsOn(id, 'editorText', id) : '';
    const stays = kind === 'code' && !step.here && !step.append ? shown.split('\n').map(bare).filter(line => line.length > 3 && !bare(text).includes(line)) : [];
    const modal = 'Control+A does not select everything in this editor (Vim keys?)';
    if (stays.length > 1) {
      const chosen = bare((await page().handsOn(id, 'handOver', 'copy')).text);
      if (chosen && !stays.some((line, index) => index && chosen.includes(line))) throw new Surprise(`${modal}, so typing would leave the old text in place. Nothing was typed. Empty it with the editor's own keys first, then type with append:true`);
    }
    const { taken, changed } = kind === 'rich' ? await pasteOnce(id, text, !squash(await page().handsOn(id, 'editorText', id))) : await page().handsOn(id, 'handOver', 'paste', text);
    if (!taken) await page().paste(text);
    await page().handsOn(id, 'quietAfter', changes);
    if (taken && changed === false && !squash(await page().handsOn(id, 'editorText', id))) throw Object.assign(new Surprise(UNSEEN), { delivered: true });
    if (taken && kind === 'code') {
      const patience = Date.now() + 2000;
      let seen = 0;
      while (Date.now() < patience && (seen || squash(await page().handsOn(id, 'editorText', id)) === squash(shown))) {
        const stuck = await page().handsOn(id, 'pasteStuck', id, seen > 5);
        if (seen > 5 || (seen && !stuck)) break;
        if (stuck) seen++;
        await wait(100);
      }
      if (seen) await wait(300);
    }
    await page().handsOn(id, 'bless', id).catch(() => {});
    if (kind === 'code' && step.here) return;
    if (stays.length > 1) {
      const left = bare(await page().handsOn(id, 'editorText', id));
      if (stays.filter(line => left.includes(line)).length > stays.length / 2) throw Object.assign(new Surprise(`${modal}: the text went in, but the old text is still there beside it. Empty it with the editor's own keys, then type with append:true`), { delivered: true });
    }
    const now = kind === 'code' ? await readCode(id) : await page().handsOn(id, 'editorText', id);
    if (kind === 'code') await page().chord('Control+End');
    if (taken && !squash(now) && !(await fixedNote(id))) return void context.log.push(`the page took the text from ${id} and put it where its own cursor is`);
    if (!squash(now).includes(squash(text))) throw new Surprise(`${id} did not take the text${await fixedNote(id)}, it now holds: ${now.slice(0, 300)}`);
  };
  const cellByCell = async rows => {
    const spot = () => page().hands('cellSpot');
    const down = async start => {
      for (let round = 0; round < 6; round++) {
        if ((await spot()) !== start) return;
        await wait(40);
      }
      await page().chord('ArrowDown');
    };
    for (let column = 0; column < Math.max(...rows.map(row => row.length)); column++) {
      if (column) {
        for (let row = 0; row < rows.length; row++) await page().chord('ArrowUp');
        await page().chord('ArrowRight');
      }
      for (const row of rows) {
        const start = await spot();
        if (row[column]) {
          await page().type(row[column], async () => true);
          await page().chord('Enter');
          await down(start);
        } else await page().chord('ArrowDown');
      }
    }
  };
  const pasteBlock = async (held, text, context) => {
    if (!/[\t\n]/.test(text)) return false;
    const editor = await page().handsOn(held, 'editorOf', held);
    if (editor && (editor !== 'rich' || !text.includes('\t'))) return false;
    const { taken, changed } = await pasteOnce(held, text, editor === 'rich');
    if (!taken) return false;
    if (!changed) throw Object.assign(new Surprise(UNSEEN), { delivered: true });
    context.log.push('pasted at the cursor');
    return true;
  };
  const typeInCell = async (cell, step, context) => {
    const text = String(step.text);
    const changes = await page().hands('changes');
    if (/[\t\n]/.test(text)) {
      const { taken, changed } = await pasteOnce(null, text, true);
      if (taken && !changed) throw Object.assign(new Surprise(UNSEEN), { delivered: true });
      if (!taken) {
        await page().hands('looseCaret');
        await page().paste(text);
        const rows = text.replace(/\n+$/, '').split('\n').map(line => line.split('\t'));
        if (!(await page().hands('quietAfter', changes, 300)) && (await page().hands('cellSpot')) && rows.flat().length <= 300) {
          await cellByCell(rows);
          context.log.push('this sheet does not take a pasted block, so it was typed cell by cell');
        }
      }
    } else {
      const plainKeys = text.length <= 60 && /^[\x20-\x7e]+$/.test(text);
      const editing = async () => {
        for (const end = Date.now() + 400; Date.now() < end; await wait(20)) if ((await page().hands('holder')) || (await page().eachFrame('holder')).find(Boolean)) return true;
        return false;
      };
      if (text === '') await page().chord('Delete');
      else if (plainKeys) await page().type(text, async () => (await editing()) || true);
      else {
        await page().chord('x');
        if (!(await editing())) throw new Surprise(`the cell "${cell}" does not open for typing`);
        await page().chord('Backspace');
        await page().paste(text);
      }
      if (step.enter) await page().chord('Enter');
    }
    await page().hands('quietAfter', changes);
    const changed = (await page().hands('changes')) !== changes;
    if (!changed && context.left) throw new Surprise(`typing changed nothing; the selected cell is "${cell}"`);
    context.log.push(changed ? `typed into the selected cell, which held "${cell}"` : `typing changed nothing; the selected cell is "${cell}"`);
  };
  const pickDates = async (id, days, context, moment) => {
    const field = () => page().handsOn(id, 'dateField', id).catch(() => ({ value: '' }));
    if (!(await page().handsOn(id, 'calendarOpen', id))) await pressSafely(id, context);
    for (const day of days) {
      let last = '';
      for (let round = 0, idle = 0; ; round++) {
        const next = await page().handsOn(id, 'calendarStep', id, day, idle > 6);
        if (!next) {
          if (idle++ < 12) {
            await wait(60);
            continue;
          }
          return false;
        }
        if (next.closed) throw new Surprise(`${day} cannot be chosen in the calendar of ${id}`);
        if (next.day) {
          await page().press(next.day);
          await page().settle(60, 600);
          break;
        }
        if (round > 80 || (last === next.shown && idle++ > 8)) throw new Surprise(`the calendar of ${id} stays at ${next.shown}, so ${day} could not be reached`);
        if (last !== next.shown) {
          idle = 0;
          last = next.shown;
          await page().press(next.turn);
        }
        await wait(50);
      }
    }
    let left = '';
    if (moment?.hour && days.length === 1) {
      const parts = await page().handsOn(id, 'timeParts', id).catch(() => []);
      const half = parts.find(each => each.part === 'half');
      const wanted = { hour: half ? String(+moment.hour % 12 || 12) : moment.hour, minute: moment.minute };
      for (const { part, id: box } of parts) if (wanted[part]) await typeInto(box, { text: wanted[part] }, context);
      if (half && /p/i.test(half.shows) !== +moment.hour > 11) await page().press(half.id);
      if (parts.length) await page().chord(parts.some(each => each.sends) ? 'Tab' : 'Enter');
      else left = `. The time ${moment.hour}:${moment.minute} was not set: its calendar shows no field for it`;
    }
    const after = await field();
    context.log.push(`${id} takes no typing, so ${days.join(' and ')} was chosen in its calendar${after.value ? `; it now shows "${after.value}"` : ', and the field is still empty: it may want a confirmation'}${left}`);
    return true;
  };
  const typeParts = async (id, parts, moment, text, context) => {
    const half = parts.find(each => each.part === 'half');
    const values = { ...moment };
    if (half && moment.hour) {
      values.half = +moment.hour < 12 ? 'AM' : 'PM';
      values.hour = String(+moment.hour % 12 || 12).padStart(2, '0');
    }
    const lost = parts.filter(each => !values[each.part] && !/second/.test(each.part)).map(each => each.part);
    const given = parts.filter(each => values[each.part]);
    if (!given.length) throw new Surprise(`"${text}" has no ${lost.join(', ')} for ${id}`);
    for (const each of given) {
      await page().press(each.id);
      await page().handsOn(each.id, 'focus', each.id, true);
      await page().type(each.part === 'half' ? values.half[0] : values[each.part]);
      await wait(40);
    }
    await page().settle(60, 500);
    const shown = [];
    for (const each of given) {
      const now = await page().handsOn(each.id, 'partShown', each.id).catch(() => '');
      shown.push(now);
      const digits = Number(/\d+/.exec(now)?.[0]);
      if (each.part !== 'half' && each.part !== 'month' ? digits !== +values[each.part] : each.part === 'month' && !Number.isNaN(digits) && !/[\p{L}]/u.test(now) && digits !== +values.month) throw new Surprise(`${each.part} of ${id} shows "${now}" after typing "${values[each.part]}"`);
    }
    if (lost.length) context.log.push(`"${text}" gives no ${lost.join(', ')}; the rest of ${id} was filled`);
  };
  const typeByKeys = async (id, step, text, before, context) => {
    if (!step.here) {
      if (!step.append && before.face) await pressSafely(before.face, context);
      await page().handsOn(id, 'focus', id, true);
      await page().chord(step.append || !before.shows ? 'End' : 'Control+a');
    }
    const changes = await page().handsOn(id, 'changes');
    const [first, ...rest] = [...text];
    await page().type(first);
    await wait(60);
    const kept = await page().handsOn(id, 'typedOk', id, '');
    if (kept.gone || kept.value || !kept.focused || (before.face && (await page().handsOn(id, 'changes')) === changes)) {
      if (!kept.gone && kept.value) await page().chord('Backspace');
      return false;
    }
    for (const letter of rest) {
      if (letter === '\n' || letter === '\t') await page().chord(letter === '\n' ? 'Enter' : 'Tab');
      else await page().type(letter);
    }
    await page().handsOn(id, 'quietAfter', changes, 200);
    const after = await page().handsOn(id, 'catches', id).catch(() => null);
    const said = after && (after.called !== before.called ? after.called : after.shows);
    const line = `${id} takes keys one at a time and draws them itself${said ? `; it now reads "${said}"` : ''}`;
    if (!context.log.includes(line)) context.log.push(line);
    return true;
  };
  const followField = async (id, goal, whole, context) => {
    const next = await page().handsOn(id, 'successor', id, goal).catch(() => null);
    if (!next) return '';
    if (next.state === 'whole') return next.id;
    if (next.state === 'other' || (next.state === 'empty' && whole)) {
      context.log.push(`${id} was replaced while typing; ${next.id}, in its place, ${next.value ? `shows "${next.value}"` : 'is empty'}`);
      return next.id;
    }
    const changes = await page().handsOn(next.id, 'changes');
    await page().handsOn(next.id, 'focus', next.id);
    await page().paste(goal);
    await page().handsOn(next.id, 'quietAfter', changes, 200);
    const now = await page().handsOn(next.id, 'typedOk', next.id, goal);
    if (now.whole) return next.id;
    const last = (await page().handsOn(next.id, 'successor', next.id, goal).catch(() => null)) || { ...next, value: now.value ?? next.value };
    if (last.state === 'whole' && last.id !== next.id) return last.id;
    throw new Surprise(`${id} was replaced while typing; ${last.id}, in its place, holds "${last.value}"`);
  };
  const remembering = work => async (id, step, context) => {
    const look = each => page().handsOn(each, 'holdings', [each]).then(({ values }) => values[each], () => null);
    const before = await look(id);
    const result = await work(id, step, context);
    const { kept } = page().notes;
    const end = work === typeText ? result || id : id;
    context.typed?.add(end);
    if (!step.here && (await page().handsOn(end, 'noteFilled', end).catch(() => false))) page().notes.typedNow.set(end, typeof step === 'object' && step.append ? null : String(step.text ?? step));
    const now = before && (await look(end));
    if (!now) return result;
    const old = kept.get(id)?.old ?? before.value;
    kept.delete(id);
    if (old.trim() && now.value.trim() && now.value !== old) kept.set(end, { old, name: now.name, typed: String(typeof step === 'object' ? (step.append ? now.value : step.text) : step).slice(0, 60) });
    return result;
  };
  const typeText = async (id, step, context) => {
    if (await page().handsOn(id, 'isNativeSelect', id)) return selectFrom(id, String(step.text), context);
    const { kind, secret } = await page().handsOn(id, 'inputKind', id);
    const text = (kind !== 'text' && (await page().handsOn(id, 'edgeOf', id, String(step.text)))) || String(step.text);
    if (secret || isCard(text)) hide(text);
    const moment = text && !step.append && kind !== 'set' ? await page().handsOn(id, 'momentIn', text) : null;
    if (moment) {
      const parts = await page().handsOn(id, 'dateParts', id);
      if (parts.length) return typeParts(id, parts, moment, text, context);
    }
    if (kind === 'dial') return turnDial(id, text, context);
    if (kind === 'set') return setInto(id, text, context);
    const face = text && !(await page().handsOn(id, 'editorOf', id) === 'code') && (await page().handsOn(id, 'catches', id).catch(() => null));
    if (face && (await typeByKeys(id, step, text, face, context))) return;
    const cells = step.append ? 0 : await page().handsOn(id, 'cellCount', id, text.length);
    if (cells) {
      for (const [position, letter] of [...text].entries()) {
        await page().handsOn(id, 'intoCell', id, cells, position);
        await page().type(letter);
        await wait(25);
      }
      const now = await page().handsOn(id, 'cellText', id, cells).catch(() => text);
      if (now !== text) throw new Surprise(`typed "${text}" one character per box from ${id} on, but the boxes hold "${now}"`);
      return;
    }
    const editor = await page().handsOn(id, 'editorOf', id);
    if (editor === 'code' || (editor === 'rich' && text.includes('\n'))) {
      if (editor === 'rich' && !step.append) await pressSafely(id, context);
      return typeInEditor(id, editor, step, text, context).catch(async error => {
        if (!(error instanceof Surprise) || step.append || error.delivered) throw error;
        await wait(400);
        return typeInEditor(id, editor, step, text, context);
      });
    }
    const field = text && !step.append ? await page().handsOn(id, 'dateField', id) : {};
    if (field.opens) {
      const days = await page().handsOn(id, 'datesIn', text);
      if (days && (await pickDates(id, days, context, moment))) return;
      if (days) throw new Surprise(`${id} is a button, and pressing it opened no calendar that could be read. It was pressed once`);
    }
    if (field.fixed) {
      const days = await page().handsOn(id, 'datesIn', text);
      if (days && (await pickDates(id, days, context, moment))) return;
      throw new Surprise(`${id} is read-only: nothing can be typed into it${days ? ', and clicking it opened no calendar that could be read' : '. Click it to see what it opens'}`);
    }
    const old = (await page().handsOn(id, 'typedOk', id, '')).value;
    await page().handsOn(id, 'markOptions', false);
    const first = id;
    const raw = step.append && !step.here && text ? await page().handsOn(id, 'rawOf', id).catch(() => null) : null;
    const goal = raw == null ? text : raw + text;
    let whole = true;
    let size = step.append && raw == null ? (await page().handsOn(id, 'typedOk', id, '')).size : 0;
    let now;
    for (let attempt = 0; attempt < (field.opens ? 1 : step.append ? 2 : 3); attempt++) {
      const again = !!attempt && raw != null;
      const placed = step.here || (step.inPlace && !attempt) || (step.append && !again && (await page().handsOn(id, 'caretToEnd', id)));
      if (!placed) {
        await pressSafely(id, context);
        await page().handsOn(id, 'bless', id).catch(() => {});
        await page().handsOn(id, 'focus', id, !!step.append && !again);
        await wait(40);
        const next = await page().handsOn(id, 'heir', id).catch(() => '');
        if (next) {
          id = next;
          await page().handsOn(id, 'focus', id, !!step.append && !again);
        }
      }
      if (placed) await wait(40);
      if (step.append && !placed && !again) await page().chord('End');
      if (text === '') await page().chord('Delete');
      else if (attempt) await page().paste(again ? goal : text);
      else {
        const channel = await page().handsOn(id, 'isChannel', id).catch(() => false);
        if (channel && !step.append) await page().chord('Control+a');
        const start = await page().handsOn(id, 'changes');
        const passedOn = async state => channel && !state.value && state.focused && (await page().handsOn(id, 'changes')) !== start;
        whole = (await page().type(text, async first => {
          await wait(channel ? 60 : 0);
          const early = await page().handsOn(id, 'typedOk', id, first);
          return early.focused && (early.whole || (await passedOn(early)));
        })) !== false;
        if (await passedOn(await page().handsOn(id, 'typedOk', id, text))) return;
      }
      now = await page().handsOn(id, 'typedOk', id, goal, old);
      if (text && (now.gone || (!now.value && !now.focused))) {
        const next = await followField(id, goal, whole, context);
        if (next) return next;
        if (now.gone && !whole) throw new Surprise(`${id} disappeared after the first character of "${text.slice(0, 60)}", so the rest was not typed`);
      }
      const spaced = !attempt && !step.append && text.length <= 60 && /\S\s+\S/.test(text) && now.value && now.value !== '(hidden)' && now.value !== text.replace(/\s+/g, ' ').trim();
      if ((now.whole && !spaced) || now.gone || step.here || (step.append && raw == null && now.size !== size)) break;
      await interrupts(context);
    }
    await page().handsOn(id, 'bless', id).catch(() => {});
    if (now.whole || now.gone) return id;
    if (now.masked && !step.append) {
      await page().handsOn(id, 'focus', id);
      await page().chord('Control+a');
      await page().chord('Delete');
      throw new Surprise(`${id} was given "${text.slice(0, 60)}", but the field wants its parts typed one by one and made "${now.value}" of it. Choose the day in its calendar, or type each part on its own`);
    }
    const twin = !now.value && (await page().handsOn(id, 'twinHolds', id, text).catch(() => ''));
    if (twin) {
      context.log.push(`the page moved the text from ${id} into its other field of that name, ${twin}`);
      return twin;
    }
    if (!now.value) throw new Surprise(`${id} stayed empty after typing "${text.slice(0, 60)}"`);
    if (!(await page().handsOn(id, 'isText', id).catch(() => true))) {
      const options = await page().handsOn(id, 'optionNames', id).catch(() => []);
      throw new Surprise(`${id} is not a text field${options.length ? `, it opened a list: ${options.join(' | ')}. Use {"do":"select","on":"${id}","text":...}` : ''}`);
    }
    if (now.value === old) throw new Surprise(`${id} did not take "${text.slice(0, 60)}"${await fixedNote(id)}, it still shows "${old}"`);
    if (now.replaced && now.value !== '(hidden)' && goal.length > now.value.length && goal.startsWith(now.value)) throw new Surprise(`${first} was replaced while typing; ${id === first ? 'the one in its place' : id} holds "${now.value}"`);
    context.log.push(`${id} now shows "${now.value}"`);
    return id;
  };
  const typeInto = remembering(typeText);
  const setInto = remembering(setValue);
  return { selectFrom, setInto, readCode, markCode, pasteBlock, typeInCell, typeInto };
};
