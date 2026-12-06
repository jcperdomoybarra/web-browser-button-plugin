# browser-toggle

Hermes Desktop plugin: one button that opens/closes the built-in browser,
exactly what the `Ctrl+Shift+L` shortcut does (`Cmd+Shift+L` on macOS;
`view.showBrowser` → `toggleBrowserTab()`). Nothing else.

![The globe button at the bottom of the left icon rail (redesigned shell)](docs/screenshot.png)

## Why

I am trying to do everything inside the Hermes Desktop app, so having a button
for the built-in browser makes sense to me. The shortcut works great too; this
is just the click version, and it takes almost no space (one icon). I hope it
is useful to others.

## Where the button is

The app has two shells, and on newer builds users can switch between them in
Settings. The plugin follows the active one live (the app mirrors it on
`<html data-shell="portal">`):

| Shell | Hermes versions | Where the globe is |
|---|---|---|
| Classic | every release up to v0.23.6, and "classic" on newer builds | Titlebar, top right, next to Settings / Layout / HUD mode (same as v1) |
| Redesigned ("portal") | newer builds with the redesign on (not in a tagged release yet as of v0.23.6) | Left icon rail, plugin group below the divider |

Why two places: the redesigned shell keeps the `titleBar.*` slots mounted but
parked hidden, so a titlebar button is invisible there. The chat bar's top-right
tools (side-panel toggle, View menu) are hard-coded and take no plugin
contributions. The left rail is the only visible place a plugin can add an
entry through the SDK, so the globe moves there, and only there.

## How it works

- **Classic shell:** `titleBar.right` button. The click runs the action
  directly.
- **Redesigned shell:** the rail only takes *page* destinations (`sidebar.nav`
  + `routes`), not action buttons. The globe points at a tiny page,
  `/browser-toggle`, that renders nothing: when it mounts it steps back in
  history to where you were and then toggles the browser there. You stay where
  you were; the browser opens or closes.
- **Known cost (redesigned shell only):** for a fraction of a second the app
  switches to its page layout and back, so each click shows a short flicker.
  Scroll position and other on-screen state of the current page reset; drafts
  and running chats are not affected. Removing it needs an action-type rail
  entry in the SDK.
- **Double clicks:** each click counts. A remount of the same navigation is
  ignored by identity (a step back still in flight), not by a timer, so a fast
  second click toggles again instead of being lost.
- **Action:** `ctx.runAction('view.showBrowser')` (Hermes v0.22.0+), the same
  handler as the shortcut. Older hosts, or a refusal, fall back to dispatching
  the shortcut's chord.
- **Language:** labels are the app's own translation of the action, re-read on
  a language switch.
- **Look:** icon codicon `globe`; size, hover and colors are the app's own.

## Files

- `desktop/plugin.js`: source of truth (plain ESM, no build step).
- `plugin.yaml`: catalog manifest.
- `docs/screenshot.png`: screenshot used in this README (redesigned shell).
- `SHA256SUMS`: source vs deployed copy.

## Install

`hermes plugins install browser-toggle`, or copy `desktop/plugin.js` to
`~/.hermes/desktop-plugins/browser-toggle/plugin.js`. The app watches that
folder and hot-loads it (fallback: Ctrl/Cmd+K → **Reload desktop plugins**).

## Verify

```bash
node --check desktop/plugin.js
sha256sum -c SHA256SUMS
cmp desktop/plugin.js ~/.hermes/desktop-plugins/browser-toggle/plugin.js
```

## Status

v2.0.1. Requires Hermes v0.21.6 or newer (same floor as v1). Tested by
clicking through CDP in an isolated packaged build (client v0.23.6+354,
redesign on and `?shell=classic`): open and close, return to the same page,
double and triple clicks at 80–250 ms, rail row following a live shell switch,
and the classic titlebar button producing the same pane change as the real
shortcut. Rail placement checked in the real app on ThinkPad 2900 (Omarchy).
