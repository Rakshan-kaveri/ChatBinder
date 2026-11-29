import { useEffect, useState } from 'preact/hooks'
import { getChatIdFromUrl } from '../page'
import { usePdfSettings } from './PdfSettingsSection'
import { OPEN_SELECTOR_EVENT, QUICK_PDF_EVENT } from './SelectorPanel'

/** Floating EXPORT button: opens the message selector; ⤓ makes a PDF right away. */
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
            <button title="Select messages and export" onClick={() => window.dispatchEvent(new Event(OPEN_SELECTOR_EVENT))}>EXPORT</button>
            <button title="Save whole chat as PDF" onClick={() => window.dispatchEvent(new Event(QUICK_PDF_EVENT))}>PDF</button>
        </div>
    )
}
