/**
 * @vitest-environment happy-dom
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { conversationBlocks, gcsBlocks } from '../src/docx/conversation'
import { blocksFromElement } from '../src/docx/fromDom'
import { blocksFromMarkdown } from '../src/docx/fromMarkdown'
import { buildDocx, imageSize, xmlEscape } from '../src/docx/writer'
import type { Block } from '../src/docx/model'

// 2×1 red PNG
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR42mP8z8DwnwEIGGEMAD8eA/1Pq1VJAAAAAElFTkSuQmCC'

const CODE = 'public class HelloWorld {\n    public static void main(String[] args) {\n\tif (1 < 2 && 3 > 2) System.out.println("Hi \\"there\\" \\\\ ok");\n\n    }\n}'

const MARKDOWN = `# Heading one

Some **bold**, *italic*, ~~gone~~ and \`inline <code>\` with a [link](https://example.com/a?b=1&c=2).

1. First
2. Second
   - nested bullet
   - another
3. Third

- [x] done task
- [ ] open task

| Language | Output |
| --- | --- |
| Java | Hello & bye |
| C | <stdio.h> |

\`\`\`java
${CODE}
\`\`\`

> A quote line

---

![chart](${PNG})

Footnote here[^1].

[^1]: The note text.
`

async function unzip(bytes: Uint8Array) {
    return JSZip.loadAsync(bytes)
}

function parses(xml: string) {
    const doc = new DOMParser().parseFromString(xml, 'application/xml')
    return !doc.getElementsByTagName('parsererror').length
}

async function build(blocks: Block[], opts = {}) {
    return buildDocx(blocks, { title: 'Test chat', ...opts }, JSZip as any, 'uint8array') as Promise<Uint8Array>
}

describe('docx writer', () => {
    it('writes a complete package with well-formed XML parts', async () => {
        const blocks = blocksFromMarkdown(MARKDOWN)
        const bytes = await build(blocks)
        const zip = await unzip(bytes)
        const names = Object.keys(zip.files)
        for (const part of ['[Content_Types].xml', '_rels/.rels', 'word/document.xml', 'word/styles.xml', 'word/numbering.xml', 'word/settings.xml', 'word/_rels/document.xml.rels', 'word/footer1.xml', 'docProps/core.xml', 'docProps/app.xml', 'word/media/image1.png']) {
            expect(names).toContain(part)
        }
        for (const name of names.filter(n => n.endsWith('.xml') || n.endsWith('.rels'))) {
            expect(parses(await zip.file(name)!.async('string')), name).toBe(true)
        }
        // [Content_Types].xml must be the first entry for some readers
        expect(names[0]).toBe('[Content_Types].xml')
    })

    it('keeps code lines, indentation and symbols in a monospace style', async () => {
        const bytes = await build([{ type: 'code', text: CODE, lang: 'java' }])
        const doc = await (await unzip(bytes)).file('word/document.xml')!.async('string')
        const styles = await (await unzip(bytes)).file('word/styles.xml')!.async('string')
        expect(styles).toContain('w:styleId="Code"')
        expect(styles).toContain('w:ascii="Courier New"')
        expect(doc.match(/<w:pStyle w:val="Code"\/>/g)).toHaveLength(CODE.split('\n').length)
        expect(doc).toContain('<w:t xml:space="preserve">    public static void main(String[] args) {</w:t>')
        expect(doc).toContain('<w:tab/><w:t xml:space="preserve">if (1 &lt; 2 &amp;&amp; 3 &gt; 2) System.out.println(&quot;Hi \\&quot;there\\&quot; \\\\ ok&quot;);</w:t>')
    })

    it('uses page size, margins, font and size from the settings', async () => {
        const bytes = await build([{ type: 'para', runs: [{ text: 'x' }] }], { pageFormat: 'Letter', marginMm: 25, font: 'serif', fontSizePx: 16, pageNumbers: false })
        const zip = await unzip(bytes)
        const doc = await zip.file('word/document.xml')!.async('string')
        const styles = await zip.file('word/styles.xml')!.async('string')
        expect(doc).toContain('<w:pgSz w:w="12240" w:h="15840"/>')
        expect(doc).toContain('w:left="1417"')
        expect(doc).not.toContain('footerReference')
        expect(zip.file('word/footer1.xml')).toBeNull()
        expect(styles).toContain('w:ascii="Georgia"')
        expect(styles).toContain('<w:sz w:val="24"/>')
    })

    it('restarts ordered list numbering per list', async () => {
        const bytes = await build([
            { type: 'list', ordered: true, items: [[{ type: 'para', runs: [{ text: 'a' }] }]] },
            { type: 'list', ordered: true, start: 5, items: [[{ type: 'para', runs: [{ text: 'b' }] }]] },
        ])
        const numbering = await (await unzip(bytes)).file('word/numbering.xml')!.async('string')
        expect(numbering).toContain('<w:num w:numId="2"><w:abstractNumId w:val="1"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/>')
        expect(numbering).toContain('<w:num w:numId="3"><w:abstractNumId w:val="1"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="5"/>')
    })

    it('reads image sizes and drops invalid XML characters', () => {
        const bytes = Uint8Array.from(atob(PNG.split(',')[1]), c => c.charCodeAt(0))
        expect(imageSize(bytes)).toEqual({ width: 2, height: 1, mime: 'image/png' })
        expect(xmlEscape('a\u0001b<c>&"')).toBe('ab&lt;c&gt;&amp;&quot;')
    })

    it('labels images it cannot embed instead of failing', async () => {
        const bytes = await build([{ type: 'image', src: 'https://example.com/x.webp', alt: 'diagram' }])
        const doc = await (await unzip(bytes)).file('word/document.xml')!.async('string')
        expect(doc).toContain('[diagram]')
    })
})

describe('markdown to blocks (ChatGPT)', () => {
    it('keeps structure, order and code text', () => {
        const blocks = blocksFromMarkdown(MARKDOWN)
        expect(blocks.map(b => b.type)).toEqual(['heading', 'para', 'list', 'list', 'table', 'code', 'para', 'hr', 'image', 'para', 'hr', 'para'])
        const code = blocks.find(b => b.type === 'code')
        expect(code).toEqual({ type: 'code', text: CODE, lang: 'java' })
        const list = blocks[2] as Extract<Block, { type: 'list' }>
        expect(list.ordered).toBe(true)
        expect(list.items[1].some(b => b.type === 'list')).toBe(true)
        const tasks = blocks[3] as Extract<Block, { type: 'list' }>
        expect(tasks.checked).toEqual([true, false])
    })

    it('puts math placeholders back through fixText', () => {
        const blocks = blocksFromMarkdown('Area is ╬0╬.', t => t.replace('╬0╬', '$\\pi r^2$'))
        expect((blocks[0] as any).runs[0].text).toBe('Area is $\\pi r^2$.')
    })
})

describe('page tree to blocks (Gemini, Claude, DeepSeek)', () => {
    it('converts the cleaned reply tree', () => {
        const root = document.createElement('div')
        const h = (tag: string, text?: string) => {
            const e = document.createElement(tag)
            if (text) e.textContent = text
            return e
        }
        root.append(h('h2', 'Java'))
        const p = h('p')
        p.append('Run ', h('code', 'javac HelloWorld.java'), ' then ', h('strong', 'java'))
        root.append(p)
        const pre = h('pre')
        const code = h('code', CODE)
        code.dataset.lang = 'java'
        pre.append(code)
        root.append(pre)
        const ul = h('ul')
        ul.append(h('li', 'one'), h('li', 'two'))
        root.append(ul)
        const table = h('table')
        const tr1 = h('tr')
        tr1.append(h('th', 'A'), h('th', 'B'))
        const tr2 = h('tr')
        tr2.append(h('td', '1'), h('td', '2'))
        table.append(tr1, tr2)
        root.append(table)
        const blocks = blocksFromElement(root)
        expect(blocks.map(b => b.type)).toEqual(['heading', 'para', 'code', 'list', 'table'])
        expect((blocks[1] as any).runs.map((r: any) => r.text)).toEqual(['Run ', 'javac HelloWorld.java', ' then ', 'java'])
        expect((blocks[2] as any).text).toBe(CODE)
        expect((blocks[4] as any).rows[0].header).toBe(true)
    })

    it('lays out the selected turns in order with labels and settings', async () => {
        const reply = document.createElement('div')
        const rp = document.createElement('p')
        rp.textContent = 'Here you go.'
        reply.append(rp)
        const settings = { showTitle: true, showDate: false, showModel: false, showLink: true, tableOfContents: true, pageBreakPerPrompt: true, showRoleLabels: true, userLabel: 'Me', assistantLabel: '' }
        const blocks = gcsBlocks([
            { index: 0, prompt: { text: 'First question', images: [] }, reply: { content: reply, thoughts: null, sources: [{ title: 'Doc', url: 'https://example.com' }] } },
            { index: 2, prompt: { text: 'Second question', images: [PNG] }, reply: null },
        ], { title: 'My chat', url: 'https://claude.ai/chat/x', exportedAt: new Date() }, settings, 'Claude')
        const texts = blocks.map(b => ('runs' in b ? b.runs.map(r => r.text).join('') : b.type))
        expect(texts).toEqual([
            'My chat',
            'claude.ai/chat/x',
            'Contents',
            '1. First question',
            '2. Second question',
            'hr',
            'Me',
            'First question',
            'Claude',
            'Here you go.',
            'Sources',
            'list',
            'Me',
            'image',
            'Second question',
        ])
        const secondLabel = blocks.filter(b => b.type === 'para' && b.style === 'role')[2] as any
        expect(secondLabel.pageBreakBefore).toBe(true)

        // Write a sample for opening in Word/LibreOffice
        const all = conversationBlocks({ title: 'Sample', showTitle: true, meta: [], tableOfContents: false, pageBreakPerPrompt: false, showRoleLabels: true, userLabel: 'You', assistantLabel: 'ChatGPT' }, [
            { role: 'user', text: 'Write HelloWorld in Java and explain.\n\nThanks!' },
            { role: 'assistant', blocks: blocksFromMarkdown(MARKDOWN), thinking: blocksFromMarkdown('Thinking about **Java**.') },
        ])
        const out = join(process.cwd(), 'node_modules', '.cache', 'docx-samples')
        mkdirSync(out, { recursive: true })
        writeFileSync(join(out, 'sample.docx'), await build([...blocks, ...all]))
    })
})
