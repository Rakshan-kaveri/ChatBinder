// Which chat site this content script runs on. Loaded first: the shared
// scripts (core, extract, convert, exporters, ui) read GCS.site for names,
// labels and where settings are stored. Gemini keeps its original storage key.
(() => {
  const GCS = (globalThis.GCS = globalThis.GCS || {})
  const host = location.hostname
  const SITES = {
    'gemini.google.com': { id: 'gemini', name: 'Gemini', settingsKey: 'settings' },
    'claude.ai': { id: 'claude', name: 'Claude', settingsKey: 'settings_claude' },
    'chat.deepseek.com': { id: 'deepseek', name: 'DeepSeek', settingsKey: 'settings_deepseek' },
  }
  GCS.site = SITES[host] || { id: 'gemini', name: 'Gemini', settingsKey: 'settings' }
})()
