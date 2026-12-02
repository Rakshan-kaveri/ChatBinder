// chat.deepseek.com: reads the conversation from the page.
// Messages live in a virtual list (.ds-virtual-list) whose items carry
// data-virtual-list-item-key; only the items near the viewport are in the
// page, so a full export scrolls through the list and collects them.
// Replies render in .ds-markdown (.ds-assistant-message-main-content for the
// answer); code blocks are .md-code-block with a banner (Added 2026-12-02).
(() => {
  const GCS = globalThis.GCS
  if (GCS.site?.id !== 'deepseek') return

  const ITEM = '[data-virtual-list-item-key]'
  const MAIN = '.ds-assistant-message-main-content'

  GCS.extraRemove = [GCS.extraRemove, '.md-code-block-banner-wrap', '.md-code-block-banner', '.ds-scroll-area__gutters', '[role="button"]'].filter(Boolean).join(',')

  // Code blocks: the <pre> text, language from the banner
  GCS.sanitizeHooks.push((el) => {
    if (!el.classList.contains('md-code-block')) return null
    const pre = el.querySelector('pre')
    if (!pre) return []
    let lang = ''
    const banner = el.querySelector('.md-code-block-banner, .md-code-block-banner-wrap')
    for (const span of banner ? banner.querySelectorAll('span') : []) {
      if (span.closest('[role="button"], button')) continue
      const t = span.textContent.trim()
      if (t && t.length < 30) { lang = t.toLowerCase(); break }
    }
    return [GCS.makePre(pre.textContent, lang)]
  })

  function items() {
    const list = Array.from(document.querySelectorAll(`.ds-virtual-list ${ITEM}, ${ITEM}`))
    const unique = list.filter((el, i) => list.indexOf(el) === i && el.querySelector('.ds-message'))
    if (unique.length) return unique
    // Without the virtual list: one item per message
    return Array.from(document.querySelectorAll('.ds-message')).map(m => m.parentElement)
  }

  function keyOf(item, i) {
    return item.getAttribute('data-virtual-list-item-key') ?? `m-${i}`
  }

  function isPending(item) {
    const all = items()
    if (all[all.length - 1] !== item) return false
    const msg = item.querySelector('.ds-message')
    // A finished reply gets an action bar (copy, regenerate…) beside it
    return !Array.from(item.children).some(c => c !== msg && c.querySelectorAll('[role="button"], button').length >= 2)
  }

  function readItem(item, i) {
    const id = `ds-${keyOf(item, i)}`
    const msg = item.querySelector('.ds-message') || item
    const mds = Array.from(msg.querySelectorAll('.ds-markdown')).filter(m => !m.parentElement.closest('.ds-markdown'))
    if (!mds.length) {
      const text = GCS.plainText(msg.querySelector('.ds-collapsible-text') || msg)
      const images = GCS.pictures(msg)
      return { id, role: 'user', prompt: (text || images.length) ? { text, images, files: [] } : null }
    }
    const main = mds.find(m => m.matches(MAIN)) || mds[mds.length - 1]
    const images = []
    const content = GCS.cleanTree(main, images)
    // DeepThink: the other markdown block(s) before the answer
    let thoughts = null
    const think = mds.filter(m => m !== main)
    if (think.length) {
      const t = document.createElement('div')
      t.className = 'ce-content'
      for (const m of think) t.append(...GCS.cleanTree(m, []).childNodes)
      t.querySelectorAll('img').forEach(im => im.remove())
      if (t.textContent.trim().length > 20) thoughts = t
    }
    return {
      id,
      role: 'assistant',
      reply: { content, images, thoughts, sources: [], text: content.textContent.replace(/\s+/g, ' ').trim(), pending: isPending(item) },
    }
  }

  function visibleMessages() {
    return items().map(readItem).filter(m => m.prompt || m.reply)
  }

  // Messages collected by a full scroll through the chat, in page order.
  // Later reads replace them in place and add new ones at the end.
  let cache = { chat: '', full: false, messages: new Map() }

  function remember(messages) {
    for (const m of messages) cache.messages.set(m.id, m)
  }

  GCS.getChatId = () => (location.pathname.match(/\/s\/([\w-]+)/) || [])[1] || ''

  GCS.extractTurns = () => {
    const visible = visibleMessages()
    if (!(cache.full && cache.chat === location.pathname)) return GCS.groupTurns(visible)
    remember(visible)
    return GCS.groupTurns(Array.from(cache.messages.values()))
  }
  GCS.extractTurnsAsync = async () => GCS.extractTurns()

  /** Scrolls through the whole list once, collecting every message. */
  GCS.loadAllTurns = async (onProgress) => {
    const first = items()[0]
    const scroller = first?.closest('.ds-virtual-list') || GCS.findScroller(first)
    if (!scroller) return
    cache = { chat: location.pathname, full: false, messages: new Map() }
    scroller.scrollTop = 0
    scroller.dispatchEvent(new Event('scroll'))
    await GCS.sleep(500)
    for (let i = 0; i < 400; i++) {
      remember(visibleMessages())
      onProgress?.(cache.messages.size)
      const before = scroller.scrollTop
      if (before + scroller.clientHeight >= scroller.scrollHeight - 2) break
      scroller.scrollTop = before + Math.max(200, scroller.clientHeight * 0.7)
      scroller.dispatchEvent(new Event('scroll'))
      await GCS.sleep(220)
      if (scroller.scrollTop === before) break
    }
    remember(visibleMessages())
    cache.full = true
    scroller.scrollTop = scroller.scrollHeight
  }

  GCS.getTitle = () => {
    let t = document.title.replace(/\s*[-–|]\s*DeepSeek.*$/i, '').trim()
    if (!t || /^deepseek/i.test(t)) {
      const first = items().map(readItem).find(m => m.prompt)
      t = (first?.prompt.text || '').split('\n')[0].slice(0, 60)
    }
    return t || 'DeepSeek chat'
  }

  GCS.getModel = () => ''

  GCS.isChatPage = () => !!GCS.getChatId() || items().length > 0
  GCS.turnCount = () => items().length
  GCS.SEL = { ...GCS.SEL, turn: ITEM }

  GCS.signature = () => {
    const all = items()
    const last = all[all.length - 1]
    return `${location.pathname}|${all.length}|${last ? keyOf(last, all.length - 1) : ''}|${last && isPending(last) ? 'p' : 'c'}`
  }

  // DeepSeek's chat header has no fixed action row; use the floating button
  GCS.topBarSlot = () => null

  GCS.isDark = () => GCS.backgroundIsDark(document.querySelector('.ds-virtual-list') || document.body)
})()
