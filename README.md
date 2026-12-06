# browser-toggle

Hermes Desktop plugin: one button that opens/closes the built-in browser,
exactly what the `Ctrl+Shift+L` shortcut does (`Cmd+Shift+L` on macOS;
`view.showBrowser` → `toggleBrowserTab()`). Nothing else.

![The globe button in the status bar, next to the version pills](docs/screenshot.png)

## Why

I am trying to do everything inside the Hermes Desktop app, so having a button
for the built-in browser makes sense to me. The shortcut works great too; this
is just the click version, and it takes almost no space (one icon). I hope it
is useful to others.

## Where the button is

In the status bar (`statusBar.right`), on both shells:

- **Redesigned shell:** in the bottom-right bar, after the other plugin chips
  and before the client/backend version pills. While the bar is folded, the
  app moves it into the System popover, like any other plugin chip.
- **Classic shell:** in the bottom status bar, right side.

It is a declarative `StatusbarItem` (`icon`, `title`, `actionId`, `onSelect`),
so the app draws it with its own chrome, and its tooltip shows the label plus
the shortcut's real keybind (even if the user rebinds it).

### Why the status bar

- v1 sat in `titleBar.right`. The redesigned shell keeps the `titleBar.*`
  slots mounted but parked hidden, so a titlebar button is invisible there.
- The chat bar's top-right tools (side-panel toggle, View menu) are hard-coded
  and take no plugin contributions.
- The left icon rail only takes page destinations. A toggle there needs a
  navigate-and-step-back page, which remounts the current page and flickers on
  every click (that was v2.0.0/2.0.1, never released in the catalog).
- The status bar takes real action buttons on every version since v0.21.6, so
  the click runs the action and nothing else: no navigation, no layout change.

## How it works

- **Action:** `ctx.runAction('view.showBrowser')` (Hermes v0.22.0+), the same
  handler as the shortcut. Older hosts, or a refusal, fall back to dispatching
  the shortcut's chord.
- **Language:** the tooltip is the app's own translation of the action,
  re-read on a language switch.
- **Look:** icon codicon `globe` (the redesigned shell draws its pixel twin);
  size, hover and colors are the app's own.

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

v2.1.0. Requires Hermes v0.21.6 or newer (same floor as v1). Tested by
clicking through CDP in an isolated packaged build (client v0.23.6+354), with
the redesign on and with `?shell=classic`: the button sits in the status bar,
opens and closes the browser, and a double click 120 ms apart toggles twice.
The route never changes and the main area keeps its width during the clicks
(no flicker). Placement checked in the real app on ThinkPad 2900 (Omarchy).
