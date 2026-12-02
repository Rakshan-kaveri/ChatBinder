/**
 * Adds a "Download .py" (".java", ".c" …) button beside the Copy button of
 * every code block in an AI reply. One click saves that block, and only that
 * block, as a source file. Buttons stay disabled while the reply streams.
 *
 * Runs as an isolated-world content script. Builds every element with DOM
 * APIs (Gemini enforces Trusted Types).
 */
import { describeReplyBlocks, fileContent } from './codeFiles'
import { blockText, nearbyName } from './sites'
import type { CodeFile } from './codeFiles'
import type { CodeSite } from './sites'

const BTN_CLASS = 'cb-code-dl'
const BAR_CLASS = 'cb-code-bar'
const SVG_NS = 'http://www.w3.org/2000/svg'

interface Entry {
    button: HTMLButtonElement
    label: HTMLSpanElement
    file: CodeFile | null
}

const entries = new WeakMap<Element, Entry>()

/**
 * Marks our buttons so that a second copy of ChatBinder in the same browser
 * (a test build next to the store version, say) leaves those blocks alone.
 */
const OWNER = `${(globalThis as any).chrome?.runtime?.id ?? 'page'}:${Math.random().toString(36).slice(2, 8)}`

/** True when another copy of ChatBinder already put a button on this block. */
function ownedByOther(block: Element, entry: Entry | undefined): boolean {
    for (const b of Array.from(block.querySelectorAll(`.${BTN_CLASS}`))) {
        if (b !== entry?.button && (b as HTMLElement).dataset.cbOwner !== OWNER) return true
    }
    const bar = block.previousElementSibling
    if (bar?.classList.contains(BAR_CLASS)) {
        for (const b of Array.from(bar.querySelectorAll(`.${BTN_CLASS}`))) {
            if (b !== entry?.button && (b as HTMLElement).dataset.cbOwner !== OWNER) return true
        }
    }
    return false
}

function downloadIcon(): SVGSVGElement {
    const svg = document.createElementNS(SVG_NS, 'svg')
    svg.setAttribute('viewBox', '0 0 16 16')
    svg.setAttribute('width', '14')
    svg.setAttribute('height', '14')
    svg.setAttribute('aria-hidden', 'true')
    svg.setAttribute('fill', 'none')
    svg.setAttribute('stroke', 'currentColor')
    svg.setAttribute('stroke-width', '1.6')
    svg.setAttribute('stroke-linecap', 'round')
    svg.setAttribute('stroke-linejoin', 'round')
    const path = document.createElementNS(SVG_NS, 'path')
    path.setAttribute('d', 'M8 2.5v7.5M5 7l3 3 3-3M3 13h10')
    svg.append(path)
    return svg
}

export function saveFile(name: string, text: string) {
    const blob = new Blob([text], { type: 'application/octet-stream' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.style.display = 'none'
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/** Blocks of one reply, in page order, with the names they download as. */
export function filesForReply(site: CodeSite, reply: Element | null, block: Element): { blocks: Element[], files: CodeFile[] } {
    const blocks = reply ? site.blocks(reply) : [block]
    if (!blocks.includes(block)) blocks.push(block)
    const files = describeReplyBlocks(blocks.map(b => ({
        code: blockText(site, b),
        label: site.label(b),
        nearbyName: nearbyName(b, reply),
    })))
    return { blocks, files }
}

function onClick(site: CodeSite, block: Element, entry: Entry, event: MouseEvent) {
    event.preventDefault()
    event.stopPropagation()
    if (entry.button.disabled) return
    const text = blockText(site, block)
    if (!text.trim()) return
    // Work the name out again from the reply as it is now
    const reply = site.reply(block)
    const { blocks, files } = filesForReply(site, reply, block)
    const file = files[blocks.indexOf(block)]
    saveFile(file.name, fileContent(text))
    entry.label.textContent = 'Saved'
    entry.button.title = `Saved ${file.name}`
    setTimeout(() => {
        if (entry.file) entry.label.textContent = entry.file.buttonLabel
    }, 1400)
}

function makeButton(site: CodeSite, block: Element): Entry {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = BTN_CLASS
    button.dataset.site = site.id
    button.dataset.cbOwner = OWNER
    const label = document.createElement('span')
    button.append(downloadIcon(), label)
    const entry: Entry = { button, label, file: null }
    button.addEventListener('click', e => onClick(site, block, entry, e))
    // Keep clicks from reaching the site's own handlers (e.g. opening a preview)
    button.addEventListener('pointerdown', e => e.stopPropagation())
    return entry
}

function isPositioned(el: Element) {
    const pos = getComputedStyle(el).position
    return pos === 'absolute' || pos === 'fixed'
}

/**
 * The element to put our button next to: the Copy control, or the wrapper
 * that holds only it (Gemini wraps each icon button in <gem-icon-button>).
 */
function copyAnchor(copy: Element, block: Element): Element {
    let anchor = copy
    for (let i = 0; i < 3; i++) {
        const parent: Element | null = anchor.parentElement
        if (!parent || parent === block || !block.contains(parent)) break
        const others = Array.from(parent.children).filter(c => c !== anchor && !c.classList.contains(BTN_CLASS))
        if (others.length) break
        anchor = parent
    }
    return anchor
}

/** Puts the button beside the Copy control, or in a small header of its own. */
function place(site: CodeSite, block: Element, entry: Entry) {
    const { button } = entry
    const copy = site.copy(block)
    if (copy && copy.parentElement && block.contains(copy)) {
        const anchor = copyAnchor(copy, block)
        const host = anchor.parentElement!
        if (isPositioned(anchor)) {
            // A floating Copy button: float ours just left of it
            if (button.parentElement !== host || button.nextElementSibling !== anchor) host.insertBefore(button, anchor)
            button.classList.add('cb-code-dl-float')
            const style = getComputedStyle(anchor)
            button.style.top = style.top
            const right = Number.parseFloat(style.right)
            button.style.right = `${(Number.isFinite(right) ? right : 0) + (anchor as HTMLElement).offsetWidth + 6}px`
            return
        }
        button.classList.remove('cb-code-dl-float')
        button.style.top = ''
        button.style.right = ''
        if (anchor.nextElementSibling !== button) anchor.after(button)
        return
    }
    // No Copy control: add a header bar above the code
    let bar = block.querySelector(`:scope > .${BAR_CLASS}`) ?? (block.previousElementSibling?.classList.contains(BAR_CLASS) ? block.previousElementSibling : null)
    if (!bar) {
        bar = document.createElement('div')
        bar.className = BAR_CLASS
        if (block.tagName === 'PRE') block.before(bar)
        else block.prepend(bar)
    }
    if (button.parentElement !== bar) bar.append(button)
}

function update(site: CodeSite, block: Element, file: CodeFile, pending: boolean) {
    let entry = entries.get(block)
    // The site offers its own download for this block: add nothing
    if (site.nativeDownload?.(block) || ownedByOther(block, entry)) {
        entry?.button.remove()
        return
    }
    if (!entry) {
        entry = makeButton(site, block)
        entries.set(block, entry)
    }
    const inOwnBar = !!entry.button.parentElement?.classList.contains(BAR_CLASS)
    const misplaced = !entry.button.isConnected || (!block.contains(entry.button) && !inOwnBar)
    // Floating buttons follow the Copy button, so place them on every pass
    if (misplaced || entry.button.classList.contains('cb-code-dl-float')) place(site, block, entry)
    const changed = !entry.file || entry.file.name !== file.name || entry.button.disabled !== pending
    entry.file = file
    if (!changed) return
    entry.button.disabled = pending
    entry.button.setAttribute('aria-disabled', pending ? 'true' : 'false')
    if (entry.label.textContent !== 'Saved') entry.label.textContent = file.buttonLabel
    entry.button.title = pending ? 'Available when the reply finishes' : `Download this code as ${file.name}`
    entry.button.setAttribute('aria-label', pending ? `${file.buttonLabel} (available when the reply finishes)` : `Download this code block as ${file.name}`)
}

/** One pass over the page: add missing buttons, refresh names and states. */
export function scanPage(site: CodeSite, root: ParentNode = document) {
    const blocks = site.blocks(root)
    const byReply = new Map<Element | null, Element[]>()
    for (const b of blocks) {
        const r = site.reply(b)
        const list = byReply.get(r)
        if (list) list.push(b)
        else byReply.set(r, [b])
    }
    for (const [reply, list] of byReply) {
        const pending = reply ? site.pending(reply) : false
        const files = describeReplyBlocks(list.map(b => ({ code: blockText(site, b), label: site.label(b), nearbyName: nearbyName(b, reply) })))
        list.forEach((b, i) => {
            if (!site.code(b) && site.text?.(b) == null) return
            update(site, b, files[i], pending)
        })
    }
}

/** Watches the page (chat switches, streaming replies) and keeps buttons in place. */
export function startCodeButtons(site: CodeSite) {
    let timer: ReturnType<typeof setTimeout> | null = null
    let running = false
    let warned = false
    const run = () => {
        timer = null
        if (running) return
        running = true
        try {
            scanPage(site)
        }
        catch (e) {
            // Report once; the page keeps changing and the scan repeats
            if (!warned) console.warn('[ChatBinder] code buttons:', e)
            warned = true
        }
        finally {
            running = false
        }
    }
    const schedule = () => {
        if (!timer) timer = setTimeout(run, 350)
    }
    const observer = new MutationObserver((records) => {
        // Ignore changes we make ourselves
        if (records.every(r => (r.target as Element).closest?.(`.${BTN_CLASS}, .${BAR_CLASS}`))) return
        schedule()
    })
    const start = () => {
        observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-is-streaming', 'data-talvt-turn-state', 'class'] })
        run()
        // Safety net for state changes that do not touch the DOM tree
        setInterval(schedule, 2000)
    }
    if (document.body) start()
    else document.addEventListener('DOMContentLoaded', start, { once: true })
}
