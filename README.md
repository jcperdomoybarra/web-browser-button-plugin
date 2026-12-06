# browser-toggle

Hermes Desktop plugin: one button that opens/closes the built-in browser,
exactly what the `Ctrl+Shift+L` shortcut does (`view.showBrowser` →
`toggleBrowserTab()`). Nothing else.

![The globe button at the bottom of the left icon rail](docs/screenshot.png)

## Why

I am trying to do everything inside the Hermes Desktop app, so having a button
for the built-in browser makes sense to me. The `Ctrl+Shift+L` keybinding works
great too; this is just the click version, and it takes almost no space (one
icon in the left rail). I hope it is useful to others.

## How it works (v2, redesigned desktop UI)

- **Where:** a globe in the left icon rail, in the plugin group (below the
  divider). It uses the public `sidebar.nav` + `routes` areas.
- **Why not the titlebar any more:** the redesigned shell keeps the old
  `titleBar.*` slots mounted but parked hidden, so v1's button became
  invisible. The chat bar's top-right tools (side-panel toggle, View menu) are
  hard-coded and take no plugin contributions.
- **The trick:** the rail only takes *page* destinations, not bare buttons. The
  globe points at a tiny page, `/browser-toggle`, that renders nothing: when it
  mounts it steps back in history to where you were and then toggles the
  browser there. You stay in your chat; the browser opens or closes.
- **Action:** `ctx.runAction('view.showBrowser')`, the app's public door for
  plugins to run a built-in action through the same handler as its shortcut.
  Older hosts without it fall back to dispatching the shortcut's chord (v1).
- **Language:** the label is the app's own translation of the action
  (`ctx.listActions()`), re-read on a language switch.
- **Look:** the rail draws the row itself, so size, hover and colors are the
  app's own. Icon: codicon `globe`.

## Files

- `desktop/plugin.js`: source of truth (plain ESM, no build step).
- `plugin.yaml`: catalog manifest.
- `docs/screenshot.png`: screenshot used in this README.
- `SHA256SUMS`: source vs deployed copy.

## Install

Copy `desktop/plugin.js` to `~/.hermes/desktop-plugins/browser-toggle/plugin.js`.
The app watches that folder and hot-loads it (fallback: Ctrl+K →
**Reload desktop plugins**).

## Verify

```bash
node --check desktop/plugin.js
sha256sum -c SHA256SUMS
cmp desktop/plugin.js ~/.hermes/desktop-plugins/browser-toggle/plugin.js
```

## Status

v2.0.0, for Hermes Desktop client v0.23.6 (redesigned UI). Click behavior
(open, close, return to the same screen, from a chat and from a page) tested
in an isolated app instance; button placement checked in the real app on
ThinkPad 2900 (Omarchy).
