export const pages = {
  table: `<title>Rows</title><style>tr{cursor:pointer}a{cursor:pointer;color:blue}td{padding:8px 40px}</style><h1>Credit notes</h1><table><thead><tr><th>Number<th>Reference<th>To<th>Date</thead><tbody>${[['CN-11', '', 'Pacific Freight Lines'], ['CN-12', 'Scope reduction', 'CloudNine Analytics'], ['CN-9', 'Damaged goods return', 'Coastal Living Interiors']].map(([n, r, t]) => `<tr class=clickable><td><a class=link data-id="${n}">${n}</a><td>${r}<td>${t}<td>12 Feb 2026`).join('')}</tbody></table><p id=out>none</p><script>document.addEventListener('click',e=>{const a=e.target.closest('[data-id]');out.textContent=a?'opened '+a.dataset.id:'nothing at '+e.target.textContent})</script>`,
};
export const cases = [
  ['the link in a row, not the row', 'table', async ({ act, js, ok }) => {
    const reply = await act({ do: 'click', on: { role: 'link', near: 'Coastal Living Interiors' } });
    ok('opened', (await js('out.textContent')) === 'opened CN-9', (await js('out.textContent')) + reply.s);
  }],
];
