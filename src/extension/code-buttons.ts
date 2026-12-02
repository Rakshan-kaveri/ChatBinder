/**
 * Content script (isolated world) for chatgpt.com, claude.ai,
 * gemini.google.com and chat.deepseek.com: the per-code-block download
 * buttons. Built to extension/dist/code-buttons.js.
 */
import { startCodeButtons } from '../codefiles/buttons'
import { siteForHost } from '../codefiles/sites'
import '../codefiles/buttons.css'

const site = siteForHost(location.hostname)
if (site && !(window as any).__cbCodeButtons) {
    (window as any).__cbCodeButtons = true
    startCodeButtons(site)
}
