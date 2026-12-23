import http from 'node:http';

export const learnSite = port => {
  const state = { look: 0, saved: [], tags: {} };
  const patients = [['p81', 'Ana Horvat', '1981-04-02'], ['p92', 'Ivan Babic', '1992-11-20'], ['p75', 'Petra Novak', '1975-01-09'], ['p60', 'Marko Juric', '1960-06-30']];
  const page = () => {
    const names = [{ patients: 'Patients', add: '+ Add tag', field: 'Tag name', save: 'Save tag' }, { patients: 'Patients', add: '+ Add tag', field: 'Tag name', save: 'Apply' }, { patients: 'People', add: 'New label', field: 'Label', save: 'Done' }][state.look];
    return `<!doctype html><meta charset=utf-8><title>Clinic</title><style>nav button{margin:4px}.modal{position:fixed;inset:20% 30%;background:#fff;border:1px solid;padding:20px}[hidden]{display:none}</style>
<nav><button data-go="/home">Home</button><button data-go="/patients">${names.patients}</button><button data-go="/bills">Billing</button><button data-go="/account">Account</button></nav><main></main><div class=over></div>
<script>
const patients=${JSON.stringify(patients)},names=${JSON.stringify(names)},state=${JSON.stringify(state)};
const main=document.querySelector('main'),over=document.querySelector('.over');
const send=(path,body)=>fetch(path,{method:'POST',body:JSON.stringify(body)});
const go=path=>{history.pushState({},'',path);draw()};
document.querySelector('nav').onclick=e=>e.target.dataset.go&&go(e.target.dataset.go);
onpopstate=()=>draw();
function dialog(title,html){over.innerHTML='<div class=modal role=dialog aria-modal=true aria-label="'+title+'"><h2>'+title+'</h2>'+html+'<button class=cancel>Cancel</button></div>';over.querySelector('.cancel').onclick=()=>over.innerHTML='';return over.firstChild}
function draw(){over.innerHTML='';const path=location.pathname;
 if(path==='/patients'){main.innerHTML='<h1>'+names.patients+'</h1><label>Search <input id=q></label><table><thead><tr><th>Name</th><th>Born</th><th></th></tr></thead><tbody></tbody></table>';const list=()=>{const q=document.querySelector('#q').value.toLowerCase();main.querySelector('tbody').innerHTML=patients.filter(p=>p[1].toLowerCase().includes(q)).map(p=>'<tr><td><a href="/patients/'+p[0]+'">'+p[1]+'</a></td><td>'+p[2]+'</td><td><button>Archive</button></td></tr>').join('')};list();document.querySelector('#q').oninput=list;main.onclick=e=>{const a=e.target.closest('a');if(a){e.preventDefault();go(a.getAttribute('href'))}}}
 else if(path.startsWith('/patients/')){const p=patients.find(x=>x[0]===path.split('/')[2]);main.onclick=null;main.innerHTML='<h1>'+p[1]+'</h1><section><h2>Tags</h2><p class=tags>'+(state.tags[p[0]]||[]).join(', ')+'</p><button class=add>'+names.add+'</button></section><section><h2>Notes</h2><button>Write note</button></section>';main.querySelector('.add').onclick=()=>{const d=dialog(names.add==='New label'?'New label':'Add patient tag','<label>'+names.field+' <input class=tag></label><label>Priority <select><option>Normal</option><option>High</option></select></label><label><input type=checkbox> Show on the chart</label><button class=save>'+names.save+'</button>');d.querySelector('[type=checkbox]').onchange=()=>send('/api/draft',{});d.querySelector('.save').onclick=async()=>{const v=d.querySelector('.tag').value;const [prio]=[d.querySelector('select').value];await send('/api/tag',{patient:p[0],tag:v,prio,chart:d.querySelector('[type=checkbox]').checked});(state.tags[p[0]]??=[]).push(v);draw()}}}
 else if(path==='/account'){main.onclick=null;main.innerHTML='<h1>Account</h1><label>Current password <input type=password></label><label>Card number <input autocomplete=cc-number></label><label>Nickname <input class=nick></label><button class=ok>Update</button><p class=said></p>';main.querySelector('.ok').onclick=async()=>{await send('/api/account',{nick:main.querySelector('.nick').value,pass:main.querySelector('[type=password]').value.length});main.querySelector('.said').textContent='Updated'}}
 else if(path==='/mail'){main.onclick=null;const mails=[['Boiler repair quote','Petra Novak'],['Garden plan','Marko Juric'],['Holiday photos','Ana Horvat']];main.innerHTML='<h1>Mail</h1><button class=move>Move</button>'+mails.map(m=>'<div class=row><input type=checkbox><span>'+m[1]+'</span> <a href="#">'+m[0]+'</a></div>').join('');main.querySelector('.move').onclick=()=>{const d=dialog('Move to','<label><input type=checkbox value=House> House</label><label><input type=checkbox value=Garden> Garden</label><button class=save>Apply</button>');d.querySelectorAll('input').forEach(each=>each.onchange=()=>send('/api/draft',{}));d.querySelector('.save').onclick=()=>{const mails=[...main.querySelectorAll('.row')].filter(row=>row.querySelector('input').checked).map(row=>row.querySelector('a').textContent);send('/api/file',{mails,folders:[...d.querySelectorAll('input:checked')].map(each=>each.value)});over.innerHTML=''}}}
 else if(path==='/note'){main.onclick=null;let text='';const paint=()=>{main.innerHTML='<h1>Note</h1><label>Title <input class=title></label><button class=keep>Keep note</button>';const box=main.querySelector('.title');box.value=text;box.onchange=()=>{text=box.value;paint()};main.querySelector('.keep').onclick=()=>send('/api/note',{text});if(location.search&&!window.once)main.querySelector('.keep').onpointerdown=()=>{window.once=1;setTimeout(paint,30)}};paint()}
 else if(path==='/chores'){main.onclick=null;main.innerHTML='<h1>Chores</h1><label><input type=checkbox> Urgent</label><label>New chore <input class=new></label><ul></ul>';const list=main.querySelector('ul');main.querySelector('.new').onkeydown=e=>{if(e.key!=='Enter')return;const li=document.createElement('li'),name=e.target.value;li.innerHTML='<label>'+name+'</label> <button>Finish</button>';li.querySelector('button').onclick=()=>send('/api/finish',{name});list.append(li);e.target.value=''}}
 else if(path==='/plan'){main.onclick=null;main.innerHTML='<h1>Your plan</h1><button class=ask>Change plan</button><div><span>Plan</span><div class=pick style="cursor:pointer;border:1px solid;width:200px">Single</div><div class=list></div></div><label><input type=radio name=pay checked>Monthly</label><label><input type=radio name=pay>Yearly</label><button class=ok>Save plan</button>';main.querySelector('.ask').onclick=()=>dialog('Change plan','<label>Reason <input></label>');const pick=main.querySelector('.pick'),list=main.querySelector('.list');pick.onclick=()=>{list.innerHTML=['Single','Family','Team'].map(each=>'<div class=one style="cursor:pointer">'+each+'</div>').join('');list.querySelectorAll('.one').forEach(each=>each.onclick=()=>{pick.textContent=each.textContent;list.innerHTML=''})};main.querySelector('.ok').onclick=()=>send('/api/plan',{plan:pick.textContent})}
 else{main.onclick=null;main.innerHTML='<h1>'+(path==='/bills'?'Billing':'Home')+'</h1><p>Welcome back.</p>'}}
draw();
</script>`;
  };
  const server = http.createServer((request, answer) => {
    if (request.method !== 'POST') return answer.writeHead(200, { 'content-type': 'text/html' }).end(page());
    let body = '';
    request.on('data', chunk => (body += chunk)).on('end', () => {
      const saved = JSON.parse(body);
      if (request.url !== '/api/draft') state.saved.push({ path: request.url, ...saved });
      if (saved.patient) (state.tags[saved.patient] ??= []).push(saved.tag);
      answer.writeHead(200, { 'content-type': 'application/json' }).end('{}');
    });
  });
  return new Promise(done => server.listen(port, '127.0.0.1', () => done({ state, url: `http://127.0.0.1:${port}`, close: () => server.close() })));
};
