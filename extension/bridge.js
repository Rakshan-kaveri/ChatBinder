// Runs in the extension's isolated world on chatgpt.com. Relays messages
// between the exporter (page MAIN world), the popup and the background worker.
(() => {
  const mark = () => document.documentElement.setAttribute('data-ce-extension', '1')
  mark()
  // ChatGPT can rewrite <html> attributes while it hydrates; put the mark back.
  new MutationObserver(() => {
    if (!document.documentElement.hasAttribute('data-ce-extension')) mark()
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-ce-extension'] })

  // Page -> background: open the print page with the PDF-ready HTML.
  window.addEventListener('message', (event) => {
    if (event.source !== window) return
    const data = event.data
    if (!data || data.source !== 'ce-page' || data.type !== 'print-pdf') return
    if (typeof data.html !== 'string' || typeof data.title !== 'string') return
    chrome.runtime.sendMessage({
      type: 'ce-print',
      html: data.html,
      title: data.title,
      autoClose: data.autoClose !== false,
    })
  })

  // Popup -> page: commands such as "open selector" or "quick PDF".
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type !== 'ce-cmd') return
    window.postMessage({ source: 'ce-bridge', cmd: message.cmd }, location.origin)
    sendResponse({ ok: true })
  })
})()
