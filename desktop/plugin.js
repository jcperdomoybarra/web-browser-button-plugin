/**
 * browser-toggle — Hermes Desktop plugin.
 *
 * One button that does exactly what the Ctrl/Cmd+Shift+L shortcut does: opens
 * the app's built-in browser pane, and hides it again on the next press.
 *
 * WHERE IT LIVES: a globe in the status bar (`statusBar.right`), as a plain
 * declarative StatusbarItem, so the app draws it with its own chrome and its
 * own tooltip (label + the shortcut's real keybind hint, via `actionId`). The
 * status bar exists on both shells: on the classic one it is the bottom bar;
 * on the redesigned one plugin chips sit after the chat readouts and before
 * the version pills, and move into the System popover while the bar is folded.
 * It is a real button: no navigation, no history tricks, no layout change.
 *
 * Why not elsewhere: on the redesigned shell the `titleBar.*` slots are parked
 * hidden, the chat bar's top-right tools are hard-coded, and the left rail only
 * takes page destinations (a page-based toggle there flickers on every click).
 *
 * ACTION: `ctx.runAction('view.showBrowser')` (hosts >= v0.22.0), the same
 * handler as the shortcut. Older hosts, or a refusal, fall back to dispatching
 * the shortcut's chord.
 *
 * LANGUAGE: the tooltip is the app's own translation of the action, re-read on
 * a language switch.
 */
import { Codicon, haptic } from '@hermes/plugin-sdk'
import { jsx } from 'react/jsx-runtime'

const ID = 'browser-toggle'
const ACTION_ID = 'view.showBrowser'
const FALLBACK_LABEL = 'Toggle browser'
/** After the other plugin chips, i.e. as close to the bar's right end as a plugin can go. */
const ORDER = 1000

function isMac(platform) {
  return /mac/i.test(String(platform ?? (globalThis.navigator ? navigator.platform : '')))
}

/** The shipped binding of `view.showBrowser` (mod+shift+l) as a KeyboardEventInit. */
export function browserChordEventInit(platform) {
  const mac = isMac(platform)
  return { altKey: false, code: 'KeyL', ctrlKey: !mac, key: 'l', metaKey: mac, shiftKey: true }
}

/** Press, then release, the shortcut's chord so the app runs the bound action. */
export function pressBrowserShortcut(platform) {
  const target = document.body || document.documentElement
  if (!target) return false
  const init = browserChordEventInit(platform)
  target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }))
  target.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: init.key }))
  return true
}

/** Localized label from the app's own action list; falls back to English. */
export function browserLabel(ctx) {
  try {
    const hit = ctx?.listActions?.().find(action => action.id === ACTION_ID)
    if (hit?.label && hit.label !== ACTION_ID) return hit.label
  } catch {
    /* older host: no listActions */
  }
  return FALLBACK_LABEL
}

/** Run the native browser toggle. Returns true when something was triggered. */
export function toggleBrowser(ctx) {
  if (typeof ctx?.runAction === 'function') {
    const result = ctx.runAction(ACTION_ID)
    if (result?.ok) return true
    console.warn(`[${ID}] runAction refused:`, result?.error)
  }
  return pressBrowserShortcut()
}

/** The StatusbarItem the app renders as a button. */
export function statusItem(ctx) {
  return {
    id: ID,
    actionId: ACTION_ID,
    icon: jsx(Codicon, { name: 'globe' }),
    title: browserLabel(ctx),
    onSelect: () => {
      haptic?.('tap')
      toggleBrowser(ctx)
    }
  }
}

export default {
  id: ID,
  name: 'Browser toggle',
  description: 'Globe button in the status bar that opens and hides the built-in browser (Ctrl/Cmd+Shift+L).',
  register(ctx) {
    const registerItem = () => ctx.register({ id: 'status', area: 'statusBar.right', order: ORDER, data: statusItem(ctx) })

    let dispose = registerItem()
    ctx.i18n?.onLocaleChange?.(() => {
      dispose?.()
      dispose = registerItem()
    })
  }
}
