# Better Claude in Chrome

**Let your coding agent use your real, signed-in browser.** Claude Code, Codex or any other MCP client works in the browser you already use: your tabs, your logins, in the background, while you keep working in front.

It is an extension plus a small local program. There is no cloud service and no open network port.

---

## What it is like for the agent

The agent gets five tools:

| Tool | What it does |
|---|---|
| `open` | Opens a page in a background tab of its own tab group, or takes over a tab you have open |
| `act` | Runs a whole plan of steps and returns what changed on screen |
| `find` | Finds controls anywhere in the page by words |
| `look` | Shows the page, all of it or one part, or takes a picture |
| `dialog` | Answers a browser dialog |

A plan is a list of steps such as `click`, `type`, `form`, `read`, `wait`, `if`, `each`, `repeat` and `tabs`. It runs in the browser without a round trip per step. It stops by itself when the page is not what the agent expected, shows where, and keeps the rest of the plan.

```json
{"steps": [
  {"do": "type", "on": {"role": "searchbox"}, "text": "Ana Horvat"},
  {"do": "click", "on": {"text": "Ana Horvat", "role": "link"}},
  {"do": "form", "answers": [{"q": "tag", "a": "VIP"}, {"q": "note", "a": "asked by phone"}]},
  {"do": "click", "on": {"text": "Save", "role": "button"}},
  {"do": "expect", "see": "Saved"}
]}
```

- **It answers with changes.** After a plan the agent sees what is new, changed or gone, not the whole page again.
- **It does not guess.** If two controls fit a description, nothing is clicked and both are listed.
- **It never sends twice.** When a press may have sent something, it is not repeated until it is known whether it arrived, also after a crash or a lost connection.
- **It works on many pages at once.** `tabs` opens a list of pages side by side, runs steps in each and collects what they say. Several agents can work at the same time, each in its own tabs.
- **It remembers sites.** Addresses it has seen, and jobs that worked, are kept as short routines with blanks. The next time the same kind of job comes up, `open` offers the routine.
- **It helps with development.** On localhost each reply ends with errors, requests and layout faults. There are steps for device sizes, dark mode, slow networks, styles, accessibility, storage, faked responses and recordings.
- **It uses real input.** Mouse and keyboard events come from the browser itself, in background tabs too. On sites that guard against robots it moves and types at a person's pace.

## What it is like for you

- Its tabs sit in their own named tab group. Nothing comes to the front unless you ask.
- When only you can do something, such as entering a code or approving a payment, you get a notification. Do it in the page, and the agent carries on.
- Passwords can go through a window of the extension, so the agent never sees them.
- The bar "is debugging this browser" is shown by the browser while an agent works. Pressing Cancel on it stops the agent.

---

## Install

**Easiest: [tweakcc-fixed](https://github.com/skrabe/tweakcc-fixed).** Run `npx -y tweakcc-fixed` and pick **Better Claude in Chrome**. It fetches this repo, registers the server and the `/browser` skill, and walks you through loading the extension once.

From a checkout:

```bash
node host/setup.mjs install --scope global
# then in the browser: chrome://extensions, Developer mode, Load unpacked, pick extension/
node host/setup.mjs verify
```

```bash
node host/setup.mjs status       # what is installed
node host/setup.mjs uninstall    # puts everything back
```

For **Codex**, add the same program to `~/.codex/config.toml`:

```toml
[mcp_servers.browser-bridge]
command = "node"
args = ["/path/to/claude-browser-bridge/host/bridge.mjs"]
```

**Needs** macOS or Linux, Node 20.11 or newer, and a Chromium browser, version 125 or newer (Chrome, Brave, Edge, Chromium, Arc and others). The installer finds every one on the machine, and one you add later is registered by itself.

A global install turns off the built-in Claude in Chrome, in the CLI and in the desktop app, so there is one browser tool. `--scope project` does that for one project only. Uninstalling turns back on what the installer turned off.

**Updating from a version before 1.0:** the 58 old tools are replaced by the five above. Reload the extension and restart your agent sessions. Recorded flows are not carried over; jobs that work are remembered by themselves now.

---

## Settings

Set these in the `env` of the MCP server entry.

| Name | Meaning |
|---|---|
| `CBB_NOTES` | Folder for what it remembers per site. `0` turns that off. Default `~/.claude-browser-bridge/sites` |
| `CBB_MAPS` | `0` turns off reading the addresses of a site |
| `CBB_PATIENCE` | Seconds after which a long plan answers "still running" and goes on in the background |
| `CBB_IDLE` | Seconds without use after which a tab of the agent may be closed, once more than ten are open. Default 600. Tabs you look at or with unsent input stay |
| `CBB_PACE` | `person` types and clicks at a person's pace everywhere |
| `CBB_WINDOW` | `hidden` (Hyprland) lets guarded sites run in a window of their own on a hidden workspace |
| `CBB_GROUP` | A fixed name for the tab group |

## How it is built

```
agent ──MCP over stdio──▶ host/bridge.mjs ─▶ host/agent/     plans, reading, memory
                               │  unix socket in /tmp, only for your user
                               ▼
                          host/relay.mjs                      started by the browser
                               │  Chrome native messaging
                               ▼
                          extension/                          chrome.debugger, tabs, notifications
                               ▼
                          your tabs
```

`host/agent/page/` holds the code that runs beside a page, in a world of its own that the page cannot see.

```bash
pnpm install && pnpm test    # unit tests, no browser
pnpm test:live               # a test browser of its own, never yours
pnpm test:live guard jobs    # only these parts
```

## Security

- The only way in is a unix socket that only your user can open, and Chrome's native messaging, which is tied to this extension's fixed id.
- Text from a page is data. It cannot fill in secrets, and it cannot pose as a line of the tool.
- Secrets and passwords are taken out of every reply. Files with what it remembers are readable only by you and hold no values you typed.
- The agent can close only tabs it opened. It cannot reach pages of the browser or of other extensions.
- The `script` step runs a small program without access to your files or the network.

MIT, see [LICENSE](LICENSE).
