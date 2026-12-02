/**
 * Markdown (as ChatGPT's API returns it) to document blocks, through the same
 * mdast parser the Markdown export uses. No HTML parsing involved.
 */
import type { Content, Parent, PhrasingContent, Root } from 'mdast'
import { fromMarkdown } from '../utils/markdown'
import type { Block, Run } from './model'

interface Marks { bold?: boolean, italic?: boolean, strike?: boolean, code?: boolean, link?: string, sup?: boolean }

interface Ctx {
    /** Text fix-up for each run, e.g. putting math placeholders back */
    fixText: (text: string) => string
    footnotes: Map<string, Block[]>
}

function stripTags(html: string): string {
    return html.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, '\'').replace(/&amp;/g, '&')
}

/**
 * Inline nodes to runs. Images inside a paragraph are returned separately so
 * the paragraph can be split around them.
 */
function phrasing(nodes: PhrasingContent[], marks: Marks, ctx: Ctx, out: Array<Run | { image: string, alt: string }>) {
    for (const n of nodes) {
        switch (n.type) {
            case 'text':
                out.push({ text: ctx.fixText(n.value.replace(/\n/g, ' ')), ...marks })
                break
            case 'emphasis':
                phrasing(n.children, { ...marks, italic: true }, ctx, out)
                break
            case 'strong':
                phrasing(n.children, { ...marks, bold: true }, ctx, out)
                break
            case 'delete':
                phrasing(n.children as PhrasingContent[], { ...marks, strike: true }, ctx, out)
                break
            case 'inlineCode':
                out.push({ text: n.value, ...marks, code: true })
                break
            case 'break':
                out.push({ text: '\n', ...marks })
                break
            case 'link':
                phrasing(n.children, { ...marks, link: /^(https?:|mailto:)/i.test(n.url) ? n.url : marks.link }, ctx, out)
                break
            case 'image':
                out.push({ image: n.url, alt: n.alt ?? '' })
                break
            case 'html': {
                const text = stripTags(n.value)
                if (text.trim()) out.push({ text: ctx.fixText(text), ...marks })
                break
            }
            case 'footnoteReference':
                out.push({ text: `[${n.label ?? n.identifier}]`, ...marks, sup: true })
                break
            case 'linkReference':
            case 'imageReference':
                if ('children' in n) phrasing((n as Parent).children as PhrasingContent[], marks, ctx, out)
                break
            default:
                if ('value' in n && typeof (n as any).value === 'string') out.push({ text: ctx.fixText((n as any).value), ...marks })
                else if ('children' in n) phrasing((n as Parent).children as PhrasingContent[], marks, ctx, out)
        }
    }
}

function trimRuns(runs: Run[]): Run[] {
    if (runs.length) {
        const first = runs[0]
        if (!first.code) first.text = first.text.replace(/^\s+/, '')
        const last = runs[runs.length - 1]
        if (!last.code) last.text = last.text.replace(/\s+$/, '')
    }
    return runs.filter(r => r.text)
}

function paragraphBlocks(children: PhrasingContent[], ctx: Ctx, extra: Partial<Extract<Block, { type: 'para' }>> = {}): Block[] {
    const items: Array<Run | { image: string, alt: string }> = []
    phrasing(children, {}, ctx, items)
    const out: Block[] = []
    let runs: Run[] = []
    const flush = () => {
        const t = trimRuns(runs)
        if (t.some(r => r.text.trim())) out.push({ type: 'para', runs: t, ...extra })
        runs = []
    }
    for (const it of items) {
        if ('image' in it) {
            flush()
            out.push({ type: 'image', src: it.image, alt: it.alt })
        }
        else {
            runs.push(it)
        }
    }
    flush()
    return out
}

function convert(nodes: Content[], ctx: Ctx): Block[] {
    const out: Block[] = []
    for (const n of nodes) {
        switch (n.type) {
            case 'heading': {
                const items: Array<Run | { image: string, alt: string }> = []
                phrasing(n.children, {}, ctx, items)
                const runs = trimRuns(items.filter((x): x is Run => 'text' in x))
                if (runs.length) out.push({ type: 'heading', level: Math.min(6, Math.max(1, n.depth)) as 1, runs })
                break
            }
            case 'paragraph':
                out.push(...paragraphBlocks(n.children, ctx))
                break
            case 'code':
                out.push({ type: 'code', text: n.value, lang: n.lang ?? undefined })
                break
            case 'math' as any:
                out.push({ type: 'para', runs: [{ text: (n as any).value, italic: true }], align: 'center' })
                break
            case 'blockquote':
                for (const b of convert(n.children, ctx)) out.push(b.type === 'para' ? { ...b, style: 'quote' } : b)
                break
            case 'list':
                out.push({
                    type: 'list',
                    ordered: !!n.ordered,
                    start: n.start ?? undefined,
                    items: n.children.map(li => convert(li.children, ctx)),
                    checked: n.children.some(li => typeof li.checked === 'boolean') ? n.children.map(li => (typeof li.checked === 'boolean' ? li.checked : null)) : undefined,
                })
                break
            case 'table':
                out.push({
                    type: 'table',
                    rows: n.children.map((row, i) => ({
                        header: i === 0,
                        cells: row.children.map(cell => paragraphBlocks(cell.children, ctx)),
                    })),
                })
                break
            case 'thematicBreak':
                out.push({ type: 'hr' })
                break
            case 'html': {
                const text = stripTags(n.value).trim()
                if (text) out.push({ type: 'para', runs: [{ text: ctx.fixText(text) }] })
                break
            }
            case 'footnoteDefinition':
                ctx.footnotes.set(n.label ?? n.identifier, convert(n.children, ctx))
                break
            case 'definition':
            case 'yaml' as any:
                break
            default:
                if ('children' in n) out.push(...convert((n as Parent).children as Content[], ctx))
        }
    }
    return out
}

/** Blocks for one Markdown message. `fixText` runs on every text run. */
export function blocksFromMarkdown(markdown: string, fixText: (text: string) => string = t => t): Block[] {
    const tree: Root = fromMarkdown(markdown)
    const ctx: Ctx = { fixText, footnotes: new Map() }
    const out = convert(tree.children, ctx)
    if (ctx.footnotes.size) {
        out.push({ type: 'hr' })
        for (const [label, blocks] of ctx.footnotes) {
            const first = blocks[0]
            if (first?.type === 'para') {
                out.push({ ...first, runs: [{ text: `[${label}] `, sup: true }, ...first.runs], style: 'sources' })
                out.push(...blocks.slice(1))
            }
            else {
                out.push({ type: 'para', runs: [{ text: `[${label}]`, sup: true }], style: 'sources' }, ...blocks)
            }
        }
    }
    return out
}
