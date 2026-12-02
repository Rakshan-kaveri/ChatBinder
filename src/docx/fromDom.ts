/**
 * Turns an HTML element tree (the cleaned reply trees of the Gemini, Claude
 * and DeepSeek exporters, or any simple HTML) into the document model.
 * Reads the tree only; never parses HTML strings, so it works on pages that
 * enforce Trusted Types.
 */
import type { Block, Run } from './model'

interface Marks { bold?: boolean, italic?: boolean, underline?: boolean, strike?: boolean, code?: boolean, sup?: boolean, sub?: boolean, link?: string }

const BLOCK_TAGS = new Set(['P', 'DIV', 'SECTION', 'ARTICLE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'PRE', 'TABLE', 'HR', 'FIGURE', 'DETAILS', 'SUMMARY', 'HEADER', 'FOOTER', 'MAIN', 'NAV', 'ASIDE', 'DL', 'DT', 'DD'])
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'BUTTON', 'SVG', 'NOSCRIPT', 'INPUT', 'TEXTAREA', 'SELECT'])

function isBlockEl(n: Node): n is Element {
    if (n.nodeType !== 1) return false
    const el = n as Element
    if (BLOCK_TAGS.has(el.tagName)) return true
    if (el.tagName === 'IMG') return true
    return el.classList.contains('ce-math-block') || el.classList.contains('ce-gallery') || el.classList.contains('katex-display')
}

function mathTex(el: Element): string {
    return (el as HTMLElement).dataset?.tex
        || el.getAttribute('data-math')
        || el.querySelector('annotation[encoding="application/x-tex"]')?.textContent
        || ''
}

/** Inline content as runs. Collapses whitespace like HTML does. */
function inlineRuns(node: Node, marks: Marks, out: Run[]) {
    if (node.nodeType === 3) {
        const text = (node.textContent ?? '').replace(/[ \t\n\r\f]+/g, ' ')
        if (text) out.push({ text, ...marks })
        return
    }
    if (node.nodeType !== 1) return
    const el = node as Element
    const tag = el.tagName
    if (SKIP_TAGS.has(tag) || el.getAttribute('aria-hidden') === 'true') return
    if (el.classList.contains('ce-math') || el.classList.contains('katex')) {
        const tex = mathTex(el)
        if (tex) {
            out.push({ text: tex, ...marks, italic: true })
            return
        }
    }
    if (tag === 'BR') {
        out.push({ text: '\n', ...marks })
        return
    }
    const next: Marks = { ...marks }
    if (tag === 'STRONG' || tag === 'B') next.bold = true
    else if (tag === 'EM' || tag === 'I') next.italic = true
    else if (tag === 'U' || tag === 'INS') next.underline = true
    else if (tag === 'S' || tag === 'DEL' || tag === 'STRIKE') next.strike = true
    else if (tag === 'CODE' || tag === 'KBD' || tag === 'SAMP' || tag === 'TT') {
        out.push({ text: el.textContent ?? '', ...marks, code: true })
        return
    }
    else if (tag === 'SUP') next.sup = true
    else if (tag === 'SUB') next.sub = true
    else if (tag === 'A') {
        const href = el.getAttribute('href') ?? ''
        if (/^(https?:|mailto:)/i.test(href)) next.link = href
    }
    for (const c of Array.from(el.childNodes)) inlineRuns(c, next, out)
}

/** Trims the run list like a rendered paragraph: no leading/trailing spaces. */
function tidy(runs: Run[]): Run[] {
    const merged: Run[] = []
    for (const r of runs) {
        const prev = merged[merged.length - 1]
        const same = prev && prev.bold === r.bold && prev.italic === r.italic && prev.underline === r.underline
            && prev.strike === r.strike && prev.code === r.code && prev.sup === r.sup && prev.sub === r.sub && prev.link === r.link
        if (same) prev.text += r.text
        else merged.push({ ...r })
    }
    // Collapse spaces between runs and around line breaks
    for (let i = 0; i < merged.length; i++) {
        const r = merged[i]
        if (r.code) continue
        r.text = r.text.replace(/ *\n */g, '\n')
        const prev = merged[i - 1]
        if (prev && !prev.code && /[ \n]$/.test(prev.text)) r.text = r.text.replace(/^ +/, '')
    }
    if (merged.length) {
        const first = merged[0]
        if (!first.code) first.text = first.text.replace(/^[ \n]+/, '')
        const last = merged[merged.length - 1]
        if (!last.code) last.text = last.text.replace(/[ \n]+$/, '')
    }
    return merged.filter(r => r.text.length > 0)
}

function textOf(runs: Run[]) {
    return runs.map(r => r.text).join('')
}

/** Child nodes as blocks; runs of inline nodes become paragraphs. */
function childBlocks(el: Element, out: Block[]) {
    let pending: Run[] = []
    const flush = () => {
        const runs = tidy(pending)
        if (runs.length && textOf(runs).trim()) out.push({ type: 'para', runs })
        pending = []
    }
    for (const c of Array.from(el.childNodes)) {
        if (isBlockEl(c)) {
            flush()
            blockFrom(c, out)
        }
        else {
            inlineRuns(c, {}, pending)
        }
    }
    flush()
}

function codeLang(pre: Element): string {
    const code = pre.querySelector('code')
    const data = (code as HTMLElement | null)?.dataset?.lang
    if (data) return data
    return /(?:^|\s)language-([\w+#.-]+)/.exec(code?.getAttribute('class') ?? '')?.[1] ?? ''
}

function listBlock(el: Element): Block {
    const ordered = el.tagName === 'OL'
    const start = Number.parseInt(el.getAttribute('start') ?? '', 10)
    const items: Block[][] = []
    const checked: Array<boolean | null> = []
    for (const li of Array.from(el.children)) {
        if (li.tagName !== 'LI') continue
        const box = li.querySelector(':scope > input[type="checkbox"], :scope > p > input[type="checkbox"]') as HTMLInputElement | null
        checked.push(box ? box.checked || box.hasAttribute('checked') : null)
        const blocks: Block[] = []
        childBlocks(li, blocks)
        items.push(blocks)
    }
    return {
        type: 'list',
        ordered,
        start: Number.isFinite(start) ? start : undefined,
        items,
        checked: checked.some(c => c != null) ? checked : undefined,
    }
}

function tableBlock(el: Element): Block {
    const rows: Array<{ header: boolean, cells: Block[][] }> = []
    for (const tr of Array.from(el.querySelectorAll('tr'))) {
        if (tr.closest('table') !== el) continue
        const cells: Block[][] = []
        let header = !!tr.closest('thead')
        const tds = Array.from(tr.children).filter(c => c.tagName === 'TD' || c.tagName === 'TH')
        if (tds.length && tds.every(c => c.tagName === 'TH')) header = true
        for (const td of tds) {
            const blocks: Block[] = []
            childBlocks(td, blocks)
            cells.push(blocks)
            const span = Number.parseInt(td.getAttribute('colspan') ?? '1', 10)
            for (let i = 1; i < Math.min(span, 20); i++) cells.push([])
        }
        rows.push({ header, cells })
    }
    return { type: 'table', rows }
}

function blockFrom(el: Element, out: Block[]) {
    const tag = el.tagName
    if (SKIP_TAGS.has(tag) || el.getAttribute('aria-hidden') === 'true') return
    if (/^H[1-6]$/.test(tag)) {
        const runs = tidy(collect(el))
        if (runs.length) out.push({ type: 'heading', level: Number(tag[1]) as 1, runs })
        return
    }
    switch (tag) {
        case 'P': {
            // Images inside a paragraph become their own blocks
            if (el.querySelector('img')) {
                childBlocks(el, out)
                return
            }
            const runs = tidy(collect(el))
            if (runs.length && textOf(runs).trim()) out.push({ type: 'para', runs })
            return
        }
        case 'PRE': {
            const code = el.querySelector('code') ?? el
            out.push({ type: 'code', text: code.textContent ?? '', lang: codeLang(el) })
            return
        }
        case 'UL':
        case 'OL':
            out.push(listBlock(el))
            return
        case 'TABLE':
            out.push(tableBlock(el))
            return
        case 'HR':
            out.push({ type: 'hr' })
            return
        case 'IMG': {
            const src = el.getAttribute('src') ?? ''
            if (src) out.push({ type: 'image', src, alt: el.getAttribute('alt') ?? '' })
            else if ((el as HTMLElement).dataset?.omitted) out.push({ type: 'para', runs: [{ text: '[image]', italic: true }], style: 'meta' })
            return
        }
        case 'BLOCKQUOTE': {
            const inner: Block[] = []
            childBlocks(el, inner)
            for (const b of inner) out.push(b.type === 'para' ? { ...b, style: 'quote' } : b)
            return
        }
    }
    if (el.classList.contains('ce-math-block') || el.classList.contains('katex-display')) {
        const tex = mathTex(el)
        if (tex) out.push({ type: 'para', runs: [{ text: tex, italic: true }], align: 'center' })
        return
    }
    childBlocks(el, out)
}

function collect(el: Element): Run[] {
    const runs: Run[] = []
    for (const c of Array.from(el.childNodes)) inlineRuns(c, {}, runs)
    return runs
}

/** Blocks for everything inside `root` (the root's own tag is not used). */
export function blocksFromElement(root: Element): Block[] {
    const out: Block[] = []
    childBlocks(root, out)
    return out
}
