export const pages = {
  counts: `<title>Counts</title><div id=app></div><p id=out></p><script>
    let left = 13, view = 'home';
    const draw = () => { app.innerHTML = '<aside><nav><div onclick="go(\\'home\\')" style="cursor:pointer" class="item ' + (view === 'home') + '">Home</div><div onclick="go(\\'invoices\\')" style="cursor:pointer" class="item ' + (view === 'invoices') + '">Invoices ' + left + '</div><div onclick="go(\\'quotes\\')" style="cursor:pointer" class="item ' + (view === 'quotes') + '">Quotes</div></nav></aside><main><h1>' + view + '</h1><button onclick="pay()">Pay</button><div onclick="go(\\'ticket\\')" style="cursor:pointer">Ticket ' + (868 + left) + '</div></main>'; };
    const go = to => { view = to; out.textContent += to + ' '; draw(); };
    const pay = () => { left -= 2; draw(); };
    draw();</script>`,
};
export const cases = [
  ['an id in the menu survives when its counter changes', 'counts', async ({ first, act, js, ok }) => {
    const id = /\[(e\d+)\] clickable "Invoices 13"/.exec(first.s)[1];
    const reply = await act({ do: 'click', on: id }, { do: 'click', on: 'Pay' }, { do: 'click', on: id });
    ok('ran through', /Plan finished/.test(reply.s) && (await js('out.textContent.trim()')) === 'invoices invoices', reply.s);
  }],
  ['an id of an entry never moves on to another number', 'counts', async ({ first, act, js, ok }) => {
    const id = /\[(e\d+)\] clickable "Ticket 881"/.exec(first.s)[1];
    const reply = await act({ do: 'click', on: 'Pay' }, { do: 'click', on: id });
    ok('stopped', /Stopped/.test(reply.s) && !(await js('out.textContent')), reply.s);
  }],
];
