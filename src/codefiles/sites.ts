/**
 * Where the code blocks of AI replies sit on each chat site, and how to tell
 * whether the reply that holds a block is still being written.
 *
 * Selectors note their date, as with the ChatGPT selectors in src/main.tsx.
 * Sites change their markup without notice, so every lookup has a generic
 * fallback (any `pre` with a Copy button nearby).
 */

export interface CodeSite {
    id: 'chatgpt' | 'claude' | 'gemini' | 'deepseek'
    /** Containers of code blocks that belong to AI replies */
    blocks: (root: ParentNode) => Element[]
    /** The element whose text is exactly the code */
    code: (block: Element) => Element | null
    /** The exact code when the site keeps it somewhere better than the text (optional) */
    text?: (block: Element) => string | null
    /** Language label the site shows for the block */
    label: (block: Element) => string
    /** The site's own Copy control for the block, if any */
    copy: (block: Element) => Element | null
    /** The reply that holds the block */
    reply: (block: Element) => Element | null
    /** True while that reply is still streaming */
    pending: (reply: Element) => boolean
    /** The site's own download control for the block; when present we add no button (optional) */
    nativeDownload?: (block: Element) => Element | null
}

const COPY_LABEL = /^(copy|copy code|copy to clipboard|复制|複製|copiar|copier|kopieren|コピー|복사)$/i

function visibleText(el: Element): string {
    return (el.textContent ?? '').replace(/\s+/g, ' ').trim()
}

/** The Copy button inside `scope`, found by its label rather than by class. */
export function findCopyControl(scope: Element): Element | null {
    const controls = scope.querySelectorAll('button, [role="button"]')
    for (const c of Array.from(controls)) {
        if (c.closest('.cb-code-dl')) continue
        const label = c.getAttribute('aria-label') || c.getAttribute('title') || c.getAttribute('data-tooltip') || visibleText(c)
        if (COPY_LABEL.test(label.trim()) || /^copy\b/i.test(label.trim())) return c
    }
    // ChatGPT marks its code block copy button (Added 2026-12-02)
    return scope.querySelector('[data-markdown-copy="code-block"] button')
}

function languageClass(el: Element | null): string {
    const cls = el?.getAttribute('class') ?? ''
    return /(?:^|\s)(?:language|lang)-([\w+#.-]+)/.exec(cls)?.[1] ?? ''
}

function inEditor(el: Element) {
    return !!el.closest('[contenteditable="true"], textarea, .cb-code-dl')
}

function stopButtonShown(): boolean {
    return !!document.querySelector('[data-testid="stop-button"], button[aria-label="Stop streaming" i], button[aria-label="Stop response" i], button[aria-label^="Stop generating" i]')
}

// ── ChatGPT ────────────────────────────────────────────────────────────────
// Two layouts live side by side (A/B tests):
// - Added 2026-12-02: code blocks are [data-code-block="true"] with a header
//   (language text, "Copy code" button) and a <pre>; replies are
//   [data-chatgpt-assistant-response]; each turn has data-talvt-turn-state,
//   "complete" once the reply is done.
// - Older: <pre> inside [data-message-author-role="assistant"].

const CHATGPT_REPLY = '[data-chatgpt-assistant-response], [data-message-author-role="assistant"]'
const CHATGPT_BLOCK = '[data-code-block="true"]'

function chatgptReply(block: Element): Element | null {
    return block.closest(CHATGPT_REPLY)
}

const chatgpt: CodeSite = {
    id: 'chatgpt',
    blocks: (root) => {
        const modern = Array.from(root.querySelectorAll(CHATGPT_BLOCK))
        const legacy = Array.from(root.querySelectorAll('pre')).filter(pre => !pre.closest(CHATGPT_BLOCK) && !pre.parentElement?.closest('pre'))
        return [...modern, ...legacy].filter(b => !inEditor(b) && !!chatgptReply(b) && !b.closest('[data-message-author-role="user"]'))
    },
    // Runnable blocks (e.g. Python with "Run code") use a CodeMirror editor, no <pre>
    code: block => block.querySelector('pre code') ?? block.querySelector('pre') ?? block.querySelector('.cm-content') ?? block.querySelector('code') ?? (block.tagName === 'PRE' ? block : null),
    // The wrapper holds exactly what ChatGPT's own Copy button copies (Added 2026-12-02)
    text: (block) => {
        const copied = block.closest('[data-chatgpt-copy-code]')?.getAttribute('data-chatgpt-copy-code')
        if (copied != null && block.closest('[data-chatgpt-copy-code]')?.querySelectorAll(CHATGPT_BLOCK).length === 1) return copied
        const cm = block.querySelector('.cm-content')
        if (cm && !block.querySelector('pre')) return Array.from(cm.querySelectorAll('.cm-line'), l => l.textContent ?? '').join('\n')
        return null
    },
    label: (block) => {
        const fromClass = languageClass(block.querySelector('code'))
        if (fromClass) return fromClass
        const fromAttr = block.getAttribute('data-language') || block.querySelector('[data-language]')?.getAttribute('data-language')
        if (fromAttr) return fromAttr
        // Header: the first short text outside the code, e.g. "Java"
        const pre = block.querySelector('pre') ?? block.querySelector('.cm-editor') ?? block.querySelector('code')
        for (const el of Array.from(block.querySelectorAll('div, span'))) {
            if (pre && (el.contains(pre) || pre.contains(el))) continue
            if (el.children.length || el.closest('button, .cb-code-dl')) continue
            const t = visibleText(el)
            if (t && t.length < 30 && !COPY_LABEL.test(t) && !/^(edit|run|download|copy|preview)/i.test(t)) return t
        }
        return ''
    },
    copy: block => findCopyControl(block),
    reply: block => chatgptReply(block),
    pending: (reply) => {
        const turn = reply.closest('[data-talvt-turn-state]')
        if (turn) return turn.getAttribute('data-talvt-turn-state') !== 'complete'
        const all = document.querySelectorAll(CHATGPT_REPLY)
        return !!document.querySelector('[data-testid="stop-button"]') && reply === all[all.length - 1]
    },
}

// ── Claude ─────────────────────────────────────────────────────────────────
// Code blocks are role="group" with aria-label "<lang> code" and a
// "Copy to clipboard" button (Added 2026-12-02). Replies sit in <article>.

const CLAUDE_GROUP = '[role="group"][aria-label$=" code" i]'

const claude: CodeSite = {
    id: 'claude',
    blocks: (root) => {
        const groups = Array.from(root.querySelectorAll(CLAUDE_GROUP))
        const loose = Array.from(root.querySelectorAll('pre'))
            .filter(pre => !pre.closest(CLAUDE_GROUP) && !pre.parentElement?.closest('pre'))
        return [...groups, ...loose].filter(el => !inEditor(el) && !el.closest('[data-testid="user-message"]'))
    },
    code: block => block.querySelector('pre code') ?? block.querySelector('code') ?? block.querySelector('pre') ?? (block.tagName === 'PRE' ? block : null),
    label: (block) => {
        const aria = block.getAttribute('aria-label') ?? ''
        const m = /^(.*)\scode$/i.exec(aria.trim())
        if (m && m[1].trim()) return m[1].trim()
        return languageClass(block.querySelector('code'))
    },
    copy: block => findCopyControl(block),
    reply: block => block.closest('[data-is-streaming], article') ?? block.parentElement,
    pending: (reply) => {
        if (reply.matches('[data-is-streaming="true"]') || reply.querySelector('[data-is-streaming="true"]')) return true
        const articles = document.querySelectorAll('article')
        return stopButtonShown() && articles.length > 0 && reply === articles[articles.length - 1]
    },
}

// ── Gemini ─────────────────────────────────────────────────────────────────

const gemini: CodeSite = {
    id: 'gemini',
    blocks: root => Array.from(root.querySelectorAll('model-response code-block, model-response .code-block'))
        .filter(el => !el.parentElement?.closest('code-block, .code-block') && !inEditor(el)),
    code: block => block.querySelector('code') ?? block.querySelector('pre'),
    label: (block) => {
        const deco = block.querySelector('.code-block-decoration')
        const span = deco?.querySelector('span')
        const t = span ? visibleText(span) : ''
        return t || languageClass(block.querySelector('code'))
    },
    copy: block => block.querySelector('.copy-button button, copy-button button, button.copy-button, button[aria-label*="Copy" i]') ?? findCopyControl(block),
    reply: block => block.closest('model-response'),
    // Gemini has its own "Download code" button (Added 2026-12-02)
    nativeDownload: block => block.querySelector('.download-button button, button[aria-label="Download code" i]'),
    pending: (reply) => {
        const footer = reply.querySelector('.response-footer')
        return footer ? !footer.classList.contains('complete') : false
    },
}

// ── DeepSeek ───────────────────────────────────────────────────────────────
// `.md-code-block` with a banner holding the language and Copy / Download
// buttons (div role="button"); messages live in a virtual list whose items
// carry data-virtual-list-item-key (Added 2026-12-02).

const deepseek: CodeSite = {
    id: 'deepseek',
    blocks: root => Array.from(root.querySelectorAll('.ds-markdown .md-code-block'))
        .filter(el => !inEditor(el)),
    code: block => block.querySelector('pre'),
    label: (block) => {
        const banner = block.querySelector('.md-code-block-banner, .md-code-block-banner-wrap')
        if (banner) {
            for (const span of Array.from(banner.querySelectorAll('span'))) {
                if (span.closest('[role="button"], button')) continue
                const t = visibleText(span)
                if (t && t.length < 30) return t
            }
        }
        return languageClass(block.querySelector('pre, code'))
    },
    copy: (block) => {
        const banner = block.querySelector('.md-code-block-banner, .md-code-block-banner-wrap') ?? block
        return findCopyControl(banner) ?? banner.querySelector('[role="button"]')
    },
    reply: block => block.closest('.ds-message'),
    // DeepSeek has its own "Download" button in the banner (Added 2026-12-02)
    nativeDownload: (block) => {
        const banner = block.querySelector('.md-code-block-banner, .md-code-block-banner-wrap')
        if (!banner) return null
        return Array.from(banner.querySelectorAll('[role="button"], button')).find((b) => {
            if (b.classList.contains('cb-code-dl')) return false
            const label = (b.getAttribute('aria-label') || b.textContent || '').trim()
            return /^(download|下载|下載)$/i.test(label)
        }) ?? null
    },
    pending: (reply) => {
        const item = reply.closest('[data-virtual-list-item-key]') ?? reply.parentElement
        if (!item) return false
        const items = item.parentElement?.children
        const isLast = !items || items[items.length - 1] === item
        if (!isLast) return false
        // A finished reply gets an action bar (copy, regenerate, …) next to it
        const bars = Array.from(item.children).filter(c => c !== reply && c.querySelectorAll('[role="button"], button').length >= 2)
        return bars.length === 0
    },
}

export function siteForHost(host: string): CodeSite | null {
    if (host === 'chatgpt.com' || host === 'chat.openai.com') return chatgpt
    if (host === 'claude.ai') return claude
    if (host === 'gemini.google.com') return gemini
    if (host === 'chat.deepseek.com') return deepseek
    return null
}

export const SITES = { chatgpt, claude, gemini, deepseek }

/**
 * Text the reply puts right before the block, when it may name the file:
 * a heading or short paragraph such as "`server.js`" or "**File:** app.py".
 */
export function nearbyName(block: Element, reply: Element | null): string {
    let el: Element | null = block
    for (let i = 0; i < 4 && el && el !== reply; i++) {
        const prev: Element | null = el.previousElementSibling
        if (prev) {
            if (!/^(P|H[1-6]|DIV|SPAN|STRONG|B|CODE)$/.test(prev.tagName)) return ''
            const t = (prev.textContent ?? '').trim()
            return t.length <= 120 ? t : ''
        }
        el = el.parentElement
    }
    return ''
}

/** The exact code of a block: what the site stores, else the code element's text. */
export function blockText(site: CodeSite, block: Element): string {
    const stored = site.text?.(block)
    if (stored != null) return stored
    const el = site.code(block)
    return el ? codeText(el) : ''
}

/**
 * The exact code: the element's text without line numbers or buttons that
 * a site adds inside the code element.
 */
export function codeText(el: Element): string {
    const strip = el.querySelectorAll('.line-number, .linenumber, .react-syntax-highlighter-line-number, .hljs-ln-numbers, button, [role="button"], .cb-code-dl')
    if (!strip.length) return el.textContent ?? ''
    const clone = el.cloneNode(true) as Element
    clone.querySelectorAll('.line-number, .linenumber, .react-syntax-highlighter-line-number, .hljs-ln-numbers, button, [role="button"], .cb-code-dl').forEach(n => n.remove())
    return clone.textContent ?? ''
}
