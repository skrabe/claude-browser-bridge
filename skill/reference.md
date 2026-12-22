# Browser bridge reference

The [browser skill](SKILL.md) covers session safety and confirmation. Tool descriptions list the arguments for atomic calls.

## 1. Script details

`tab` aliases `page`. Both `log(...)` and `console.log(...)` append to `logs`. A normal return gives `{result, logs}`, a failure gives `{error, logs}` and a timeout adds `timedOut:true`. The bridge adds status when available for the original tab. Returning a screenshot directly sends just the image.

Locators resolve again on each operation. For a reusable script, use `generate_locator` while a ref is live.

| Locator | Matches |
|---|---|
| `page.getByRole('button', {name:'Save'})` | ARIA role + accessible name (implicit roles included) |
| `page.getByText('Sign in')` | visible text; matches the deepest element, not ancestors |
| `page.getByLabel('Email')` | form control by its `<label>` / `aria-label` |
| `page.getByPlaceholder('Search…')` | input by placeholder |
| `page.getByTestId('row-42')` | `data-testid` / `data-test-id` / `data-test` |
| `page.locator('css > selector')` | raw CSS (also pierces shadow DOM and same-origin frames) |

Use a RegExp for patterns such as `page.getByRole('button', {name:/save|update/i})`. Narrow with `.filter({hasNotText:'Sold'})` or select by a known position using `.first()`, `.last()` or `.nth(i)`. Plural reads resolve up to 500 matches per frame session. Locator waits cap at 60 seconds. Explicit states are `visible`, `hidden`, `attached` and `detached`.

### Actions

`pressSequentially(v)` aliases `type(v)`. Use `setChecked(bool)` to set a checkbox and `scrollIntoViewIfNeeded()` to reveal a target.

- Clicks are real trusted mouse events at the element's center, scrolled into view first.
  `click({button:'right'})`, `click({modifiers:['Meta']})`, `click({clickCount:2})`.
- `fill` clicks into the field, clears it and types the value as real keystrokes. Date, color and
  range inputs are set directly. `type` appends keystrokes without clearing: use it to add to
  existing text or to drive a per-key widget; use `fill` for everything else.
- `check`/`uncheck` are idempotent. `selectOption('US')`, `{label:'United States'}`,
  `{value:'us'}` or `{index:2}` (numbers coerce). For a custom (non-`<select>`) dropdown, click to
  open, wait for the option to render, then click it.
- Formatted fields can rewrite what you typed (a mask or `maxlength`). The atomic `fill` reads the
  value back and returns `mismatch` when the field didn't keep it; act on that. Inside `run`,
  check `.inputValue()` yourself.
- Date and time inputs take one format whatever they display. Chrome renders them by locale but
  only accepts the wire format, so `03/15/2026` sets nothing. `read_page` states the expected
  `format` on those elements; use it.
- Choice controls: match the exact rendered label, never a paraphrase. "I am not a protected
  veteran" is not "No". Map yes/no-shaped data onto the matching exact-text option, and never
  invert it. If a checkbox or radio reports hidden or won't change, click its scoped visible
  `label` or enclosing control once and verify the checked state; don't hammer the hidden input.
- OTP / split code: focus the first box and `type` the whole code once (most boxes auto-advance per
  keystroke) before falling back to one `fill` per box.
- Submit with `press('Enter')` on the focused field when the form supports it, rather than hunting
  for a submit button.
- Not every click navigates. Opening a menu, filter or accordion changes UI state, not the page:
  wait for the expected element, not for a page load.
- Scrolling: if a page-level scroll does nothing, the content is in its own scrollable panel
  (modal body, side list, chat log). Scroll a locator or ref inside that container.

### Reads

Boolean reads (`isVisible()`, `isEnabled()`, `isChecked()`) use the first match and return false for no match. Plural reads include `count()`, `all()` and `allTextContents()`.

`loc.evaluate((el, arg) => …, arg)` uses one element. `loc.evaluateAll((el, arg, i) => …, arg)` maps the callback over individual elements in the first matching frame session. For example, use `page.getByRole('row').evaluateAll(el => el.innerText)`.

`page.domSnapshot({selector, max, exclude, boxes})` is the whole-page overview inside a script: a
compact list of visible interactables (`[n] role "name" =value`), scopable to a container and
piercing frames and shadow DOM. No element cap, but character-budgeted (default 20k, raise with
`max`; each cross-origin frame gets 4k). `exclude:['nav','.ads']` prunes noise; `boxes:true`
appends `[box=x,y,w,h]`. Open dialogs and dropdowns come first.
Numbers in this snapshot are local to it. They cannot be used as `read_page` refs.

For “all” or “every”, compare the result count with `document.querySelectorAll(...).length` in the same evaluation. Read links from `.href` to avoid copying truncated URLs.

### Navigation and tabs

- `goto` waits for `load` and throws on a failed navigation. `waitForURL('/checkout')` matches a
  substring; a RegExp like `/\/orders\/\d+/` also works.
- Wrap a click that navigates: `await page.expectNavigation(() => btn.click(), {url:/success/})`.
  It detects a URL change, so for a same-URL SPA re-render wait on a content signal instead.

Use `page.goForward()` for forward history, `page.bringToFront()` to show the tab and `page.close()` to close a tab you created. `browser.openTabs()` returns objects with string IDs, title, URL, tabGroup, windowId and lastOpened. Pass the object or its string ID to `browser.claimTab`. Both that call and `browser.newTab(url)` return a separate page handle.

### More capabilities

- Upload: `await page.getByLabel('Resume').setInputFiles('/abs/file.pdf')`. No OS picker.
- Download: trigger it, then `const {path} = await page.waitForDownload()` and `Read` that path.
- If a native dialog opens, `await page.getJsDialog()` returns an object with `type`, `message`, `defaultValue`, `accept(promptText?)` and `dismiss()`. Otherwise it returns null. The bridge auto-accepts `beforeunload`.
- Console: `await page.consoleLogs({limit})`, for debugging a local app.
- Screenshot: `await page.screenshot({fullPage, marks, boxes, ref})` uses the same capture path as
  the atomic tool, so it returns the same `{scale, origin, space, …}` mapping and can draw marks.
- Save the page: `await page.pdf({path})` or `page.export({format:'text'})` writes a file and
  returns `{path, bytes}` (plus `text` when it is under 8 KB). To just read the text, return
  `await page.evaluate(() => document.body.innerText)` or use `read_text`.
- Responsive: `await page.setViewport({width:390, height:844, mobile:true})`, then
  `page.resetViewport()`. Only for device or breakpoint testing.
- Batch read: `await browser.readUrls([url1, url2])` loads each URL in a background tab (bounded
  parallel), extracts `{url, title, snapshot, text}`, and closes it. For multi-source research.
  `await browser.history({query})` lists recent history, only when the task needs it.
- Visual helpers: see section 2.
- Only available as atomic tools (no `page.` equivalent): `clipboard_read`/`clipboard_write`,
  `page_assets`/`bundle_assets`, `webmcp_tools`/`webmcp_call`, `probe_point`, `credential_request`.
  Call them before or after a `run`, not inside it.

---

## 2. Visual targeting

Use `screenshot {marks:true}` and click the badge ref when an element exists. Add `boxes:true` for geometry. For canvas points, use the screenshot mapping.

```json
{"space":"viewport","scale":0.62,"origin":{"x":0,"y":0},
 "imageSize":{"width":1568,"height":940},"viewport":{"width":2528,"height":1516},
 "scroll":{"x":0,"y":0}}
```

Use `space:"image"` for pixels measured on the last screenshot, including a full-page capture. Use `space:"page"` for document CSS coordinates. The default is CSS viewport coordinates. The same mapping applies to hover, scroll, drag and probe_point. The bridge rejects points outside the viewport. For a stale background screenshot, use `read_page` or `domSnapshot`.

A click or Enter that starts a navigation waits for it to commit, so `status.url` is the new page
(`navigated:true`); `navigating:true` means it started but has not committed yet. A page that
redirects later may escape that wait. Use `wait_for {urlIncludes}` for the destination.

A ref click on a `disabled` control fails at once: complete whatever enables it. An `aria-disabled`
control still takes the click (some sites use it to explain what is missing), and the receipt
carries a `note` saying so.

Inside `run`: `page.dom_cua.get_visible_dom()` (numbered nodes with boxes), then
`click({node_id})` · `double_click({node_id})` · `type({text})` · `keypress({keys})` ·
`scroll({node_id,x,y})`; plus `page.elementFromPoint({x,y})`, `page.mouse.click(x,y)` /
`page.mouse.wheel(x,y,dx,dy)` and `page.drag(from,to)`. `run`'s mouse helpers take CSS viewport
pixels: get them from a locator's `.boundingBox()` or `domSnapshot({boxes:true})`, never from a
screenshot.

## 3. Atomic tool details

Refs from `read_page`, `find`, `dom_query`, marks and `probe_point` are interchangeable. A navigation to a new document resets the delta baseline. The tree caps at 500 elements. Use `mode:"interact"` for controls and headings. A `clickable` role marks an interactive element without a standard role. A full tree saved to disk has a 12-element preview and the file’s refs remain live.

A `covered:true` target has an overlay. A click receipt’s `landedOn` identifies the control reached, `via` its inner element and `intercepted` a blocker. Clear the blocker before clicking again. Action status can include new console error and warning counts and up to two errors from the site itself.

`find` ranks up to ten candidates by label words. An intent needs every content word. Combining a selector with intent guards against a reused ID. If the selector misses entirely, a clear intent winner can still resolve the target. Use `prefix` or `suffix` to disambiguate repeated text in `select_text`.

`read_text` separates frame text with a frame marker. `find_text` counts frame matches in `inFrames`. Browser-internal pages are unavailable to `peek_tab`.

Keep tabs in their existing windows unless the user requests a move. Confirm bookmark deletion. Reset emulation after testing. Load the required UI state before inventorying assets, including loaded fonts, CSS backgrounds and inline SVGs. See section 10 for file lifetimes.

## 4. When progress stalls

Use the site’s own search after one focused direct navigation. For search-engine fallback, run one focused query and open the strongest result. Change strategy after three actions at the same URL without new content. A validation error calls for changing the value or target. Hand back unresolved challenges, missing credentials or hard access denials.

## 5. Targeting in depth

- Generic labels (`Menu`, `Close`, `Search`, size letters `S/M/L`) and repeated `href`s on grids or
  carousels are ambiguous by default. Identify the stable card or container first, then scope in.
- Resolve "the first/last X" from rendered order, not DOM source order.
- Custom widgets need a protocol. A real `<select>` is one step; a styled listbox or combobox is
  click to open, wait for the options to render, click the option. After a search or autocomplete
  fill, wait for suggestions and pick one. If the exact string yields no match, generalize or
  specialize it once; don't retype it identically.
- Virtualized or infinite lists render only visible rows. Scroll, collect and dedupe by a stable
  key until the set stops growing.
- Same target failed twice: stop escalating on role or text. Switch to the most stable attribute
  from a fresh read, or to `screenshot {marks:true}` and click the badge.
- A single opaque `canvas` where you expect many rows means the content is painted, not in the
  DOM. Go visual, and use `probe_point` to name what's under a point before acting on it.

---

## 6. Flows

Finish an atomic recording with `validate` so replay checks the outcome. Failed actions and failed validations are omitted. A target without a unique locator produces a fragile step warning. Use named secrets so the flow stores only their names.

Scope the fingerprint. Fingerprints hash interactive roles and names, so prose and counters don't
churn them, but a nav with a live badge will. Set `read_page {ignore:["nav",".ads"]}` once on the
tab before recording; it sticks, and both the live tree and every fingerprint honour it.

For a user demonstration, announce recording start and stop. Register the named password placeholders before replay. User-recorded steps lack fingerprints and depend on unique targets and matching intent. Confirm the outcome on the first replay.

### Manage

`flows {action:"list"|"show"|"delete"}`. Flows are plain JSON under
`~/.claude-browser-bridge/flows` (`CBB_FLOW_DIR` relocates them): portable, and committable next
to a project so CI can replay a login or a fixture setup.

---

## 7. Patterns

Extract a list in one `evaluate`, not per row:

```js
return await page.evaluate(() => {
  const rows = [...document.querySelectorAll('tr')].filter(r => r.textContent.includes('INV-'));
  return rows.map(r => ({
    id: r.querySelector('td')?.innerText.trim(),
    amount: r.querySelector('[data-testid=amount]')?.innerText.trim(),
  }));
});
```

For an approved login using registered secrets, check the destination.

```js
await page.getByLabel('Email').fill({ secret: 'email' });
await page.getByLabel('Password').fill({ secret: 'pw' });
await page.expectNavigation(() => page.getByRole('button', { name: /sign in/i }).click(), { url: /app/ });
return { landedOn: await page.url() };
```

Act on a ref you got from `read_page`:

```js
const row = await page.ref('e41');
await row.getByRole('button', { name: 'Edit' }).click();
return await page.getByRole('dialog').innerText();
```

Use a tab object from `openTabs()` for `t1` and the second URL for `u2`. Parallelize reads across tabs. Serialize actions on one page because they share focus and pointer state.

```js
const [a, b] = [await browser.claimTab(t1), await browser.newTab(u2)];
const [x, y] = await Promise.all([
  a.evaluate(() => [...document.querySelectorAll('.order')].map(o => o.textContent)),
  b.evaluate(() => [...document.querySelectorAll('.user')].map(u => u.textContent)),
]);
return {x, y};
```

A click that opens a new tab (`target=_blank`, OAuth). Your `page` still points at the old tab:

```js
const before = new Set((await browser.openTabs()).map(t => t.id));
await page.getByRole('link', { name: 'Open report' }).click();
return (await browser.openTabs()).filter(t => !before.has(t.id));
```

If the new tab has not appeared yet, refresh the tab list. Identify the expected destination before claiming it.

Verifying your own local app (`localhost`, `127.0.0.1`, `::1`, a dev URL): without hot reload, the
tab shows the code from before your edit. `reload()` first, then observe, or you'll verify a stale
build. With hot reload on, still wait for a content signal rather than assuming the re-render
happened.

---

## 8. Script recovery

After navigation, a timed-out click or a selector failure, take a fresh `domSnapshot` before deriving another locator. For transient DOM changes, re-resolve once. Use atomic tools to diagnose a persistent failure.

## 9. Navigation and tabs

Reloading can destroy in-progress input. Use separate background tabs for independent sources and group related tabs. Get IDs from the live tab list.

- After a transition you didn't cause (redirect, unexpected reload), check that earlier-filled
  fields held before continuing. Capture anything a later step needs before leaving a page.

---

## 10. Non-obvious behaviour

- Don't read the clipboard from page JS. `navigator.clipboard.readText()` needs the
  `clipboard-read` permission; on a tab the user isn't looking at, the permission prompt can never
  be shown and the promise never settles, so your `run` script hangs until it times out. Use the
  `clipboard_read` tool, which pastes via a trusted browser command and needs no permission.
- Evaluation defaults to the main frame. Markup such as `document.getElementById('__NEXT_DATA__').textContent` is available in the isolated world. The page can observe calls made with `world:"page"`.
- Input is human-shaped. Clicks travel a curved pointer path with a short dwell; `fill` clicks
  into the field, clears it with real keys and types with a rhythm. A long value types fast; date,
  color and range inputs are set directly. Expect a click or fill to take a few hundred ms.
- Background tabs work. The bridge emulates focus and keeps the tab lifecycle active, so SPAs that
  gate rendering on visibility still load.
- The "…is debugging this browser" banner is expected on any claimed tab. It's how Chrome shows
  the attach; `tab_release` removes it. Don't apologise for it or work around it.
- Downloads land in the user's real Downloads folder, not a sandbox. `download_wait` returns an
  absolute path you can `Read` (`timeoutMs` caps at 120s).
- `bundle_assets` writes to scratch space under the OS temp dir (swept after 12h, gone on reboot),
  never the user's Downloads folder and never a path you pick (`directory` is just a folder name).
  These are working copies; if the user wants one kept, copy it somewhere permanent and say where.
- A download the page starts uses the browser's own UI, which an extension can't suppress. If the
  user has "ask where to save each file" on, a native save dialog opens and the download sits at
  `in_progress` with an empty filename until they click Save. A `download_wait` timeout isn't
  necessarily a failure; say a dialog may be waiting rather than retrying.

---

## 11. Troubleshooting

- "host not running" or timeouts: the browser must be open with the extension loaded and enabled,
  and its native host reachable. If a call times out, the extension's service worker may have
  slept; a retry usually reconnects it. A timeout that says the extension stayed responsive means
  the page is busy: narrow the step or wait for a specific condition instead of a full load.
- Navigation seems stuck: a client-side route may have changed without a full load. Check
  `page.url()` in a `run`, or `wait_for {urlIncludes}`.
- Debugger detached: if DevTools was opened on the tab, the tab crashed or the banner was
  cancelled, `tab_claim` the tab again to re-attach. If it keeps detaching, the user likely has
  DevTools open; ask them to close it.
- Ambiguous outcome (blank page, stuck spinner, closed popup, timeout right after a state-changing
  action, especially after a sign-in) is unknown, not success or failure. Re-observe before
  deciding, and don't blind-retry a destructive action. A read with very few elements or no
  accessible names right after a navigation is still loading; read again after a beat before
  concluding it's empty.
- Iframes: `read_page`, `find`, `run` locators and `domSnapshot` reach into same-site and
  cross-origin frames (cross-origin elements are tagged `frame:true`; clicks are translated through
  the frame chain), so payment widgets (Stripe), auth frames and embedded editors are reachable.
  `dom_query` stays top-document only. Atomic CSS selectors also target the top document. A just-loaded frame may lag one read; `wait_for` or read
  again.

---

## 12. Raw CDP

`cdp {tabId, method, params, world?}` sends any Chrome DevTools Protocol command to a controlled
tab, for anything the high-level tools and `run` don't cover. Prefer `run`/`page.evaluate` for
reads, the dedicated tools for dialogs, uploads and screenshots (raw `Page.captureScreenshot`
returns an unusable base64 string), and the `navigate` tool over raw `Page.navigate` (which reloads
even when already on the URL, wiping in-progress input).

Use it for DOM node operations (`DOM.getDocument {depth:-1}`, `DOM.querySelector`), chorded mouse
gestures or pointer types `click` doesn't expose, or a domain not otherwise surfaced.
`Page`, `DOM`, `Accessibility`, `Network` and `Log` are enabled on claim. `Runtime` is deliberately
not (it is the most detectable domain): `Runtime.evaluate` still works and runs in the bridge's
isolated world; pass `world:"page"` to reach page globals. Enable any other domain first.

Use `cdp_events` for buffered events beyond console and network. A cursor brackets a time interval, which can include unrelated activity.
