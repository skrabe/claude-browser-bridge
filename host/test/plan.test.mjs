import { conditionOf, tidy } from '../agent/plan.mjs';

const failed = [];
const same = (name, given, wanted) => {
  const notes = [];
  let got;
  try {
    [got] = tidy(given, notes);
  } catch (error) {
    got = error.message;
  }
  const holds = JSON.stringify(got) === JSON.stringify(wanted) && !notes.length;
  console.log(`  ${holds ? 'ok   ' : 'FAIL '} ${name}${holds ? '' : `  ${JSON.stringify(got)} ${notes.join('; ')}`}`);
  if (!holds) failed.push(name);
};
const refused = (name, work, words) => {
  let message = '';
  try {
    message = 'accepted: ' + JSON.stringify(work());
  } catch (error) {
    message = error.message;
  }
  const holds = words.test(message);
  console.log(`  ${holds ? 'ok   ' : 'FAIL '} ${name}${holds ? '' : '  ' + message}`);
  if (!holds) failed.push(name);
};
const click = { do: 'click', on: 'e58' };
for (const on of ['e58', '[e58]', '[e58] button "Save"', { ref: 'e58' }, { id: 'e58' }, { id: '[e58]' }, { css: '[e58]' }]) same(`an id written as ${JSON.stringify(on)}`, { do: 'click', on }, click);
same('an id in a frame', { do: 'click', on: '[f2e8]' }, { do: 'click', on: 'f2e8' });
same('a real selector stays', { do: 'click', on: { css: '[data-id]' } }, { do: 'click', on: { css: '[data-id]' } });
same('text in brackets stays text', { do: 'click', on: '[e58]x' }, { do: 'click', on: '[e58]x' });
same('an id in in', { do: 'click', on: { text: 'Save', in: '[e4]' } }, { do: 'click', on: { text: 'Save', in: 'e4' } });
same('maybe inside on', { do: 'click', on: { text: 'Close', maybe: true, secs: 1 } }, { do: 'click', on: { text: 'Close' }, maybe: true, secs: 1 });
same('maybe inside see', { do: 'wait', see: { text: 'Hi', maybe: true, secs: 3 } }, { do: 'wait', see: { text: 'Hi' }, maybe: true, secs: 3 });
same('an empty see on dialog', { do: 'dialog', accept: true, see: '' }, { do: 'dialog', accept: true });
same('an empty text on dialog', { do: 'dialog', accept: true, see: { text: '' } }, { do: 'dialog', accept: true });
same('a condition beside do', { do: 'expect', text: 'Saved', role: 'status' }, { do: 'expect', see: { text: 'Saved', role: 'status' } });
same('clear on type', { do: 'type', on: 'e1', clear: true }, { do: 'type', on: 'e1', text: '' });
same('of on each', { do: 'each', of: ['A', '[e4]'], then: [{ do: 'click', on: '$it' }] }, { do: 'each', of: ['A', 'e4'], then: [{ do: 'click', on: '$it' }] });
same('a list as on of each', { do: 'each', on: ['A', 'B'], then: [{ do: 'click', on: '$it' }] }, { do: 'each', then: [{ do: 'click', on: '$it' }], of: ['A', 'B'] });
same('a loop over items with {{item}}', { do: 'each', items: ['A'], then: [{ do: 'click', on: { text: '{{item}}' } }] }, { do: 'each', then: [{ do: 'click', on: { text: '$it' } }], of: ['A'] });
same('a name that was read stays', { do: 'each', of: ['A'], then: [{ do: 'read', on: '$it', as: 'item' }, { do: 'type', on: 'e1', text: '{{item}}' }] }, { do: 'each', of: ['A'], then: [{ do: 'read', on: '$it', as: 'item' }, { do: 'type', on: 'e1', text: '{{item}}' }] });
same('choose with an option', { do: 'choose', on: 'Reason', option: 'Moved' }, { do: 'select', on: 'Reason', text: 'Moved' });
refused('each without anything to go over', () => tidy({ do: 'each', then: [] }, []), /each needs "on or of"/);
refused('each over an empty list', () => tidy({ do: 'each', of: [], then: [] }, []), /each needs/);
refused('type without text', () => tidy({ do: 'type', on: 'e1', maybe: true }, []), /type needs "text"/);
for (const see of ['', {}, { text: '' }, { gone: true }, { maybe: true }, { text: '', gone: true }]) for (const kind of ['wait', 'expect', 'if']) refused(`${kind} on ${JSON.stringify(see)}`, () => tidy({ do: kind, see }, []), /is not something to look for/);
refused('until nothing', () => conditionOf({ text: ' ' }), /is not something to look for/);
console.log(failed.length ? `\n${failed.length} failed` : '\nall passed');
process.exit(failed.length ? 1 : 0);
