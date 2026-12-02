// ChatBinder background service worker, shared by all sites.
//
// ChatGPT (messages "ce-*"): holds PDF jobs until print.html picks them up.
// Gemini, Claude, DeepSeek (messages "gcs-*"): holds PDF/PNG jobs for
// gemini/print.html, and downloads Gemini images from Google's image CDN so
// they can be embedded.

// ── ChatGPT ────────────────────────────────────────────────────────────────
const gptJobs = new Map()

function handleChatGPT(message, sender, sendResponse) {
  if (message?.type === 'ce-print' && sender.tab) {
    const id = crypto.randomUUID()
    gptJobs.set(id, { html: message.html, title: message.title, autoClose: message.autoClose })
    // Keep it a few minutes so a reload of the print tab still works.
    setTimeout(() => gptJobs.delete(id), 5 * 60 * 1000)
    chrome.tabs.create({
      url: chrome.runtime.getURL(`print.html?id=${id}`),
      index: sender.tab.index + 1,
      openerTabId: sender.tab.id,
    })
    return true
  }

  if (message?.type === 'ce-get-print' && sender.url?.startsWith(chrome.runtime.getURL('print.html'))) {
    sendResponse(gptJobs.get(message.id) ?? null)
    return true
  }
  return false
}

// ── Gemini ─────────────────────────────────────────────────────────────────
// Why the redirect tracking: uploaded photos appear in Gemini as
// lh3.googleusercontent.com/gg/... URLs. Google only lets <img> loads through
// that /gg/ redirect; any fetch() of it fails. The final /rd-gg/... URL it
// redirects to downloads fine. So we watch the redirects that the page's own
// image loads make (webRequest, read-only) and fetch the final URL.
const geminiJobs = new Map()
const redirects = new Map()
const GEMINI_PRINT = 'gemini/print.html'

function remember(from, to) {
  redirects.set(from, to)
  chrome.storage.session.set({ [`r:${from}`]: to }).catch(() => {})
}

chrome.webRequest.onBeforeRedirect.addListener(
  (d) => { if (d.redirectUrl) remember(d.url, d.redirectUrl) },
  { urls: ['https://*.googleusercontent.com/*'] },
)

async function redirectTarget(url, waitMs) {
  const end = Date.now() + waitMs
  while (true) {
    let to = redirects.get(url)
    if (!to) {
      const key = `r:${url}`
      to = (await chrome.storage.session.get(key).catch(() => ({})))[key]
    }
    if (to) {
      // Follow a chain of redirects, if any.
      let next = to
      for (let i = 0; i < 5 && redirects.get(next); i++) next = redirects.get(next)
      return next
    }
    if (Date.now() >= end) return null
    await new Promise(r => setTimeout(r, 150))
  }
}

function toBase64(buffer) {
  const bytes = new Uint8Array(buffer)
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

function allowedImageUrl(url) {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && (u.hostname.endsWith('.googleusercontent.com') || u.hostname === 'googleusercontent.com')
  }
  catch {
    return false
  }
}

async function download(url) {
  const r = await fetch(url, { credentials: 'include' })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  const type = (r.headers.get('content-type') || 'image/png').split(';')[0]
  if (!type.startsWith('image/')) throw new Error(`not an image (${type})`)
  return `data:${type};base64,${toBase64(await r.arrayBuffer())}`
}

async function fetchImage(url) {
  const errors = []
  const target = await redirectTarget(url, url.includes('/gg/') ? 3000 : 0)
  for (const u of [target, url].filter(Boolean)) {
    if (!allowedImageUrl(u)) continue
    try { return { dataUrl: await download(u) } }
    catch (e) { errors.push(`${u === target ? 'final' : 'direct'}: ${e?.message || e}`) }
  }
  return { error: errors.join('; ') || 'no redirect seen' }
}

const GCS_ORIGINS = new Set(['https://gemini.google.com', 'https://claude.ai', 'https://chat.deepseek.com'])

function handleGemini(message, sender, sendResponse) {
  const origin = sender.tab && sender.url ? new URL(sender.url).origin : ''
  const fromGemini = origin === 'https://gemini.google.com'
  const fromChatSite = GCS_ORIGINS.has(origin)

  if (message?.type === 'gcs-print' && fromChatSite) {
    const id = crypto.randomUUID()
    geminiJobs.set(id, { html: message.html, title: message.title, mode: message.mode, autoClose: message.autoClose })
    setTimeout(() => geminiJobs.delete(id), 5 * 60 * 1000)
    chrome.tabs.create({
      url: chrome.runtime.getURL(`${GEMINI_PRINT}?id=${id}`),
      index: sender.tab.index + 1,
      openerTabId: sender.tab.id,
    })
    sendResponse({ ok: true })
    return 'done'
  }

  if (message?.type === 'gcs-get-print' && sender.url?.startsWith(chrome.runtime.getURL(GEMINI_PRINT))) {
    sendResponse(geminiJobs.get(message.id) ?? null)
    return 'done'
  }

  if (message?.type === 'gcs-fetch-image' && fromGemini) {
    if (!allowedImageUrl(message.url)) {
      sendResponse({ error: 'blocked url' })
      return 'done'
    }
    fetchImage(message.url).then(sendResponse)
    return 'async'
  }
  return null
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (handleChatGPT(message, sender, sendResponse)) return
  // Returning true keeps sendResponse alive for the async image download.
  return handleGemini(message, sender, sendResponse) === 'async'
})
