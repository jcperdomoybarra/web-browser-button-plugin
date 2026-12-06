/**
 * browser-toggle — Hermes Desktop plugin.
 *
 * One button that does exactly what the Ctrl+Shift+L shortcut does: opens the
 * app's built-in browser pane, and hides it again on the next press.
 *
 * WHERE IT LIVES (v2, redesigned desktop UI): a globe button in the left icon
 * rail, in the plugin group below the built-in destinations. The old v1 slot
 * (`titleBar.right`) is still mounted by the new shell but parked hidden, so a
 * button there is invisible; the chat bar's top-right tools (side-panel toggle,
 * View menu) are hard-coded and take no plugin contributions.
 *
 * The rail only takes PAGE destinations (`sidebar.nav` + a `routes` page), not
 * bare action buttons, so the button points at a tiny page, `/browser-toggle`,
 * that renders nothing: the moment it mounts it steps back in history to where
 * the user was and then runs the app's own browser action there. Net effect:
 * click → the browser opens (or closes) next to the chat you were in.
 *
 * ACTION: `ctx.runAction('view.showBrowser')`, the public door the app gives
 * plugins to run a built-in action through the same handler as its keyboard
 * shortcut (`toggleBrowserTab()`). On hosts without it, falls back to
 * dispatching the shortcut's chord, which is what v1 did.
 *
 * LANGUAGE: the label is the app's own translation of the action
 * (`ctx.listActions()`), re-read on a language switch.
 */
import { haptic, host } from '@hermes/plugin-sdk'
import { useEffect } from 'react'
import { jsx } from 'react/jsx-runtime'

const ID = 'browser-toggle'
const ACTION_ID = 'view.showBrowser'
export const ROUTE = '/browser-toggle'
const FALLBACK_LABEL = 'Toggle browser'
/** Ignore a second trigger this close to the first (remounts, double clicks). */
const DEBOUNCE_MS = 400
/** How long to wait for the history step back before forcing it. */
const RETURN_TIMEOUT_MS = 300

function isMac(platform) {
  return /mac/i.test(String(platform ?? (globalThis.navigator ? navigator.platform : '')))
}

/** The shipped binding of `view.showBrowser` as a KeyboardEventInit (fallback path). */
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

/** The route the main window shows now (HashRouter: it lives in location.hash). */
export function currentRoute(hash = globalThis.location?.hash ?? '') {
  return String(hash).replace(/^#/, '').split('?')[0] || '/'
}

let lastRun = 0

function claimRun() {
  const now = Date.now()
  if (now - lastRun < DEBOUNCE_MS) return false
  lastRun = now
  return true
}

/** Step back to where the user was, then toggle the browser there. */
function returnAndToggle(ctx) {
  if (!claimRun()) return
  haptic?.('tap')

  let done = false
  const fire = () => {
    if (done) return
    done = true
    window.removeEventListener('popstate', fire)
    window.removeEventListener('hashchange', fire)
    // One frame so the router has re-laid out the chat before the pane opens.
    requestAnimationFrame(() => toggleBrowser(ctx))
  }

  window.addEventListener('popstate', fire)
  window.addEventListener('hashchange', fire)

  if (window.history.length > 1) window.history.back()

  setTimeout(() => {
    // No history to go back to (or the step did not land): go home instead.
    if (currentRoute() === ROUTE) host.navigate('/')
    fire()
  }, RETURN_TIMEOUT_MS)
}

function BrowserTogglePage({ ctx }) {
  useEffect(() => {
    if (currentRoute() === ROUTE) {
      returnAndToggle(ctx)
    } else if (claimRun()) {
      // Opened through "Open in split": the main route is untouched, just toggle.
      toggleBrowser(ctx)
    }
  }, [])

  return null
}

export default {
  id: ID,
  name: 'Browser toggle',
  description: 'Globe button in the left rail that opens and hides the built-in browser (Ctrl+Shift+L).',
  register(ctx) {
    ctx.register({
      id: 'page',
      area: 'routes',
      data: { path: ROUTE },
      render: () => jsx(BrowserTogglePage, { ctx })
    })

    const registerNav = () =>
      ctx.register({
        id: 'nav',
        area: 'sidebar.nav',
        order: 1000,
        data: { codicon: 'globe', label: browserLabel(ctx), path: ROUTE }
      })

    let disposeNav = registerNav()
    ctx.i18n?.onLocaleChange?.(() => {
      disposeNav?.()
      disposeNav = registerNav()
    })
  }
}
