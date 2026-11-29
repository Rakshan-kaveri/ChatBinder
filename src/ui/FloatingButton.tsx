import { useEffect, useState } from 'preact/hooks'
import { getChatIdFromUrl } from '../page'
import { usePdfSettings } from './PdfSettingsSection'
import { OPEN_SELECTOR_EVENT } from './SelectorPanel'

/**
 * Fallback for layouts where the header slot next to Share is missing
 * (some A/B variants, very old layouts). Hidden whenever the header button
 * is on the page.
 */
export function FloatingButton() {
    const [settings] = usePdfSettings()
    const [, tick] = useState(0)

    useEffect(() => {
        const id = setInterval(() => tick(n => n + 1), 1000)
        return () => clearInterval(id)
    }, [])

    if (!settings.showFloatingButton) return null
    if (!getChatIdFromUrl() && !location.pathname.startsWith('/share')) return null
    const headerButton = document.querySelector('.ce-header-btn')
    if (headerButton && (headerButton as HTMLElement).offsetParent !== null) return null

    return (
        <button className="ce-root ce-fab" title="Export chat" onClick={() => window.dispatchEvent(new Event(OPEN_SELECTOR_EVENT))}>
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3v9.5M6.25 9 10 12.75 13.75 9M4 15.5h12" /></svg>
            Export
        </button>
    )
}
