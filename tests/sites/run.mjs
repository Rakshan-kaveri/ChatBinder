// Offline check: runs the export scripts in jsdom on Claude- and
// DeepSeek-shaped pages (structure as seen on the live sites, 2026-12-02).
// Usage: node tests/sites/run.mjs
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'

const root = new URL('../../extension/', import.meta.url)
const read = path => readFileSync(new URL(path, root), 'utf8')
const assert = (cond, msg) => { if (!cond) { console.error('FAIL', msg); process.exitCode = 1 } else console.log('ok  ', msg) }

const JAVA = 'public class HelloWorld {\n    public static void main(String[] args) {\n        System.out.println("Hello, World!");\n    }\n}'
const PY = 'for i in range(1, 4):\n    print(i)  # a < b && "q"'
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function setup(url, html, siteScript) {
  const dom = new JSDOM(html, { url, runScripts: 'outside-only', pretendToBeVisual: true })
  const w = dom.window
  w.structuredClone = structuredClone
  w.Blob = Blob
  w.setImmediate = setImmediate
  w.Element.prototype.scrollIntoView = () => {}
  // jsdom has no layout: treat every attached element as visible
  Object.defineProperty(w.HTMLElement.prototype, 'offsetParent', { get() { return this.isConnected ? this.parentElement : null } })
  w.chrome = { storage: { sync: { get: async () => ({}), set: async () => {} } }, runtime: { sendMessage: async () => null, onMessage: { addListener() {} } } }
  w.eval(read('gemini/vendor/jszip.min.js'))
  w.eval(read('dist/docx.js'))
  for (const f of ['site', 'core', 'extract']) w.eval(read(`gemini/src/${f}.js`))
  w.eval(read('gemini/src/sites/common.js'))
  w.eval(read(`gemini/src/sites/${siteScript}.js`))
  for (const f of ['convert', 'exporters']) w.eval(read(`gemini/src/${f}.js`))
  const GCS = w.GCS
  const downloads = []
  const pending = []
  GCS.download = (blob, name) => pending.push(blob.arrayBuffer().then(buf => downloads.push({ name, buf: Buffer.from(buf), text: Buffer.from(buf).toString('utf8') })))
  GCS.sleep = () => Promise.resolve()
  return { w, GCS, downloads, flush: () => Promise.all(pending.splice(0)) }
}

async function docxXml(w, buf) {
  const zip = await w.JSZip.loadAsync(buf)
  return zip.file('word/document.xml').async('string')
}

// ── Claude ─────────────────────────────────────────────────────────────────

{
  const codeGroup = (lang, code) => `<div role="group" aria-label="${lang} code"><div class="head"><span>${lang}</span><button aria-label="Copy to clipboard">⧉</button></div><pre><code class="language-${lang}">${esc(code)}</code></pre></div>`
  const html = `<!DOCTYPE html><html><head><title>Code samples test - Claude</title></head><body>
  <header><div class="actions"><button>Share</button></div></header>
  <main><div class="scroller">
    <article aria-label="Message 1 of 4"><h2 class="sr-only">You said: Write Java</h2><div data-testid="user-message"><p class="whitespace-pre-wrap">Write Java and Python
please</p></div><div role="toolbar"><button>Edit</button></div></article>
    <article aria-label="Message 2 of 4"><h2 class="sr-only">Claude responded: Java</h2><div data-is-streaming="false" class="font-claude-response"><div class="standard-markdown">
      <h3>Java: Hello World</h3>${codeGroup('java', JAVA)}<p>And <strong>Python</strong>:</p>${codeGroup('python', PY)}
      <table><thead><tr><th>Lang</th><th>Output</th></tr></thead><tbody><tr><td>Java</td><td>Hello &amp; bye</td></tr></tbody></table>
    </div></div><div role="toolbar"><button>Copy</button><button>Retry</button></div></article>
    <article aria-label="Message 3 of 4"><h2 class="sr-only">You said: thanks</h2><div data-testid="user-message"><p>Thanks!</p></div></article>
    <article aria-label="Message 4 of 4"><h2 class="sr-only">Claude responded</h2><div data-is-streaming="true" class="font-claude-response"><div class="standard-markdown"><p>You're welcome</p></div></div></article>
  </div></main></body></html>`
  const { w, GCS, downloads, flush } = setup('https://claude.ai/chat/12886e9f-c000-4562-8f2c-4f00003bfea2', html, 'claude')

  assert(GCS.site.id === 'claude' && GCS.settings.assistantLabel === 'Claude', 'claude: site and label')
  assert(GCS.getTitle() === 'Code samples test', 'claude: title')
  assert(GCS.getChatId() === '12886e9f-c000-4562-8f2c-4f00003bfea2', 'claude: chat id')
  const turns = GCS.extractTurns()
  assert(turns.length === 2, 'claude: two turns')
  assert(turns[0].prompt.text === 'Write Java and Python\nplease', 'claude: prompt text keeps lines')
  const reply = turns[0].reply.content.outerHTML
  assert(reply.includes('language-java') && reply.includes(esc(JAVA).replace(/"/g, '"')), 'claude: java code block')
  assert(!/Copy to clipboard|You said|responded|Retry/.test(reply), 'claude: no widgets or hidden headings')
  assert(turns[0].reply.content.querySelectorAll('pre').length === 2, 'claude: two code blocks')
  assert(turns[1].reply.pending === true && turns[0].reply.pending === false, 'claude: streaming state')
  assert(GCS.topBarSlot()?.before?.textContent === 'Share', 'claude: Export button goes before Share')

  await GCS.runExport('markdown'); await flush()
  const md = downloads.at(-1)
  assert(md.name === 'Code samples test.md', 'claude: md file name')
  assert(md.text.includes(`\`\`\`java\n${JAVA}\n\`\`\``) && md.text.includes(`\`\`\`python\n${PY}\n\`\`\``), 'claude: md code exact')
  assert(md.text.indexOf('Write Java') < md.text.indexOf('Hello World') && md.text.indexOf('Hello World') < md.text.indexOf('Thanks!'), 'claude: md order')
  assert(md.text.includes('## Claude') && md.text.includes('| Java | Hello & bye |'), 'claude: md labels and table')

  await GCS.runExport('docx'); await flush()
  const d = downloads.at(-1)
  assert(d.name === 'Code samples test.docx' && d.buf[0] === 0x50 && d.buf[1] === 0x4B, 'claude: docx is a zip package')
  const xml = await docxXml(w, d.buf)
  assert(xml.includes('System.out.println(&quot;Hello, World!&quot;);') && xml.includes('# a &lt; b &amp;&amp; &quot;q&quot;'), 'claude: docx code text')
  assert(xml.indexOf('Write Java') < xml.indexOf('Thanks!'), 'claude: docx order')

  // Selected messages only: second turn
  const sel = new w.Map([[turns[0].id, { selected: false }], [turns[1].id, { selected: true, prompt: true, reply: true, images: true }]])
  await GCS.runExport('docx', { selection: sel, turns }); await flush()
  const xml2 = await docxXml(w, downloads.at(-1).buf)
  assert(!xml2.includes('Write Java') && xml2.includes('Thanks!'), 'claude: docx follows the selection')
}

// ── DeepSeek ───────────────────────────────────────────────────────────────

{
  const N = 12 // messages: 6 prompts, 6 replies
  const msgHtml = (i) => {
    if (i % 2 === 0) return `<div data-virtual-list-item-key="${-(i + 2)}" class="_9663006"><div class="ds-message"><div class="fbb737a4"><div class="ds-collapsible-text"><div><span>Prompt ${i / 2 + 1}</span></div></div></div></div></div>`
    const lang = i === 1 ? 'java' : 'python'
    const code = i === 1 ? JAVA : PY
    const banner = `<div class="md-code-block-banner-wrap"><div class="md-code-block-banner"><div><span class="d813de27">${lang}</span></div><div class="_246a029"><div class="efa13877"><div role="button">Copy</div><div role="button">Download</div></div></div></div></div>`
    const think = i === 1 ? '<div class="think"><div class="ds-markdown"><p>Let me think about the classic HelloWorld example here.</p></div></div>' : ''
    return `<div data-virtual-list-item-key="${i + 1}" class="_4f9bf79"><div class="ds-message">${think}<div class="ds-markdown ds-assistant-message-main-content"><h3><span>Reply ${(i + 1) / 2}</span></h3><div class="md-code-block">${banner}<pre>${esc(code)}</pre></div></div></div><div class="ds-flex"><div role="button"></div><div role="button"></div></div></div>`
  }
  const html = `<!DOCTYPE html><html><head><title>ChatBinder test code blocks - DeepSeek</title></head><body><div class="ds-virtual-list ds-scroll-area"><div class="ds-virtual-list-items"><div class="ds-virtual-list-visible-items"></div></div></div></body></html>`
  const { w, GCS, downloads, flush } = setup('https://chat.deepseek.com/a/chat/s/ee2f6db5-c667-4592-aa75-567d0770de3e', html, 'deepseek')
  const doc = w.document
  const scroller = doc.querySelector('.ds-virtual-list')
  const visible = doc.querySelector('.ds-virtual-list-visible-items')
  // A virtual list: 3 messages in the page at a time, chosen by scrollTop
  let top = 0
  const ROW = 100
  const VIEW = 250
  const render = () => {
    const first = Math.min(N - 3, Math.floor(top / ROW))
    visible.replaceChildren()
    for (let i = first; i < first + 3; i++) visible.insertAdjacentHTML('beforeend', msgHtml(i))
  }
  Object.defineProperty(scroller, 'scrollTop', { get: () => top, set: (v) => { top = Math.max(0, Math.min(v, N * ROW - VIEW)); render() } })
  Object.defineProperty(scroller, 'scrollHeight', { get: () => N * ROW })
  Object.defineProperty(scroller, 'clientHeight', { get: () => VIEW })
  scroller.scrollTop = N * ROW // start at the bottom, like a chat

  assert(GCS.site.id === 'deepseek' && GCS.settings.assistantLabel === 'DeepSeek', 'deepseek: site and label')
  assert(GCS.getTitle() === 'ChatBinder test code blocks', 'deepseek: title')
  const before = GCS.extractTurns()
  assert(before.length === 2, 'deepseek: only visible messages before a full load')

  await GCS.loadAllTurns()
  const turns = GCS.extractTurns()
  assert(turns.length === 6, 'deepseek: full load collects every message from the virtual list')
  assert(turns.map(t => t.prompt.text).join(',') === 'Prompt 1,Prompt 2,Prompt 3,Prompt 4,Prompt 5,Prompt 6', 'deepseek: page order kept')
  const r1 = turns[0].reply
  assert(r1.content.querySelector('pre code.language-java')?.textContent === JAVA, 'deepseek: java code exact, language from banner')
  assert(!/Copy|Download/.test(r1.content.textContent), 'deepseek: banner buttons left out')
  assert(r1.thoughts?.textContent.includes('classic HelloWorld'), 'deepseek: DeepThink text as thinking')

  await GCS.runExport('docx'); await flush()
  const d = downloads.at(-1)
  assert(d.name === 'ChatBinder test code blocks.docx', 'deepseek: docx name from title')
  const xml = await docxXml(w, d.buf)
  assert((xml.match(/Prompt \d/g) || []).length === 6 && xml.indexOf('Prompt 1') < xml.indexOf('Prompt 6'), 'deepseek: docx has all six prompts in order')
  assert(xml.includes('public class HelloWorld {'), 'deepseek: docx code')
}
