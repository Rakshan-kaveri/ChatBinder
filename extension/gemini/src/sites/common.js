// Helpers for the Claude and DeepSeek site scripts.
(() => {
  const GCS = globalThis.GCS

  /** True when the element's (or page's) background is dark. */
  GCS.backgroundIsDark = (el = document.body) => {
    for (let node = el; node; node = node.parentElement) {
      const m = getComputedStyle(node).backgroundColor.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/)
      if (!m || (m[4] !== undefined && Number(m[4]) < 0.5)) continue
      const [r, g, b] = [m[1], m[2], m[3]].map(Number)
      return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 < 0.5
    }
    const html = document.documentElement
    return html.classList.contains('dark') || html.dataset.mode === 'dark' || html.dataset.theme === 'dark'
  }

  /** The nearest ancestor that scrolls vertically. */
  GCS.findScroller = (el) => {
    for (let node = el?.parentElement; node && node !== document.body; node = node.parentElement) {
      const oy = getComputedStyle(node).overflowY
      if ((oy === 'auto' || oy === 'scroll') && node.scrollHeight > node.clientHeight + 4) return node
    }
    return document.scrollingElement
  }

  /** Scrolls to the top until no more messages load, then back to the bottom. */
  GCS.scrollToLoadAll = async (scroller, count, onProgress) => {
    if (!scroller) return
    let last = count()
    let stable = 0
    for (let i = 0; i < 150 && stable < 3; i++) {
      scroller.scrollTop = 0
      scroller.dispatchEvent(new Event('scroll'))
      await GCS.sleep(stable ? 400 : 650)
      const n = count()
      if (n === last && scroller.scrollTop <= 2) stable++
      else { stable = 0; last = n; onProgress?.(n) }
    }
    scroller.scrollTop = scroller.scrollHeight
  }

  /**
   * Pairs a list of messages { id, role, prompt | reply } into turns: a prompt
   * and the reply after it. A reply without a prompt gets a turn of its own.
   */
  GCS.groupTurns = (messages) => {
    const turns = []
    let cur = null
    for (const m of messages) {
      if (m.role === 'user' || !cur || cur.reply) {
        cur = { id: m.id, index: turns.length, prompt: null, reply: null }
        turns.push(cur)
      }
      if (m.role === 'user') cur.prompt = m.prompt
      else cur.reply = m.reply
    }
    return turns.filter(t => t.prompt || t.reply)
  }

  /** Text of a user message, keeping its line breaks. */
  GCS.plainText = (el) => {
    if (!el) return ''
    const c = el.cloneNode(true)
    c.querySelectorAll('button, [role="button"], svg, style, script, .sr-only, [aria-hidden="true"]').forEach(n => n.remove())
    const ps = c.querySelectorAll('p')
    const text = ps.length ? Array.from(ps, p => p.textContent).join('\n') : c.textContent
    return text.replace(/ /g, ' ').replace(/[ \t]+\n/g, '\n').trim()
  }

  /** Page images inside `el` that are real pictures (not icons or avatars). */
  GCS.pictures = (el, exclude) => Array.from(el.querySelectorAll('img')).filter((img) => {
    if (exclude && img.closest(exclude)) return false
    const w = img.naturalWidth || img.width || 0
    return !(img.complete && w && w < 40)
  }).map(img => ({ el: img, ai: false }))
})()
