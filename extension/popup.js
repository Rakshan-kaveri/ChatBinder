const isChatGPT = url => /^https:\/\/(chatgpt\.com|chat\.openai\.com)\//.test(url || '')

async function main() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  const onChat = tab && isChatGPT(tab.url)
  document.getElementById(onChat ? 'on-chat' : 'off-chat').hidden = false

  const send = async (cmd) => {
    try {
      await chrome.tabs.sendMessage(tab.id, { type: 'ce-cmd', cmd })
      window.close()
    }
    catch {
      document.querySelector('.hint').textContent = 'Reload the ChatGPT tab once, then try again.'
    }
  }

  document.getElementById('select')?.addEventListener('click', () => send('open-selector'))
  document.getElementById('quick')?.addEventListener('click', () => send('quick-pdf'))
  document.getElementById('open')?.addEventListener('click', () => {
    chrome.tabs.create({ url: 'https://chatgpt.com/' })
    window.close()
  })
}

main()
