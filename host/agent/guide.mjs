export const GUIDE = {
  device: 'device {as:"phone"|"tablet"|"desktop"} or {width, height, mobile, scale}; on a phone or tablet click and drag are taps and swipes. Also any of dark:true|false, network:"offline"|"slow 3g"|"slow 4g"|"fast 4g"|"none", cpu:4 (times slower), motion:false (reduced motion), contrast:true, print:true, locale:"de-DE", timezone:"Europe/Berlin", location:"45.8,16.0", userAgent, headers:{}. Settings add up and stay until device {reset:true}.',
  requests: 'requests lists what the page has asked for since it loaded, with start time, duration and size. text narrows it: words of the address, "POST", "404", "4xx", "failed" or "#123". One match shows headers, sent data and answer; full:true does that for several; all:true includes files and earlier pages; file:true saves the body; max limits lines or characters.',
  console: 'console returns all messages since the page loaded; text filters, full:true gives long ones in full, all:true includes earlier pages.',
  inspect: 'inspect {on | css:"selector" | at:[x,y]} tells size and position, why it is hidden, covered or cut off, colours and contrast, its component, and the CSS rules with file and line. styles:["name"] adds computed values.',
  audit: 'audit checks the whole page at the current size and colours: sideways scrolling and its causes, low contrast (placeholders too), covered controls, cut-off text, missing names, broken pictures, small touch targets.',
  measure: 'measure {then:[steps]} runs the steps and tells where the time went: functions with file and line, blocked main thread, reaction to input, page load, layout shift, requests in order with server timing. measure {secs:3} without steps watches the page idle, for example to count repeated requests. file:true saves the CPU profile.',
  reload: 'reload {hard:true} reloads; hard ignores the cache.',
  mock: 'mock {url:"/api/orders" or "*/api/*", method, status:500, body:{...}, headers, delay:2000, fail:true, times:1} answers matching requests itself, or with only delay slows down the real ones. Stays until mock {clear:true}. Good for error states, empty lists and races.',
  storage: 'storage shows localStorage, sessionStorage and cookies. set:{name:value} writes localStorage. clear:true empties all of it for this site (cookies only on local addresses). Elsewhere long cookies are shortened; full:true shows them.',
  shot: 'shot {on | css, full:true, file:"/abs/x.png"} saves a PNG of an element, the whole page or the screen and returns the path; see:true shows it to you too.',
  trace: 'trace {then:[steps]} or {secs} saves a full Chrome performance trace for DevTools or Perfetto. measure usually answers sooner.',
  clipboard: 'clipboard reads the browser clipboard; clipboard {text} puts text on it. Then press Control+v pastes.',
  mark: 'mark {on, text, which, with, before, after, caret:"before"|"after"} selects text inside a field or editor, or puts the cursor beside it; with replaces it. press then works there. before and after are the neighbouring characters when the text occurs more than once.',
  secret: 'secret {name:"pw", value:"…"} keeps a password the user gave you. Use it as {{secret.pw}} in any later step; its value is removed from every reply. secret alone lists the names, secret {name, clear:true} forgets it.',
  credential: 'credential {reason, fields:[{id:"pw", label:"Password", type:"password", selector:"#pw"}], submit:{selector:"button[type=submit]", action:"click"}} opens a small window where the user types a password you never see; it is filled into the page.',
  downloads: 'downloads lists recent downloads with their paths. A download started by a click is reported by itself.',
  files: 'files lists what the page is made of (pictures, fonts, styles, scripts, inline SVG). kinds:["image"] narrows it, save:true stores them on disk and returns the paths.',
  webmcp: 'webmcp lists tools the page itself offers to agents (WebMCP); webmcp {name, args:{...}} calls one.',
  cdp: 'cdp {method:"DOM.getDocument", params:{...}} sends any Chrome DevTools Protocol command. cdp {events:["CSS.styleSheetAdded"]} returns recent events of a domain you enabled.',
  script: 'script {code, secs} runs JavaScript with a Playwright-like API outside the page: page.getByRole(…).click(), page.locator(css), page.evaluate(fn, arg), page.waitForURL(…), browser.newTab(url). For logic a plan cannot express. return gives the result, log(…) adds lines. It cannot read or write files.',
  peek: 'peek {text:"words of the title or address" | "active" for the one in front} reads one of the user\'s tabs without taking it over. Without text it lists all open tabs.',
  forget: 'forget lists the routines saved for this site and the folder they are in; forget {routine:"r2"} deletes one that does the wrong thing.',
  browser: 'browser {method:"tabs.query", args:[{}]} organizes windows, tabs, tabGroups and bookmarks, with the names of the Chrome extension API. browser {method:"audit"} lists what was changed. Ask the user before closing their tabs or deleting bookmarks.',
  history: 'history {text, max} searches the user\'s browser history.',
  close: 'close {tab:"t2"} closes a tab, release {tab} gives one back to the user as it is, show {tab} brings it to the front. Without tab: the current one.',
};
GUIDE.release = GUIDE.show = GUIDE.close;
export const RARE = ['mock', 'storage', 'shot', 'trace', 'clipboard', 'mark', 'secret', 'credential', 'downloads', 'files', 'webmcp', 'cdp', 'script', 'peek', 'forget', 'browser', 'history', 'close', 'release', 'show'];
export const guide = about => {
  const wanted = [].concat(about || []).flatMap(each => String(each).split(/[\s,]+/)).filter(each => GUIDE[each]);
  return (wanted.length ? wanted : Object.keys(GUIDE).filter(name => !/^(release|show)$/.test(name))).map(name => GUIDE[name]).join('\n');
};
