// One popup for every site: shows the actions for the site in the active tab.
const SITES = {
  chatgpt: { test: url => /^https:\/\/(chatgpt\.com|chat\.openai\.com)\//.test(url || ''), type: 'ce-cmd', name: 'ChatGPT', section: 'on-chatgpt' },
  gemini: { test: url => /^https:\/\/gemini\.google\.com\//.test(url || ''), type: 'gcs-cmd', name: 'Gemini', section: 'on-gcs', hint: 'Or use the Export button in Gemini’s top bar' },
  claude: { test: url => /^https:\/\/claude\.ai\//.test(url || ''), type: 'gcs-cmd', name: 'Claude', section: 'on-gcs', hint: 'Or use the Export button next to Share in Claude' },
  deepseek: { test: url => /^https:\/\/chat\.deepseek\.com\//.test(url || ''), type: 'gcs-cmd', name: 'DeepSeek', section: 'on-gcs', hint: 'Or use the Export button at the top right of DeepSeek' },
}

async function main() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  const key = Object.keys(SITES).find(k => SITES[k].test(tab?.url))
  const site = key ? SITES[key] : null
  document.getElementById(site ? site.section : 'off-chat').hidden = false
  if (site?.hint) document.getElementById('gcs-hint').textContent = site.hint

  document.querySelectorAll('[data-cmd]').forEach((button) => {
    button.addEventListener('click', async () => {
      if (!site) return
      try {
        await chrome.tabs.sendMessage(tab.id, { type: site.type, cmd: button.dataset.cmd })
        window.close()
      }
      catch {
        button.closest('main').querySelector('.hint').textContent = `Reload the ${site.name} tab once, then try again.`
      }
    })
  })

  const open = (url) => {
    chrome.tabs.create({ url })
    window.close()
  }
  document.getElementById('open-chatgpt').addEventListener('click', () => open('https://chatgpt.com/'))
  document.getElementById('open-claude').addEventListener('click', () => open('https://claude.ai/new'))
  document.getElementById('open-gemini').addEventListener('click', () => open('https://gemini.google.com/app'))
  document.getElementById('open-deepseek').addEventListener('click', () => open('https://chat.deepseek.com/'))
}

main()
