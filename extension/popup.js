// One popup for both sites: shows the actions for the site in the active tab.
const SITES = {
  chatgpt: { test: url => /^https:\/\/(chatgpt\.com|chat\.openai\.com)\//.test(url || ''), type: 'ce-cmd', name: 'ChatGPT' },
  gemini: { test: url => /^https:\/\/gemini\.google\.com\//.test(url || ''), type: 'gcs-cmd', name: 'Gemini' },
}

async function main() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  const site = Object.keys(SITES).find(key => SITES[key].test(tab?.url))
  document.getElementById(site ? `on-${site}` : 'off-chat').hidden = false

  document.querySelectorAll('[data-cmd]').forEach((button) => {
    button.addEventListener('click', async () => {
      const { type, name } = SITES[button.dataset.site]
      try {
        await chrome.tabs.sendMessage(tab.id, { type, cmd: button.dataset.cmd })
        window.close()
      }
      catch {
        button.closest('main').querySelector('.hint').textContent = `Reload the ${name} tab once, then try again.`
      }
    })
  })

  const open = (url) => {
    chrome.tabs.create({ url })
    window.close()
  }
  document.getElementById('open-chatgpt').addEventListener('click', () => open('https://chatgpt.com/'))
  document.getElementById('open-gemini').addEventListener('click', () => open('https://gemini.google.com/app'))
}

main()
