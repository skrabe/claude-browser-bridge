import fs from 'node:fs';
import os from 'node:os';
import { client } from './client.mjs';
import { launch } from './launch.mjs';
import { CODE, SERVER } from './where.mjs';
import { learnSite } from './learnsite.mjs';

const index = +(process.env.INDEX || 54);
const notes = fs.mkdtempSync(os.tmpdir() + '/routinetest-');
const site = await learnSite(8960 + (index % 10));
const browser = await launch(index);
const loud = process.argv.includes('-v');
const agent = () => client(SERVER, { CBB_SOCK: browser.sock, CBB_NOTES: notes, CBB_MAPS: '0' });
const file = () => { try { return fs.readFileSync(`${notes}/${new URL(site.url).host.replace(/[^\w.-]/g, '_')}.json`, 'utf8'); } catch { return ''; } };
let failed = 0;
const check = (label, holds, more = '') => { console.log(`${holds ? 'ok  ' : 'FAIL'} ${label}${holds ? '' : ' :: ' + String(more).slice(0, 1500)}`); failed += !holds; };
const say = answer => { if (loud) console.log(`   (${answer.ms} ms) ${answer.s.slice(0, 1500).replace(/\n/g, '\n   ')}`); return answer.s; };
const last = () => site.state.saved.at(-1);
const idIn = text => /routine:"(r\d+)"/.exec(text)?.[1];

try {
  let c = agent();
  say(await c.call('open', { url: site.url + '/', goal: 'add {tag: VIP} to {patient: Ana Horvat}' }));
  say(await c.call('act', { steps: [{ do: 'click', on: { text: 'Billing' } }, { do: 'click', on: { text: 'Home' } }, { do: 'click', on: { text: 'Patients' } }, { do: 'type', on: { text: 'Search' }, text: 'ana' }, { do: 'click', on: { text: 'Ana Horvat' } }] }));
  say(await c.call('act', { steps: [{ do: 'click', on: { text: 'Add tag' } }, { do: 'form', answers: [{ q: 'Tag name', a: 'VIP' }, { q: 'Priority', a: 'High' }, { q: 'Show on the chart', a: 'yes' }] }, { do: 'click', on: { text: 'Save tag' } }, { do: 'read', on: 'main' }] }));
  say(await c.call('act', { steps: [{ do: 'click', on: { text: 'Patients' } }, { do: 'type', on: { text: 'Search' }, text: 'horvat' }, { do: 'read', on: 'main' }] }));
  c.end();
  check('first time: the job itself worked', last()?.tag === 'VIP' && last()?.chart, JSON.stringify(last()));
  if (loud) console.log(file());
  const kept = file();
  check('kept as one routine with named blanks', JSON.parse(kept || '{"routines":[]}').routines.length === 1 && kept.includes('add {tag} to {patient}'), kept);
  check('nothing private in the file', kept && !/Horvat|\bAna\b|VIP|1981|p81/i.test(kept), kept);
  check('it ends with the save, after a box that saves a draft, without the look back', JSON.parse(kept || '{"routines":[]}').routines[0]?.steps.at(-1).on?.text === 'Save tag', kept);
  check('the detour through Billing is gone', kept && !/Billing/.test(kept), kept);

  c = agent();
  let seen = say(await c.call('open', { url: site.url + '/', goal: 'add {tag: Diabetic} to {patient: Ivan Babic}' }));
  check('next visit lists it', !!idIn(seen), seen);
  seen = say(await c.call('act', { routine: idIn(seen), values: { tag: 'Diabetic', patient: 'Ivan Babic', search: 'ivan' } }));
  check('one step does the job with other values', last().tag === 'Diabetic' && last().patient === 'p92' && last().prio === 'High' && last().chart, seen);
  c.end();
  check('counted, not duplicated', JSON.parse(file()).routines.length === 1 && JSON.parse(file()).routines[0].worked === 2, file());

  c = agent();
  seen = say(await c.call('open', { url: site.url + '/', goal: 'add {tag: Asthma} to {patient: Petra Novak}' }));
  let count = site.state.saved.length;
  seen = say(await c.call('act', { routine: idIn(seen), values: { tag: 'Asthma', search: 'petra' } }));
  check('a missing value stops it and is asked for', /needs \{patient\}/.test(seen) && site.state.saved.length === count, seen);
  seen = say(await c.call('act', { resume: 'retry', values: { patient: 'Petra Novak' } }));
  check('and it carries on once given', last().tag === 'Asthma' && last().patient === 'p75', seen);
  c.end();

  site.state.look = 1;
  c = agent();
  seen = say(await c.call('open', { url: site.url + '/', goal: 'add {tag: Gluten} to {patient: Marko Juric}' }));
  count = site.state.saved.length;
  seen = say(await c.call('act', { routine: idIn(seen), values: { tag: 'Gluten', patient: 'Marko Juric', search: 'marko' } }));
  check('a renamed button stops it before anything is sent', /Stopped/.test(seen) && site.state.saved.length === count, seen);
  seen = say(await c.call('act', { resume: 'skip', steps: [{ do: 'click', on: { text: 'Apply', role: 'button' } }] }));
  check('the agent finishes it', last().tag === 'Gluten' && last().patient === 'p60', seen);
  c.end();
  check('and the routine is repaired', /"Apply"/.test(file()) && !/"Save tag"/.test(file()) && JSON.parse(file()).routines.length === 1, file());

  c = agent();
  seen = say(await c.call('open', { url: site.url + '/', goal: 'add {tag: Smoker} to {patient: Ana Horvat}' }));
  seen = say(await c.call('act', { routine: idIn(seen), values: { tag: 'Smoker', patient: 'Ana Horvat', search: 'ana' } }));
  check('the repaired routine runs through', /Plan finished/.test(seen) && last().tag === 'Smoker', seen);
  c.end();

  site.state.look = 2;
  for (let round = 0; round < 3; round++) {
    c = agent();
    seen = say(await c.call('open', { url: site.url + '/', goal: 'add {tag: X} to {patient: Ana Horvat}' }));
    if (idIn(seen)) say(await c.call('act', { routine: idIn(seen), values: { tag: 'X', patient: 'Ana Horvat', search: 'ana' } }));
    c.end();
  }
  check('dropped after failing three times without repair', JSON.parse(file()).routines.length === 0, file());

  c = agent();
  say(await c.call('open', { url: site.url + '/account', goal: 'change nickname to {nickname: Mila}' }));
  say(await c.call('act', { steps: [{ do: 'type', on: { text: 'Current password' }, text: 'hunter2222' }] }));
  say(await c.call('act', { steps: [{ do: 'type', on: { text: 'Nickname' }, text: 'Mila' }, { do: 'click', on: { text: 'Update' } }] }));
  c.end();
  check('a password becomes a blank and is not stored', /\{current password\}/.test(file()) && !/hunter/.test(file()), file());

  c = agent();
  say(await c.call('open', { url: site.url + '/plan', goal: 'switch to {plan: Family}' }));
  say(await c.call('act', { steps: [{ do: 'click', on: { text: 'Change plan' } }, { do: 'type', on: { text: 'Reason' }, text: 'no reason' }, { do: 'click', on: { text: 'Cancel' } }, { do: 'click', on: { text: 'Single' } }, { do: 'click', on: { text: 'Family' } }] }));
  say(await c.call('act', { steps: [{ do: 'click', on: { text: 'Yearly' } }, { do: 'click', on: { text: 'Save plan' } }] }));
  c.end();
  const plan = JSON.parse(file()).routines.find(each => /plan/.test(each.name));
  check('a homemade dropdown is kept as a choice by its label', plan?.steps.some(step => step.do === 'select' && step.on.label === 'Plan' && step.text === '{plan}'), JSON.stringify(plan));
  check('a dialog that was cancelled is left out', plan && !/Change plan|Cancel|eason/.test(JSON.stringify(plan)), JSON.stringify(plan));
  c = agent();
  seen = say(await c.call('open', { url: site.url + '/plan', goal: 'switch to {plan: Team}' }));
  seen = say(await c.call('act', { routine: idIn(seen), values: { plan: 'Team' } }));
  check('and it takes another choice', last().path === '/api/plan' && last().plan === 'Team', seen);
  c.end();

  const forget = () => fs.rmSync(`${notes}/${new URL(site.url).host.replace(/[^\w.-]/g, '_')}.json`);
  forget();
  c = agent();
  say(await c.call('open', { url: site.url + '/mail', goal: 'file {mail: Boiler repair quote from Petra} under {folder: House}' }));
  say(await c.call('act', { steps: [{ do: 'check', on: { role: 'checkbox', near: 'Boiler repair quote' } }, { do: 'click', on: { text: 'Move' } }] }));
  say(await c.call('act', { steps: [{ do: 'check', on: { text: 'House', role: 'checkbox' } }, { do: 'click', on: { text: 'Apply' } }, { do: 'read', on: { text: 'Boiler repair quote gone', role: 'link' } }] }));
  c.end();
  check('a box in a list row is kept by the words of the job, privately', /"near":"\{mail\}"/.test(file()) && !/Boiler|Petra/.test(file()), file());
  check('the last click in a dialog that saved on the way is kept', JSON.parse(file()).routines[0]?.steps.at(-1).on.text === 'Apply', file());
  c = agent();
  seen = say(await c.call('open', { url: site.url + '/mail', goal: 'file {mail: Garden plan} under {folder: Garden}' }));
  seen = say(await c.call('act', { routine: idIn(seen), values: { mail: 'Garden plan', folder: 'Garden' } }));
  check('and it works for another row', last().path === '/api/file' && last().mails.join() === 'Garden plan' && last().folders.join() === 'Garden', seen);
  c.end();

  forget();
  c = agent();
  say(await c.call('open', { url: site.url + '/patients', goal: 'add {tag: Fall} to {patient: Ivan Babic}' }));
  say(await c.call('act', { steps: [{ do: 'click', on: { text: 'Ivan Babic' } }, { do: 'click', on: { text: site.state.look === 2 ? 'New label' : 'Add tag' } }, { do: 'js', code: "document.querySelector('.tag').value='Fall'" }, { do: 'click', on: { role: 'button', text: site.state.look === 2 ? 'Done' : 'Save tag' } }] }));
  c.end();
  const some = JSON.parse(file() || '{"routines":[]}').routines[0];
  check('a job with a scripted step in the middle is not passed off as whole', !some || some.partial, file());

  c = agent();
  say(await c.call('open', { url: site.url + '/note', goal: 'keep a note' }));
  count = site.state.saved.length;
  seen = say(await c.call('act', { steps: [{ do: 'type', on: { text: 'Title' }, text: 'Milk' }, { do: 'click', on: { text: 'Keep note' } }, { do: 'wait', secs: 0.3 }] }));
  check('a click the page dropped while redrawing is given once more', site.state.saved.length === count + 1 && last().text === 'Milk', seen);
  say(await c.call('open', { url: site.url + '/note?timer=1' }));
  count = site.state.saved.length;
  seen = say(await c.call('act', { steps: [{ do: 'click', on: { text: 'Keep note' } }] }));
  c.end();
  check('also when a timer redraws it, and only once more', site.state.saved.length === count + 1, seen);

  forget();
  c = agent();
  say(await c.call('open', { url: site.url + '/chores', goal: 'add {chore: Sweep} and finish it' }));
  say(await c.call('act', { steps: [{ do: 'check', on: { text: 'Urgent' } }, { do: 'type', on: { text: 'New chore' }, text: 'Sweep', enter: true }] }));
  say(await c.call('act', { steps: [{ do: 'click', on: { text: 'Finish' } }, { do: 'read', on: 'main' }] }));
  const chores = JSON.parse(file() || '{"routines":[]}').routines[0];
  check('a button in the only row still remembers whose row it was', chores?.steps.at(-1).on.near === '{chore}', file());
  c.end();

  const { distil, fill, callFor, listing, place, worthKeeping } = await import(CODE + '/routines.mjs');
  const at = site.url + '/';
  const click = (text, more = {}) => ({ kind: 'click', effect: 'shown', role: 'button', url: at, label: text, on: { role: 'button', text }, before: text, ...more });
  const search = text => ({ kind: 'type', role: 'textbox', url: at, label: 'Search', on: { role: 'textbox', text: 'Search' }, text, enter: true, before: text });
  let made = distil({ goal: 'use card 3001 first', start: at, trail: [click('Cards'), { ...click('Set as Preferred', { effect: 'saved' }), on: { role: 'button', text: 'Set as Preferred', which: 2 }, of: 3 }] });
  const stops = fill(made.steps[1], {}, made.blanks);
  check('one of several twins is asked for, never picked by its old place', stops.missing.length === 1 && fill(made.steps[1], { [stops.missing[0]]: '3' }, made.blanks).step.on.which === 3 && /counted from 1/.test(callFor('r1', made)), JSON.stringify(made));
  made = distil({ goal: 'make a {rule: Late} rule', start: at, trail: [click('Mail', { door: 'button|mail|' }), search('late'), search('later'), { kind: 'goto', to: at + 'settings' }, click('New rule', { url: at + 'settings' }), { kind: 'type', role: 'textbox', url: at + 'settings', label: 'Name', on: { role: 'textbox', text: 'Name' }, text: 'Late' }, click('Create', { url: at + 'settings', effect: 'saved' })] });
  check('looking around before a jump to an address is left out', made.steps.map(step => step.do).join() === 'goto,click,type,click', JSON.stringify(made));
  made = distil({ goal: 'make a {rule: Late} rule', start: at, trail: [click('Blue team', { item: true }), { kind: 'goto', to: at + 'settings' }, click('Create', { url: at + 'settings', effect: 'saved' })] });
  check('but a choice made before it stays', made.steps.length === 3, JSON.stringify(made));

  made = place([], distil({ goal: 'make a {rule: Late} rule', start: at, trail: [...['Mail', 'Rules', 'Help', 'More', 'Labels'].map(text => click(text, { door: `button|${text}|`, own: true })), { kind: 'goto', to: at + 'settings', own: true }, click('Create', { url: at + 'settings', effect: 'saved', own: true })] }), { day: '2026-01-01' })[0];
  check('the offer says that other ways were tried', /after 5 other steps that led nowhere/.test(listing([['r1', made]], [])), JSON.stringify(made));
  check('with no fitting routine the names are shown in one line', listing([], [['r1', made]]).split('\n').length === 1 && /r1 make a \{?rule/.test(listing([], [['r1', made]])), listing([], [['r1', made]]));

  const steps = ['Styles', 'New', 'Delete style', 'Send invoice'].map(text => ({ do: 'click', on: { role: 'button', text } }));
  check('a routine that deletes what the goal did not ask for is not kept', !worthKeeping({ name: 'make a style', steps }, 3, 'make a style') && worthKeeping({ name: 'delete a style', steps }, 3, 'delete a style'));
  const long = [...Array.from({ length: 12 }, (_, number) => ({ do: 'click', on: { role: 'button', text: `A rather long button name ${number}` } })), ...steps];
  check('presses that weigh are named even when the list is cut', /later also presses "Delete style", "Send invoice"/.test(listing([['r1', { name: 'x', worked: 1, steps: long }]], [])));

  fs.writeFileSync(`${notes}/${new URL(site.url).host.replace(/[^\w.-]/g, '_')}.json`, '{ "tips": [ "half edited');
  c = agent();
  seen = say(await c.call('open', { url: site.url + '/', goal: 'look around' }));
  c.end();
  check('a file broken by hand is reported and left alone', /not valid JSON/.test(seen) && /half edited/.test(file()), seen);
} catch (error) {
  check('no crash', false, error.stack);
}
site.close();
await browser.close();
fs.rmSync(notes, { recursive: true, force: true });
console.log(failed ? `${failed} FAILED` : 'all passed');
process.exit(failed ? 1 : 0);
