import { useEffect, useState } from 'preact/hooks'
import { getChatIdFromUrl } from '../page'
import { usePdfSettings } from './PdfSettingsSection'
import { OPEN_SELECTOR_EVENT, QUICK_PDF_EVENT } from './SelectorPanel'

/** Floating glass pill: Export opens the message selector, PDF saves the whole chat. */
export function FloatingButton() {
    const [settings] = usePdfSettings()
    const [path, setPath] = useState(location.pathname)

    useEffect(() => {
        // ChatGPT is a SPA; poll the path so the button follows navigation.
        const id = setInterval(() => setPath(location.pathname), 1000)
        return () => clearInterval(id)
    }, [])

    if (!settings.showFloatingButton) return null
    if (!getChatIdFromUrl() && !path.startsWith('/share')) return null

    return (
        <div className="ce-fab">
            <button className="ce-fab-main" title="Select messages and export" onClick={() => window.dispatchEvent(new Event(OPEN_SELECTOR_EVENT))}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5M5 21h14" /></svg>
                Export
            </button>
            <button className="ce-fab-pdf" title="Save whole chat as PDF" onClick={() => window.dispatchEvent(new Event(QUICK_PDF_EVENT))}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /></svg>
                PDF
            </button>
        </div>
    )
}
