/**
 * browser-toggle — Hermes Desktop plugin.
 *
 * One button that does exactly what the Ctrl/Cmd+Shift+L shortcut does: opens
 * the app's built-in browser pane, and hides it again on the next press.
 *
 * WHERE IT LIVES depends on the shell the window runs (users can switch it in
 * Settings, so this is followed live through `<html data-shell="portal">`,
 * which the app mirrors from its shell store before the first render):
 *
 * - Classic shell (every release up to v0.23.6, and the "classic" choice on
 *   newer builds): a globe in the `titleBar.right` slot, inside the main right
 *   cluster next to Settings / Layout / HUD mode, exactly like v1.
 * - Redesigned (portal) shell: that slot is mounted but parked hidden, and the
 *   chat bar's top-right tools are hard-coded, so the globe goes to the left
 *   icon rail instead (`sidebar.nav` + a `routes` page). The rail only takes
 *   PAGE destinations, so the row points at `/browser-toggle`, an empty page
 *   that steps back in history to where the user was and toggles the browser
 *   there. Cost, disclosed in the README: a short layout flicker per click.
 *
 * ACTION: `ctx.runAction('view.showBrowser')` (hosts >= v0.22.0), the same
 * handler as the shortcut. Older hosts, or a refusal, fall back to dispatching
 * the shortcut's chord.
 *
 * LANGUAGE: labels are the app's own translation of the action, re-read on a
 * language switch.
 */
import { Button, Codicon, Tip, haptic, host, useI18n } from '@hermes/plugin-sdk'
import { useEffect, useSyncExternalStore } from 'react'
import { jsx } from 'react/jsx-runtime'

const ID = 'browser-toggle'
const ACTION_ID = 'view.showBrowser'
export const ROUTE = '/browser-toggle'
const FALLBACK_LABEL = 'Toggle browser'
/** How long to wait for the history step back before going home instead. */
const RETURN_TIMEOUT_MS = 300
/** "Open in split" branch only: ignore a remount this close to the last run. */
const SPLIT_DEDUPE_MS = 400

function isMac(platform) {
  return /mac/i.test(String(platform ?? (globalThis.navigator ? navigator.platform : '')))
}

/** The shipped binding of `view.showBrowser` (mod+shift+l) as a KeyboardEventInit. */
export function browserChordEventInit(platform) {
  const mac = isMac(platform)
  return { altKey: false, code: 'KeyL', ctrlKey: !mac, key: 'l', metaKey: mac, shiftKey: true }
}

/** Shortcut hint shown next to the tooltip label (display only). */
export function browserHint(platform) {
  return isMac(platform) ? '⌘⇧L' : 'Ctrl+Shift+L'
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

// ── shell detection ─────────────────────────────────────────────────────────

/** True while this window renders the redesigned (portal) shell. */
export function isPortalShell(root = globalThis.document?.documentElement) {
  return root?.getAttribute?.('data-shell') === 'portal'
}

/** Call `onChange` whenever the window switches shell. Returns the teardown. */
export function watchShell(onChange, root = globalThis.document?.documentElement) {
  if (!root || typeof MutationObserver !== 'function') return () => {}
  const observer = new MutationObserver(() => onChange())
  observer.observe(root, { attributeFilter: ['data-shell'], attributes: true })
  return () => observer.disconnect()
}

function usePortalShell() {
  return useSyncExternalStore(watchShell, () => isPortalShell(), () => false)
}

// ── portal shell: the rail page ─────────────────────────────────────────────

/** A step back we started and whose landing we have not seen yet. While it is
 *  in flight, another mount of the page is the SAME navigation (a remount), not
 *  a new click: a new click needs the user back on a real page first, and that
 *  landing is what clears this. Identity, not a clock (no lost double clicks). */
let backInFlight = false
let lastSplitRun = 0

/** Step back to where the user was, then toggle the browser there. */
export function returnAndToggle(ctx) {
  if (backInFlight) return
  backInFlight = true
  haptic?.('tap')

  let done = false
  let timer = 0
  const fire = () => {
    if (done) return
    done = true
    backInFlight = false
    clearTimeout(timer)
    window.removeEventListener('popstate', fire)
    window.removeEventListener('hashchange', fire)
    // One frame so the router has re-laid out the page before the pane opens.
    requestAnimationFrame(() => toggleBrowser(ctx))
  }

  window.addEventListener('popstate', fire)
  window.addEventListener('hashchange', fire)

  // This run's own fallback: it only acts if THIS step back never landed, so a
  // stale timer can never move a later click's page.
  timer = setTimeout(() => {
    if (done) return
    if (currentRoute() === ROUTE) host.navigate('/')
    fire()
  }, RETURN_TIMEOUT_MS)

  if (window.history.length > 1) window.history.back()
}

function BrowserTogglePage({ ctx }) {
  useEffect(() => {
    if (currentRoute() === ROUTE) {
      returnAndToggle(ctx)
      return
    }
    // Opened through "Open in split": the main route is untouched, just toggle.
    const now = Date.now()
    if (now - lastSplitRun < SPLIT_DEDUPE_MS) return
    lastSplitRun = now
    toggleBrowser(ctx)
  }, [])

  return null
}

// ── classic shell: the titlebar button (v1) ─────────────────────────────────

function TitlebarButton({ ctx }) {
  const portal = usePortalShell()
  const { t } = useI18n()
  if (portal) return null

  const label = t?.keybinds?.actions?.[ACTION_ID] ?? browserLabel(ctx)
  const tip = jsx('span', {
    children: [label, jsx('span', { className: 'ms-2 opacity-55', children: browserHint() }, 'hint')]
  })

  return jsx(Tip, {
    label: tip,
    placement: 'toolbar',
    children: jsx(Button, {
      'aria-label': label,
      className:
        'text-muted-foreground/85 hover:bg-(--ui-control-hover-background) hover:text-foreground bg-transparent select-none',
      onClick: () => {
        haptic?.('tap')
        toggleBrowser(ctx)
      },
      onPointerDown: event => event.stopPropagation(),
      size: 'icon-titlebar',
      type: 'button',
      variant: 'ghost',
      children: jsx(Codicon, { name: 'globe' })
    })
  })
}

export default {
  id: ID,
  name: 'Browser toggle',
  description:
    'Globe button that opens and hides the built-in browser (Ctrl/Cmd+Shift+L): in the titlebar on the classic shell, in the left icon rail on the redesigned one.',
  register(ctx) {
    ctx.register({ id: ID, area: 'titleBar.right', order: 100, render: () => jsx(TitlebarButton, { ctx }) })

    ctx.register({
      id: 'page',
      area: 'routes',
      data: { path: ROUTE },
      render: () => jsx(BrowserTogglePage, { ctx })
    })

    // The rail row exists only while the redesigned shell is on; on the classic
    // shell the same contribution would show up as an extra sidebar row.
    let disposeNav = null
    const registerNav = () =>
      ctx.register({
        id: 'nav',
        area: 'sidebar.nav',
        order: 1000,
        data: { codicon: 'globe', label: browserLabel(ctx), path: ROUTE }
      })
    const syncNav = (relabel = false) => {
      const want = isPortalShell()
      if (disposeNav && (!want || relabel)) {
        disposeNav()
        disposeNav = null
      }
      if (want && !disposeNav) disposeNav = registerNav()
    }

    syncNav()
    const stopWatching = watchShell(() => syncNav())
    ctx.i18n?.onLocaleChange?.(() => syncNav(true))
    ctx.onDispose?.(() => {
      stopWatching()
      disposeNav?.()
    })
  }
}
