import { useEffect, useState } from 'preact/hooks'
import { defaultPdfSettings, getPdfSettings, setPdfSettings } from '../utils/pdfSettings'
import type { PdfSettings } from '../utils/pdfSettings'
import { Toggle } from './Toggle'

export function usePdfSettings(): [PdfSettings, (patch: Partial<PdfSettings>) => void] {
    const [settings, setSettings] = useState<PdfSettings>(getPdfSettings)
    useEffect(() => {
        const onChange = (e: Event) => setSettings((e as CustomEvent<PdfSettings>).detail)
        window.addEventListener('ce-pdf-settings', onChange)
        return () => window.removeEventListener('ce-pdf-settings', onChange)
    }, [])
    const update = (patch: Partial<PdfSettings>) => setPdfSettings({ ...getPdfSettings(), ...patch })
    return [settings, update]
}

function Row({ label, hint, children }: { label: string, hint?: string, children: any }) {
    return (
        <div className="ce-pdf-row" title={hint}>
            <span className="ce-pdf-label">{label}</span>
            <span className="ce-pdf-control">{children}</span>
        </div>
    )
}

export function PdfSettingsSection() {
    const [s, update] = usePdfSettings()

    const toggle = (key: keyof PdfSettings, label: string, hint?: string) => (
        <Row label={label} hint={hint}>
            <Toggle label="" checked={s[key] as boolean} onCheckedUpdate={v => update({ [key]: v } as Partial<PdfSettings>)} />
        </Row>
    )

    return (
        <div className="ce-setting-card ce-pdf-card">
            <div style={{ width: '100%' }}>
                <dt className="ce-setting-title">PDF Export</dt>
                <dd className="ce-setting-desc">Unlimited. PDF opens in a print tab — choose “Save as PDF”.</dd>
                <dd className="ce-pdf-grid">
                    <Row label="Page format">
                        <select className="ce-select" value={s.pageFormat} onChange={e => update({ pageFormat: e.currentTarget.value as PdfSettings['pageFormat'] })}>
                            {['A4', 'Letter', 'Legal', 'A3', 'A5'].map(v => <option key={v} value={v}>{v}</option>)}
                        </select>
                    </Row>
                    <Row label="Page margin">
                        <select className="ce-select" value={s.pageMargin} onChange={e => update({ pageMargin: e.currentTarget.value as PdfSettings['pageMargin'] })}>
                            <option value="none">Minimal</option>
                            <option value="narrow">Narrow</option>
                            <option value="normal">Normal</option>
                            <option value="wide">Wide</option>
                        </select>
                    </Row>
                    <Row label="Font">
                        <select className="ce-select" value={s.fontFamily} onChange={e => update({ fontFamily: e.currentTarget.value as PdfSettings['fontFamily'] })}>
                            <option value="system">System</option>
                            <option value="sans">Sans-serif</option>
                            <option value="serif">Serif</option>
                            <option value="mono">Monospace</option>
                        </select>
                    </Row>
                    <Row label={`Font size (${s.fontSize}px)`}>
                        <input type="range" className="ce-range" min="9" max="20" step="1" value={s.fontSize} onInput={e => update({ fontSize: Number(e.currentTarget.value) })} />
                    </Row>
                    {toggle('includeImages', 'Include images', 'Uploaded, generated and chart images')}
                    {toggle('darkMode', 'Dark mode')}
                    {toggle('pageBreakPerPrompt', 'Page break per prompt', 'Each of your prompts starts on a new page')}
                    {toggle('tableOfContents', 'Table of contents')}
                    {toggle('showTitle', 'Title')}
                    {toggle('showDate', 'Date & time')}
                    {toggle('showModel', 'Model name')}
                    {toggle('showLink', 'Conversation link')}
                    {toggle('showMessageTime', 'Message timestamps')}
                    {toggle('showRoleLabels', 'Role labels')}
                    {s.showRoleLabels && (
                        <Row label="Labels">
                            <span className="ce-pdf-labels">
                                <input className="ce-input" value={s.userLabel} placeholder="You" onChange={e => update({ userLabel: e.currentTarget.value })} />
                                <input className="ce-input" value={s.assistantLabel} placeholder="ChatGPT" onChange={e => update({ assistantLabel: e.currentTarget.value })} />
                            </span>
                        </Row>
                    )}
                    {toggle('removeIcons', 'Remove icons')}
                    {toggle('removePageNumber', 'Remove page numbers')}
                    {toggle('autoClosePrintTab', 'Close print tab after saving')}
                    {toggle('showFloatingButton', 'Show Export button when the header has no room', 'A small button at the top right, used only on layouts without the header slot')}
                    <div className="ce-pdf-row">
                        <button className="ce-button" onClick={() => setPdfSettings(defaultPdfSettings)}>Reset PDF settings</button>
                    </div>
                </dd>
            </div>
        </div>
    )
}
