// claude.ai: reads the conversation from the page.
// Each message is an <article> (aria-label "Message N of M"); prompts sit in
// [data-testid="user-message"], replies in .font-claude-response with
// .standard-markdown content and data-is-streaming while they stream. Code
// blocks are role="group" aria-label="<lang> code" (Added 2026-12-02).
(() => {
  const GCS = globalThis.GCS
  if (GCS.site?.id !== 'claude') return

  const USER = '[data-testid="user-message"]'
  const REPLY = '.font-claude-response, .font-claude-message, [data-is-streaming]'
  const MARKDOWN = '.standard-markdown, .progressive-markdown'
  const CODE_GROUP = '[role="group"][aria-label$=" code" i]'

  GCS.extraRemove = [GCS.extraRemove, '.sr-only', '[role="toolbar"]', '[role="status"]', '[data-testid="action-bar-copy"]'].filter(Boolean).join(',')

  // Code blocks: the code element only, language from the group label
  GCS.sanitizeHooks.push((el) => {
    if (!el.matches(CODE_GROUP)) return null
    const code = el.querySelector('pre code') || el.querySelector('code') || el.querySelector('pre')
    if (!code) return null
    const lang = (el.getAttribute('aria-label') || '').replace(/\s*code$/i, '').trim().toLowerCase()
    return [GCS.makePre(code.textContent, lang)]
  })

  function messageEls() {
    const articles = Array.from(document.querySelectorAll('article')).filter(a => !a.parentElement.closest('article')
      && (a.querySelector(`${USER}, ${REPLY}, ${MARKDOWN}`) || /\d+\D+\d+/.test(a.getAttribute('aria-label') || '')))
    if (articles.length) return articles
    // Layout without <article>: the prompt and reply containers themselves
    return Array.from(document.querySelectorAll(`${USER}, .font-claude-response, .font-claude-message`))
      .filter(el => !el.parentElement.closest(`${USER}, .font-claude-response, .font-claude-message`))
  }

  function roleOf(el, i) {
    if (el.matches(USER) || el.querySelector(USER)) return 'user'
    if (el.matches(REPLY) || el.querySelector(REPLY) || el.querySelector(MARKDOWN)) return 'assistant'
    const label = el.querySelector('h1, h2, h3, .sr-only')?.textContent || ''
    if (/^you said/i.test(label.trim())) return 'user'
    if (/responded/i.test(label)) return 'assistant'
    return i % 2 === 0 ? 'user' : 'assistant'
  }

  function replyContent(el, images) {
    const host = el.matches(REPLY) ? el : (el.querySelector('.font-claude-response, .font-claude-message') || el)
    const parts = Array.from(host.querySelectorAll(MARKDOWN)).filter(p => !p.parentElement.closest(MARKDOWN))
    if (!parts.length) return GCS.cleanTree(host, images)
    const out = document.createElement('div')
    out.className = 'ce-content'
    for (const p of parts) out.append(...GCS.cleanTree(p, images).childNodes)
    return out
  }

  function readMessage(el, i) {
    const role = roleOf(el, i)
    const id = `claude-${i}`
    if (role === 'user') {
      const um = el.matches(USER) ? el : el.querySelector(USER)
      const text = GCS.plainText(um || el)
      const images = GCS.pictures(el, REPLY)
      return { id, role, prompt: (text || images.length) ? { text, images, files: [] } : null }
    }
    const images = []
    const content = replyContent(el, images)
    const pending = el.matches('[data-is-streaming="true"]') || !!el.querySelector('[data-is-streaming="true"]')
    return {
      id,
      role,
      reply: { content, images, thoughts: null, sources: [], text: content.textContent.replace(/\s+/g, ' ').trim(), pending },
    }
  }

  GCS.getChatId = () => (location.pathname.match(/\/chat\/([\w-]+)/) || [])[1] || ''

  GCS.extractTurns = () => GCS.groupTurns(messageEls().map(readMessage).filter(m => m.prompt || m.reply))
  GCS.extractTurnsAsync = async () => GCS.extractTurns()

  GCS.getTitle = () => {
    let t = document.title.replace(/\s*[-–|]\s*Claude\s*$/i, '').trim()
    if (!t || /^claude$/i.test(t)) {
      const first = document.querySelector(USER)
      t = GCS.plainText(first).split('\n')[0].slice(0, 60)
    }
    return t || 'Claude chat'
  }

  GCS.getModel = () => {
    const el = document.querySelector('[data-testid="model-selector-dropdown"]')
    return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''
  }

  GCS.isChatPage = () => !!GCS.getChatId() || messageEls().length > 0
  GCS.turnCount = () => messageEls().length
  GCS.SEL = { ...GCS.SEL, turn: 'article' }

  GCS.loadAllTurns = async (onProgress) => {
    const first = messageEls()[0]
    await GCS.scrollToLoadAll(GCS.findScroller(first), () => messageEls().length, onProgress)
  }

  GCS.signature = () => {
    const els = messageEls()
    const streaming = !!document.querySelector('[data-is-streaming="true"]')
    return `${location.pathname}|${els.length}|${streaming ? 'p' : 'c'}`
  }

  // Export button just before Claude's Share button in the chat header
  GCS.topBarSlot = () => {
    const share = Array.from(document.querySelectorAll('header button, [data-testid*="share" i]'))
      .find(b => /^share$/i.test(b.textContent.trim()) && b.offsetParent !== null)
    return share?.parentElement ? { parent: share.parentElement, before: share } : null
  }

  GCS.isDark = () => GCS.backgroundIsDark(document.querySelector('main') || document.body)
})()
