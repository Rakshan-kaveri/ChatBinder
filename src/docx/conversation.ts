/**
 * Lays out a chat as document blocks, following the same settings as the
 * PDF export: title, date/model/link line, table of contents, role labels,
 * page break per prompt, thinking, sources and images.
 */
import { blocksFromElement } from './fromDom'
import type { Block, Run } from './model'

export interface DocSource { title: string, url?: string }

export interface DocMessage {
    role: 'user' | 'assistant'
    /** Plain prompt text (user messages) */
    text?: string
    /** Reply content (assistant messages) */
    blocks?: Block[]
    /** Image data URLs shown with the message */
    images?: string[]
    /** Count of images left out on purpose, shown as [image] */
    omittedImages?: number
    /** Attached file names */
    files?: string[]
    thinking?: Block[] | null
    sources?: DocSource[]
    /** Message time, already formatted */
    time?: string
}

export interface DocLayout {
    title: string
    showTitle: boolean
    /** Parts of the line under the title: date, model, link */
    meta: Array<{ text: string, link?: string }>
    tableOfContents: boolean
    pageBreakPerPrompt: boolean
    showRoleLabels: boolean
    userLabel: string
    assistantLabel: string
}

function firstLine(text: string): string {
    const line = text.split('\n').find(l => l.trim()) ?? ''
    const short = line.replace(/\s+/g, ' ').trim()
    return short.length > 110 ? `${short.slice(0, 110)}…` : short
}

function userParagraphs(text: string): Block[] {
    return text.replace(/\r\n?/g, '\n').split(/\n{2,}/).filter(p => p.trim()).map(p => ({
        type: 'para' as const,
        runs: [{ text: p.replace(/^\n+|\n+$/g, '') }],
        style: 'user' as const,
    }))
}

export function conversationBlocks(layout: DocLayout, messages: DocMessage[]): Block[] {
    const out: Block[] = []
    if (layout.showTitle) out.push({ type: 'para', style: 'title', runs: [{ text: layout.title }] })
    if (layout.meta.length) {
        const runs: Run[] = []
        layout.meta.forEach((m, i) => {
            if (i) runs.push({ text: ' · ' })
            runs.push({ text: m.text, link: m.link })
        })
        out.push({ type: 'para', runs, style: 'meta' })
    }
    const prompts = messages.filter(m => m.role === 'user')
    if (layout.tableOfContents && prompts.length > 1) {
        out.push({ type: 'heading', level: 2, runs: [{ text: 'Contents' }] })
        prompts.forEach((m, i) => out.push({
            type: 'para',
            style: 'toc',
            runs: [{ text: `${i + 1}. ` }, { text: firstLine(m.text ?? '') || (m.images?.length ? 'Image prompt' : `Prompt ${i + 1}`) }],
        }))
        out.push({ type: 'hr' })
    }

    let promptNo = 0
    for (const m of messages) {
        const isUser = m.role === 'user'
        let breakBefore = false
        if (isUser) {
            promptNo++
            breakBefore = layout.pageBreakPerPrompt && promptNo > 1
        }
        const label = isUser ? (layout.userLabel || 'You') : (layout.assistantLabel || 'Assistant')
        if (layout.showRoleLabels || m.time) {
            const runs: Run[] = []
            if (layout.showRoleLabels) runs.push({ text: label })
            if (m.time) runs.push({ text: `${runs.length ? '  ·  ' : ''}${m.time}`, bold: false })
            out.push({ type: 'para', runs, style: 'role', keepNext: true, pageBreakBefore: breakBefore })
        }
        else if (breakBefore) {
            out.push({ type: 'pagebreak' })
        }

        for (const src of m.images ?? []) out.push({ type: 'image', src, alt: isUser ? 'Uploaded image' : 'Image' })
        if (m.omittedImages) out.push({ type: 'para', runs: [{ text: `[${m.omittedImages} image${m.omittedImages > 1 ? 's' : ''}]`, italic: true }], style: 'meta' })
        for (const f of m.files ?? []) out.push({ type: 'para', runs: [{ text: `📎 ${f}` }], style: 'meta' })

        if (isUser) {
            out.push(...userParagraphs(m.text ?? ''))
            continue
        }
        if (m.thinking?.length) {
            out.push({ type: 'para', runs: [{ text: 'Thinking' }], style: 'thoughtTitle' })
            for (const b of m.thinking) out.push(b.type === 'para' ? { ...b, style: 'thought' } : b)
        }
        out.push(...(m.blocks ?? []))
        if (m.sources?.length) {
            out.push({ type: 'para', runs: [{ text: 'Sources', bold: true }], style: 'sources', keepNext: true })
            out.push({
                type: 'list',
                ordered: true,
                items: m.sources.map(s => [{ type: 'para', runs: [{ text: s.title || s.url || '', link: s.url || undefined }], style: 'sources' }]),
            })
        }
    }
    return out
}

// ── Gemini / Claude / DeepSeek exporters (extension/gemini/src/exporters.js) ──

export interface GcsItem {
    index: number
    prompt: { text: string, images: string[], files?: string[], omittedImages?: number } | null
    reply: { content: Element, thoughts: Element | null, sources: DocSource[] } | null
}

export interface GcsSettings {
    showTitle: boolean
    showDate: boolean
    showModel: boolean
    showLink: boolean
    tableOfContents: boolean
    pageBreakPerPrompt: boolean
    showRoleLabels: boolean
    userLabel: string
    assistantLabel: string
}

export interface GcsMeta { title: string, url: string, model?: string, exportedAt: Date }

export function gcsBlocks(items: GcsItem[], meta: GcsMeta, s: GcsSettings, siteName: string): Block[] {
    const metaParts: DocLayout['meta'] = []
    if (s.showDate) metaParts.push({ text: meta.exportedAt.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) })
    if (s.showModel && meta.model) metaParts.push({ text: meta.model })
    if (s.showLink && meta.url) metaParts.push({ text: meta.url.replace(/^https?:\/\//, ''), link: meta.url })
    const messages: DocMessage[] = []
    for (const it of items) {
        if (it.prompt) {
            messages.push({
                role: 'user',
                text: it.prompt.text,
                images: it.prompt.images,
                files: it.prompt.files,
                omittedImages: it.prompt.omittedImages,
            })
        }
        if (it.reply) {
            messages.push({
                role: 'assistant',
                blocks: blocksFromElement(it.reply.content),
                thinking: it.reply.thoughts ? blocksFromElement(it.reply.thoughts) : null,
                sources: it.reply.sources,
            })
        }
    }
    return conversationBlocks({
        title: meta.title,
        showTitle: s.showTitle,
        meta: metaParts,
        tableOfContents: s.tableOfContents,
        pageBreakPerPrompt: s.pageBreakPerPrompt,
        showRoleLabels: s.showRoleLabels,
        userLabel: s.userLabel || 'You',
        assistantLabel: s.assistantLabel || siteName,
    }, messages)
}
