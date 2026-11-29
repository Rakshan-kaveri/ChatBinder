// Holds PDF jobs until the print page picks them up.
const jobs = new Map()

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'ce-print' && sender.tab) {
    const id = crypto.randomUUID()
    jobs.set(id, { html: message.html, title: message.title, autoClose: message.autoClose })
    // Keep it a few minutes so a reload of the print tab still works.
    setTimeout(() => jobs.delete(id), 5 * 60 * 1000)
    chrome.tabs.create({
      url: chrome.runtime.getURL(`print.html?id=${id}`),
      index: sender.tab.index + 1,
      openerTabId: sender.tab.id,
    })
    return
  }

  if (message?.type === 'ce-get-print' && sender.url?.startsWith(chrome.runtime.getURL('print.html'))) {
    sendResponse(jobs.get(message.id) ?? null)
  }
})
