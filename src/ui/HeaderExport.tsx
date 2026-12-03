import { createPortal } from 'preact/compat'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { exportToHtml } from '../exporter/html'
import { exportToJson } from '../exporter/json'
import { exportToMarkdown } from '../exporter/markdown'
import { exportToPdf } from '../exporter/pdf'
import { exportToDocx } from '../exporter/docx'
import { exportToText } from '../exporter/text'
import { getCurrentChatId } from '../api'
import { KEY_INCLUDE_PARTS, defaultInclude, filterFromDefaults, isFullInclude, withSelection } from '../utils/selection'
import type { IncludeParts } from '../utils/selection'
import { ScriptStorage } from '../utils/storage'
import { SettingProvider, useSettingContext } from './SettingContext'
import { SettingDialog } from './SettingDialog'
import { OPEN_SELECTOR_EVENT } from './SelectorPanel'

const Icon = {
    export: <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3v9.5M6.25 9 10 12.75 13.75 9M4 15.5h12" /></svg>,
    select: <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="14" height="14" rx="3.5" /><path d="m7 10.2 2.1 2.1L13.2 8" /></svg>,
    pdf: <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M11.5 2.75H6A2 2 0 0 0 4 4.75v10.5a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7.25z" /><path d="M11.5 2.75v4.5H16" /><path d="M7.25 11h5.5M7.25 14h3.5" /></svg>,
    md: <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="4.5" width="15" height="11" rx="2.5" /><path d="M5.5 12.5v-5l2 2.5 2-2.5v5M13 7.5v5M11.5 11l1.5 1.5 1.5-1.5" /></svg>,
    word: <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M11.5 2.75H6A2 2 0 0 0 4 4.75v10.5a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7.25z" /><path d="M11.5 2.75v4.5H16" /><path d="m6.75 10.5 1 4 1.25-3 1.25 3 1-4" /></svg>,
    html: <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m7 6-4 4 4 4M13 6l4 4-4 4" /></svg>,
    copy: <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="7" width="10" height="10" rx="2.5" /><path d="M13 4.5A1.5 1.5 0 0 0 11.5 3h-6A2.5 2.5 0 0 0 3 5.5v6A1.5 1.5 0 0 0 4.5 13" /></svg>,
    json: <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3.5c-1.5 0-2 .75-2 2v2c0 1-.75 2-2 2.5 1.25.5 2 1.5 2 2.5v2c0 1.25.5 2 2 2M13 3.5c1.5 0 2 .75 2 2v2c0 1 .75 2 2 2.5-1.25.5-2 1.5-2 2.5v2c0 1.25-.5 2-2 2" /></svg>,
    settings: <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="2.5" /><path d="M10 2.5v1.75M10 15.75v1.75M17.5 10h-1.75M4.25 10H2.5M15.3 4.7l-1.24 1.24M5.94 14.06 4.7 15.3M15.3 15.3l-1.24-1.24M5.94 5.94 4.7 4.7" /></svg>,
}

/** One-click exports follow the panel's Include switches (prompts, replies, images). */
export async function withIncludeDefaults<T>(fn: () => Promise<T>): Promise<T> {
    const include: IncludeParts = { ...defaultInclude, ...ScriptStorage.get<IncludeParts>(KEY_INCLUDE_PARTS) }
    if (isFullInclude(include)) return fn()
    const chatId = await getCurrentChatId()
    return withSelection(chatId, filterFromDefaults(include), fn)
}

export function showToast(text: string) {
    let el = document.getElementById('ce-toast')
    if (!el) {
        el = document.createElement('div')
        el.id = 'ce-toast'
        el.className = 'ce-toast'
        document.body.append(el)
    }
    el.textContent = text
    el.classList.remove('ce-toast-show')
    void el.offsetWidth
    el.classList.add('ce-toast-show')
    clearTimeout((el as any)._t)
    ;(el as any)._t = setTimeout(() => el!.classList.remove('ce-toast-show'), 2600)
}

interface MenuProps {
    anchor: HTMLElement
    onClose: () => void
    onSettings: () => void
}

function ExportMenu({ anchor, onClose, onSettings }: MenuProps) {
    const { format, enableMeta, exportMetaList } = useSettingContext()
    const ref = useRef<HTMLDivElement>(null)
    const [pos, setPos] = useState({ top: 0, right: 0 })

    useLayoutEffect(() => {
        const r = anchor.getBoundingClientRect()
        setPos({ top: r.bottom + 6, right: Math.max(8, window.innerWidth - r.right) })
    }, [anchor])

    useEffect(() => {
        const onDown = (e: PointerEvent) => {
            if (!ref.current?.contains(e.target as Node) && !anchor.contains(e.target as Node)) onClose()
        }
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
        document.addEventListener('pointerdown', onDown, true)
        document.addEventListener('keydown', onKey)
        window.addEventListener('resize', onClose)
        return () => {
            document.removeEventListener('pointerdown', onDown, true)
            document.removeEventListener('keydown', onKey)
            window.removeEventListener('resize', onClose)
        }
    }, [anchor, onClose])

    const run = (fn: () => Promise<unknown>, done?: string) => async () => {
        onClose()
        try {
            const ok = await withIncludeDefaults(fn)
            if (ok !== false && done) showToast(done)
        }
        catch (e) {
            console.error('[Exporter]', e)
            showToast('Export failed')
        }
    }
    const metaList = enableMeta ? exportMetaList : []

    const items: Array<{ icon: any, label: string, hint?: string, onClick: () => void } | 'sep'> = [
        { icon: Icon.select, label: 'Select messages…', onClick: () => {
            onClose()
            window.dispatchEvent(new Event(OPEN_SELECTOR_EVENT))
        } },
        'sep',
        { icon: Icon.pdf, label: 'Download PDF', onClick: run(() => exportToPdf(format), 'Choose “Save as PDF” in the print dialog') },
        { icon: Icon.md, label: 'Markdown', hint: '.md', onClick: run(() => exportToMarkdown(format, metaList)) },
        { icon: Icon.html, label: 'HTML', hint: '.html', onClick: run(() => exportToHtml(format, metaList)) },
        { icon: Icon.word, label: 'Word', hint: '.docx', onClick: run(() => exportToDocx(format), 'Word file downloaded') },
        { icon: Icon.json, label: 'JSON', hint: '.json', onClick: run(() => exportToJson(format)) },
        { icon: Icon.copy, label: 'Copy as text', onClick: run(() => exportToText(), 'Copied to clipboard') },
        'sep',
        { icon: Icon.settings, label: 'Export settings', onClick: () => {
            onClose()
            onSettings()
        } },
    ]

    return createPortal(
        <div ref={ref} className="ce-root ce-pop" role="menu" style={{ top: `${pos.top}px`, right: `${pos.right}px` }}>
            {items.map((item, i) => item === 'sep'
                // eslint-disable-next-line react/no-array-index-key
                ? <div key={i} className="ce-pop-sep" />
                : (
                        <button key={item.label} role="menuitem" className="ce-pop-item" onClick={item.onClick}>
                            <span className="ce-pop-icon">{item.icon}</span>
                            <span className="ce-pop-label">{item.label}</span>
                            {item.hint && <span className="ce-pop-hint">{item.hint}</span>}
                        </button>
                    ))}
        </div>,
        document.body,
    )
}

function HeaderExportInner() {
    const btn = useRef<HTMLButtonElement>(null)
    const [open, setOpen] = useState(false)
    const [settingOpen, setSettingOpen] = useState(false)
    const close = useCallback(() => setOpen(false), [])

    return (
        <>
            <button
                ref={btn}
                className="ce-header-btn"
                aria-haspopup="menu"
                aria-expanded={open}
                data-state={open ? 'open' : 'closed'}
                title="Export chat"
                onClick={() => setOpen(!open)}
            >
                {Icon.export}
                <span className="ce-header-btn-text">Export</span>
            </button>
            {open && btn.current && <ExportMenu anchor={btn.current} onClose={close} onSettings={() => setSettingOpen(true)} />}
            <SettingDialog open={settingOpen} onOpenChange={setSettingOpen} />
        </>
    )
}

/** Export button that sits in ChatGPT's top bar, next to Share. */
export function HeaderExport() {
    return (
        <SettingProvider>
            <HeaderExportInner />
        </SettingProvider>
    )
}
