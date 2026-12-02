/**
 * @vitest-environment happy-dom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { scanPage } from '../src/codefiles/buttons'
import { SITES, codeText } from '../src/codefiles/sites'

const JAVA = 'public class HelloWorld {\n    public static void main(String[] args) {\n        System.out.println("Hello, World!");\n    }\n}'
const PY = 'for i in range(1, 4):\n    print(i)\n\n# done: a < b && c > d, \'q\', "\\\\"'
const C = '#include <stdio.h>\n\nint main(void) {\n\tprintf("Hello\\n");\n\treturn 0;\n}'

function el(tag: string, attrs: Record<string, string> = {}, ...kids: Array<Node | string>): HTMLElement {
    const e = document.createElement(tag)
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v)
    for (const k of kids) e.append(typeof k === 'string' ? document.createTextNode(k) : k)
    return e
}

/** Code element with highlighted spans, as the sites render it. */
function highlighted(code: string, cls = '') {
    const c = el('code', cls ? { class: cls } : {})
    code.split('\n').forEach((line, i) => {
        if (i) c.append('\n')
        const words = line.split(/(\s+)/)
        for (const w of words) c.append(w.trim() ? el('span', { class: 'token' }, w) : w)
    })
    return c
}

// ── markup per site (structure as seen on the live sites, 2026-12-02) ──

function chatgptReply(blocks: Array<[string, string]>) {
    const msg = el('div', { 'data-message-author-role': 'assistant' })
    for (const [lang, code] of blocks) {
        const header = el('div', { class: 'header' }, el('span', {}, lang), el('button', { 'aria-label': 'Copy' }, 'Copy code'))
        msg.append(el('pre', {}, el('div', {}, header, el('div', { class: 'overflow-y-auto' }, highlighted(code, `hljs language-${lang}`)))))
    }
    return msg
}

/** ChatGPT layout seen live on 2026-12-02 */
function chatgptModernReply(blocks: Array<[string, string]>, state = 'complete') {
    const turn = el('div', { 'data-talvt-turn-state': state })
    const reply = el('div', { 'data-chatgpt-assistant-response': '' })
    for (const [lang, code] of blocks) {
        const label = lang[0].toUpperCase() + lang.slice(1)
        const controls = el('div', { 'data-code-block-controls': 'true', 'role': 'presentation' }, el('button', { 'type': 'button', 'aria-label': 'Enable word wrap' }), el('button', { 'type': 'button', 'aria-label': 'Copy code' }))
        const header = el('div', { 'data-markdown-copy': 'exclude' }, el('div', { class: 'min-w-0 truncate flex-1' }, label), el('div', { class: 'ms-auto' }, controls))
        const body = el('div', {}, el('div', {}, el('div', { class: 'chatgpt-code-scrollport' }, el('pre', {}, highlighted(code)))))
        reply.append(el('div', { 'data-chatgpt-copy-code': code }, el('div', { 'data-code-block': 'true', 'data-markdown-copy': 'code-block' }, header, body)))
    }
    turn.append(reply)
    return turn
}

function claudeReply(blocks: Array<[string, string]>, streaming = false) {
    const article = el('article', { 'aria-label': 'Message 2 of 2' })
    const reply = el('div', { 'data-is-streaming': String(streaming), 'class': 'font-claude-response' })
    const md = el('div', { class: 'standard-markdown' })
    for (const [lang, code] of blocks) {
        md.append(el('p', {}, `${lang} example`))
        const head = el('div', { class: 'head' }, el('span', {}, lang), el('button', { 'aria-label': 'Copy to clipboard' }))
        md.append(el('div', { 'role': 'group', 'aria-label': `${lang} code` }, head, el('pre', {}, highlighted(code, `language-${lang}`))))
    }
    reply.append(md)
    article.append(reply)
    return article
}

function deepseekReply(blocks: Array<[string, string]>, finished = true) {
    const item = el('div', { 'data-virtual-list-item-key': '2' })
    const msg = el('div', { class: 'ds-message' })
    const md = el('div', { class: 'ds-markdown ds-assistant-message-main-content' })
    for (const [lang, code] of blocks) {
        const buttons = el('div', { class: 'efa13877' }, el('div', { role: 'button' }, 'Copy'), el('div', { role: 'button' }, 'Download'))
        const banner = el('div', { class: 'md-code-block-banner-wrap' }, el('div', { class: 'md-code-block-banner' }, el('div', {}, el('span', {}, lang)), buttons))
        md.append(el('div', { class: 'md-code-block' }, banner, el('pre', {}, ...Array.from(highlighted(code).childNodes))))
    }
    msg.append(md)
    item.append(msg)
    if (finished) item.append(el('div', { class: 'ds-flex' }, el('div', { role: 'button' }), el('div', { role: 'button' }), el('div', { role: 'button' })))
    return el('div', { class: 'ds-virtual-list' }, el('div', { class: 'ds-virtual-list-visible-items' }, item))
}

function geminiReply(blocks: Array<[string, string]>) {
    const mr = el('model-response')
    const md = el('div', { class: 'markdown' })
    for (const [lang, code] of blocks) {
        // Live structure 2026-12-02: icon buttons wrapped in <gem-icon-button>
        const buttons = el('div', { class: 'buttons' }, el('gem-icon-button', { class: 'download-button' }, el('button', { 'aria-label': 'Download code' })), el('gem-icon-button', { class: 'copy-button' }, el('button', { 'aria-label': 'Copy code' })))
        const deco = el('div', { class: 'code-block-decoration' }, el('span', {}, lang), buttons)
        md.append(el('code-block', {}, el('div', { class: 'code-block' }, deco, el('pre', {}, highlighted(code)))))
    }
    mr.append(md, el('div', { class: 'response-footer complete' }))
    return mr
}

/** Same markup without the site's own download button (our fallback case) */
function withoutNativeDownload(root: HTMLElement) {
    root.querySelectorAll('.download-button, [role="button"]').forEach((b) => {
        if (/^download/i.test(b.textContent?.trim() ?? '') || b.classList.contains('download-button')) b.remove()
    })
    return root
}

let saved: Array<{ name: string, text: Promise<string> }> = []

beforeEach(() => {
    document.body.innerHTML = ''
    saved = []
    vi.spyOn(URL, 'createObjectURL').mockImplementation((blob: Blob | MediaSource) => {
        saved.push({ name: '', text: (blob as Blob).text() })
        return 'blob:test'
    })
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
        saved[saved.length - 1].name = this.download
    })
})

afterEach(() => {
    vi.restoreAllMocks()
})

const THREE: Array<[string, string]> = [['java', JAVA], ['python', PY], ['c', C]]

describe.each([
    ['deepseek', () => deepseekReply(THREE)],
    ['gemini', () => geminiReply(THREE)],
] as const)('%s with its own download button', (id, make) => {
    it('adds no button of ours', () => {
        document.body.append(make())
        scanPage(SITES[id])
        expect(document.querySelectorAll('.cb-code-dl')).toHaveLength(0)
    })
})

describe.each([
    ['chatgpt', () => chatgptReply(THREE)],
    ['chatgpt', () => chatgptModernReply(THREE)],
    ['claude', () => claudeReply(THREE)],
    ['deepseek', () => withoutNativeDownload(deepseekReply(THREE))],
    ['gemini', () => withoutNativeDownload(geminiReply(THREE))],
] as const)('%s', (id, make) => {
    const site = SITES[id]

    it('adds one button per code block, beside Copy', () => {
        document.body.append(make())
        scanPage(site)
        const buttons = Array.from(document.querySelectorAll('.cb-code-dl'))
        expect(buttons.map(b => b.textContent)).toEqual(['Download .java', 'Download .py', 'Download .c'])
        for (const b of buttons) {
            // Right after the Copy control (or the wrapper holding only it)
            const prev = b.previousElementSibling as HTMLElement
            const copy = prev?.matches('button, [role="button"]') ? prev : prev?.querySelector('button, [role="button"]')
            expect(copy?.textContent === 'Copy' || copy?.textContent === 'Copy code' || /copy/i.test(copy?.getAttribute('aria-label') ?? '')).toBe(true)
            // Never inside the site's own button wrapper
            expect(b.parentElement?.tagName).not.toBe('GEM-ICON-BUTTON')
        }
    })

    it('does not add duplicates on later scans', () => {
        document.body.append(make())
        scanPage(site)
        scanPage(site)
        scanPage(site)
        expect(document.querySelectorAll('.cb-code-dl')).toHaveLength(3)
    })

    it('downloads exactly the clicked block with its own name', async () => {
        document.body.append(make())
        scanPage(site)
        const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('.cb-code-dl'))
        buttons[0].click()
        buttons[2].click()
        expect(saved.map(s => s.name)).toEqual(['HelloWorld.java', 'main.c'])
        expect(await saved[0].text).toBe(`${JAVA}\n`)
        expect(await saved[1].text).toBe(`${C}\n`)
        buttons[1].click()
        expect(saved[2].name).toBe('script.py')
        expect(await saved[2].text).toBe(`${PY}\n`)
    })

    it('reads the code without labels or button text', () => {
        document.body.append(make())
        for (const b of site.blocks(document)) {
            const text = codeText(site.code(b)!)
            expect(text).not.toMatch(/Copy|Download|^java|^python/)
        }
    })

    it('adds buttons for a new chat without a reload', () => {
        document.body.append(make())
        scanPage(site)
        document.body.innerHTML = ''
        document.body.append(id === 'chatgpt' ? chatgptReply([['js', 'console.log(1)']]) : id === 'claude' ? claudeReply([['js', 'console.log(1)']]) : id === 'deepseek' ? withoutNativeDownload(deepseekReply([['js', 'console.log(1)']])) : withoutNativeDownload(geminiReply([['js', 'console.log(1)']])))
        scanPage(site)
        expect(Array.from(document.querySelectorAll('.cb-code-dl'), b => b.textContent)).toEqual(['Download .js'])
    })
})

describe('streaming replies', () => {
    it('chatgpt (2026 layout): disabled until the turn is complete', () => {
        const turn = chatgptModernReply([['java', JAVA]], 'streaming')
        document.body.append(turn)
        scanPage(SITES.chatgpt)
        const b = document.querySelector<HTMLButtonElement>('.cb-code-dl')!
        expect(b.disabled).toBe(true)
        turn.setAttribute('data-talvt-turn-state', 'complete')
        scanPage(SITES.chatgpt)
        expect(b.disabled).toBe(false)
        expect(b.textContent).toBe('Download .java')
    })

    it('claude: disabled while streaming, enabled when done', () => {
        const article = claudeReply([['py', 'print(1)']], true)
        document.body.append(article)
        scanPage(SITES.claude)
        const b = document.querySelector<HTMLButtonElement>('.cb-code-dl')!
        expect(b.disabled).toBe(true)
        b.click()
        expect(saved).toHaveLength(0)
        article.querySelector('[data-is-streaming]')!.setAttribute('data-is-streaming', 'false')
        scanPage(SITES.claude)
        expect(b.disabled).toBe(false)
        b.click()
        expect(saved[0].name).toBe('script.py')
    })

    it('deepseek: disabled until the action bar appears', () => {
        document.body.append(withoutNativeDownload(deepseekReply([['c', C]], false)))
        scanPage(SITES.deepseek)
        const b = document.querySelector<HTMLButtonElement>('.cb-code-dl')!
        expect(b.disabled).toBe(true)
        const item = document.querySelector('[data-virtual-list-item-key]')!
        item.append(el('div', { class: 'ds-flex' }, el('div', { role: 'button' }), el('div', { role: 'button' })))
        scanPage(SITES.deepseek)
        expect(b.disabled).toBe(false)
    })

    it('chatgpt: disabled on the last reply while the stop button shows', () => {
        document.body.append(chatgptReply([['py', 'print(1)']]), el('button', { 'data-testid': 'stop-button' }))
        scanPage(SITES.chatgpt)
        const b = document.querySelector<HTMLButtonElement>('.cb-code-dl')!
        expect(b.disabled).toBe(true)
        document.querySelector('[data-testid="stop-button"]')!.remove()
        scanPage(SITES.chatgpt)
        expect(b.disabled).toBe(false)
    })
})

describe('chatgpt runnable blocks (CodeMirror, no <pre>)', () => {
    it('uses the text ChatGPT copies', async () => {
        const code = 'for number in range(1, 4):\n    print(number)  # <&> "q" \\'
        const controls = el('div', { 'data-code-block-controls': 'true' }, el('button', { 'aria-label': 'Copy code' }), el('button', { 'aria-label': 'Run code' }))
        const header = el('div', { 'data-markdown-copy': 'exclude' }, el('div', { class: 'truncate' }, 'Python'), el('div', {}, controls))
        const cm = el('div', { class: 'cm-editor' }, el('div', { class: 'cm-content', contenteditable: 'false' }, ...code.split('\n').map(l => el('div', { class: 'cm-line' }, l))))
        const block = el('div', { 'data-code-block': 'true' }, header, el('div', { class: 'grid' }, cm))
        const reply = el('div', { 'data-chatgpt-assistant-response': '' }, el('div', { 'data-chatgpt-copy-code': code }, block))
        document.body.append(el('div', { 'data-talvt-turn-state': 'complete' }, reply))
        scanPage(SITES.chatgpt)
        const b = document.querySelector<HTMLButtonElement>('.cb-code-dl')!
        expect(b.textContent).toBe('Download .py')
        expect(b.previousElementSibling?.getAttribute('aria-label')).toBe('Copy code')
        b.click()
        expect(saved[0].name).toBe('script.py')
        expect(await saved[0].text).toBe(`${code}\n`)
    })

    it('reads the editor lines when the attribute is missing', async () => {
        const cm = el('div', { class: 'cm-editor' }, el('div', { class: 'cm-content' }, el('div', { class: 'cm-line' }, 'x = 1'), el('div', { class: 'cm-line' }, ''), el('div', { class: 'cm-line' }, '    y = 2')))
        const block = el('div', { 'data-code-block': 'true' }, el('div', {}, el('div', {}, 'Python'), el('button', { 'aria-label': 'Copy code' })), cm)
        document.body.append(el('div', { 'data-chatgpt-assistant-response': '' }, block))
        scanPage(SITES.chatgpt)
        document.querySelector<HTMLButtonElement>('.cb-code-dl')!.click()
        expect(await saved[0].text).toBe('x = 1\n\n    y = 2\n')
    })
})

describe('edge cases', () => {
    it('adds nothing where another copy of ChatBinder already added a button', () => {
        const reply = claudeReply([['py', 'print(1)']])
        document.body.append(reply)
        // A button from another installed copy (different owner)
        const other = el('button', { 'class': 'cb-code-dl', 'data-cb-owner': 'other-copy' }, 'Download .py')
        reply.querySelector('[aria-label="Copy to clipboard"]')!.after(other)
        scanPage(SITES.claude)
        scanPage(SITES.claude)
        expect(document.querySelectorAll('.cb-code-dl')).toHaveLength(1)
    })

    it('skips code in user messages and editors', () => {
        const user = el('div', { 'data-testid': 'user-message' }, el('pre', {}, el('code', {}, 'x')))
        document.body.append(user, claudeReply([['py', 'print(1)']]))
        scanPage(SITES.claude)
        expect(document.querySelectorAll('.cb-code-dl')).toHaveLength(1)
    })

    it('adds a header when the block has no Copy button', () => {
        const msg = el('div', { 'data-message-author-role': 'assistant' }, el('pre', {}, el('code', { class: 'language-sql' }, 'SELECT 1;')))
        document.body.append(msg)
        scanPage(SITES.chatgpt)
        const bar = document.querySelector('.cb-code-bar')!
        expect(bar.textContent).toBe('Download .sql')
        expect(codeText(msg.querySelector('code')!)).toBe('SELECT 1;')
    })

    it('leaves line numbers out', () => {
        const code = el('code', {}, el('span', { class: 'linenumber' }, '1'), 'a = 1\n', el('span', { class: 'linenumber' }, '2'), 'b = 2')
        expect(codeText(code)).toBe('a = 1\nb = 2')
    })

    it('names blocks after a filename the reply gives', async () => {
        const msg = el('div', { 'data-message-author-role': 'assistant' })
        msg.append(el('p', {}, el('code', {}, 'server.js')))
        msg.append(el('pre', {}, el('div', {}, el('div', {}, el('span', {}, 'javascript'), el('button', { 'aria-label': 'Copy' })), highlighted('app.listen(3000)', 'language-javascript'))))
        document.body.append(msg)
        scanPage(SITES.chatgpt)
        document.querySelector<HTMLButtonElement>('.cb-code-dl')!.click()
        expect(saved[0].name).toBe('server.js')
    })
})
