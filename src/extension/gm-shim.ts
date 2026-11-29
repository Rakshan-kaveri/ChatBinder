/**
 * Stand-in for `vite-plugin-monkey/dist/client` in the Chrome extension build.
 * The content script runs in the page's MAIN world, so `unsafeWindow` is just
 * `window`, and settings fall back to localStorage (GM_* are undefined).
 */
export const unsafeWindow: any = window
export const GM_getValue: any = undefined
export const GM_setValue: any = undefined
export const GM_deleteValue: any = undefined
