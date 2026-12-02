import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import JSZip from 'jszip'
import { describe, expect, it, vi } from 'vitest'
import type { ApiConversationWithId } from '../src/api'

// The userscript client touches `document` and constants read `location` at import time.
vi.mock('vite-plugin-monkey/dist/client', () => ({ unsafeWindow: {} }))
vi.stubGlobal('location', { href: 'https://chatgpt.com/' })
vi.stubGlobal('document', { documentElement: { lang: 'en' } })
vi.mock('../src/i18n', () => ({ default: { t: (key: string) => key } }))
vi.mock('../src/page', () => ({ getUserAvatar: async () => '' }))
vi.mock('../src/temporaryChat', () => ({}))
vi.mock('../src/utils/storage', () => ({ ScriptStorage: { get: () => null } }))

const { processConversation } = await import('../src/api')
const { conversationToDocxBlocks } = await import('../src/exporter/docx')
const { buildDocx } = await import('../src/docx/writer')
const { defaultPdfSettings } = await import('../src/utils/pdfSettings')

const JAVA = 'public class HelloWorld {\n    public static void main(String[] args) {\n        System.out.println("Hello, World!");\n    }\n}'

function conversation(messages: Array<{ role: string, text: string }>): ApiConversationWithId {
    const ids = messages.map((_, i) => `m${i}`)
    const mapping = Object.fromEntries(messages.map((m, i) => [ids[i], {
        id: ids[i],
        parent: ids[i - 1] ?? null,
        children: ids[i + 1] ? [ids[i + 1]] : [],
        message: { id: ids[i], author: { role: m.role }, recipient: 'all', content: { content_type: 'text', parts: [m.text] }, metadata: {}, create_time: 1700000000 + i },
    }]))
    return { id: 'chat-id', title: 'Java help', create_time: 1, update_time: 2, current_node: ids[ids.length - 1], mapping } as unknown as ApiConversationWithId
}

const conv = conversation([
    { role: 'user', text: 'Write a complete Java HelloWorld program.' },
    { role: 'assistant', text: `## HelloWorld\n\nSave it as **HelloWorld.java**:\n\n\`\`\`java\n${JAVA}\n\`\`\`\n\nArea: $\\pi r^2$\n\n| Step | Command |\n| --- | --- |\n| 1 | \`javac HelloWorld.java\` |` },
    { role: 'user', text: 'Thanks <3' },
])

describe('chatGPT Word export', () => {
    it('keeps messages in order with labels, code and math', () => {
        const result = processConversation(conv, { enableThinking: false, canvasLabels: (k: string) => k })
        const blocks = conversationToDocxBlocks(result, { ...defaultPdfSettings })
        const text = JSON.stringify(blocks)
        expect(text.indexOf('Write a complete Java')).toBeLessThan(text.indexOf('HelloWorld.java'))
        expect(text.indexOf('HelloWorld.java')).toBeLessThan(text.indexOf('Thanks <3'))
        const code = blocks.find(b => b.type === 'code')
        expect(code).toEqual({ type: 'code', text: JAVA, lang: 'java' })
        expect(text).toContain('$\\\\pi r^2$')
        expect(blocks.filter(b => b.type === 'para' && b.style === 'role').map(b => (b as any).runs[0].text)).toEqual(['You', 'ChatGPT', 'You'])
    })

    it('applies the PDF settings: no labels, page breaks, contents', async () => {
        const result = processConversation(conv, { enableThinking: false, canvasLabels: (k: string) => k })
        const s = { ...defaultPdfSettings, showRoleLabels: false, pageBreakPerPrompt: true, tableOfContents: true, showLink: true }
        const blocks = conversationToDocxBlocks(result, s)
        expect(blocks.some(b => b.type === 'para' && b.style === 'role')).toBe(false)
        expect(blocks.filter(b => b.type === 'pagebreak')).toHaveLength(1)
        expect(JSON.stringify(blocks)).toContain('https://chatgpt.com/c/chat-id')
        const bytes: Uint8Array = await buildDocx(blocks, { title: 'Java help' }, JSZip as any, 'uint8array')
        const zip = await JSZip.loadAsync(bytes)
        expect(await zip.file('word/document.xml')!.async('string')).toContain('System.out.println(&quot;Hello, World!&quot;);')
        const out = join(process.cwd(), 'node_modules', '.cache', 'docx-samples')
        mkdirSync(out, { recursive: true })
        writeFileSync(join(out, 'chatgpt.docx'), bytes)
    })
})
