import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { fetchConversation, getCurrentChatId, processConversation, shouldSkipMessageInExport } from '../api'
import { KEY_THINKING_ENABLED } from '../constants'
import i18n from '../i18n'
import { exportToHtml } from '../exporter/html'
import { exportToJson } from '../exporter/json'
import { exportToMarkdown } from '../exporter/markdown'
import { exportToPdf } from '../exporter/pdf'
import { exportToText } from '../exporter/text'
import { checkIfConversationStarted } from '../page'
import { withSelection } from '../utils/selection'
import { ScriptStorage } from '../utils/storage'
import type { ConversationNodeMessage } from '../api'
import { IconCross, IconSetting } from './Icons'
import { SettingProvider, useSettingContext } from './SettingContext'
import { SettingDialog } from './SettingDialog'
import './SelectorPanel.css'

type Format = 'pdf' | 'markdown' | 'html' | 'text' | 'json'
const KEY_LAST_FORMAT = 'exporter:selector_format'
const KEY_DOCK = 'exporter:selector_dock'

const FORMATS: Array<{ value: Format, label: string }> = [
    { value: 'pdf', label: 'PDF' },
    { value: 'markdown', label: 'Markdown' },
    { value: 'html', label: 'HTML' },
    { value: 'text', label: 'Text (copy)' },
    { value: 'json', label: 'JSON' },
]

interface Turn {
    key: string
    ids: string[]
    prompt: string
    reply: string
}

export const OPEN_SELECTOR_EVENT = 'ce-open-selector'
export const QUICK_PDF_EVENT = 'ce-quick-pdf'

function messageText(message: ConversationNodeMessage): string {
    const c = message.content
    if (c.content_type === 'text' || c.content_type === 'multimodal_text') {
        const parts = (c.parts ?? []) as Array<unknown>
        const text = parts.filter(p => typeof p === 'string').join(' ')
        const images = parts.filter(p => typeof p !== 'string').length
        return (text || '') + (images ? ` [${images} image${images > 1 ? 's' : ''}]` : '')
    }
    if (c.content_type === 'code' || c.content_type === 'execution_output') return c.text ?? ''
    return `[${c.content_type}]`
}

async function loadTurns(): Promise<{ chatId: string, turns: Turn[] }> {
    const chatId = await getCurrentChatId()
    const enableThinking = ScriptStorage.get<boolean>(KEY_THINKING_ENABLED) ?? false
    const conversation = processConversation(await fetchConversation(chatId), { enableThinking, canvasLabels: i18n.t })
    const turns: Turn[] = []
    let current: Turn | null = null
    for (const node of conversation.conversationNodes) {
        const message = node.message
        if (!message || shouldSkipMessageInExport(message)) continue
        if (message.author.role === 'user' || !current) {
            current = { key: message.id, ids: [], prompt: '', reply: '' }
            turns.push(current)
        }
        current.ids.push(message.id)
        const text = messageText(message)
            .replace(/```[\w-]*\n?/g, ' ')
            .replace(/\\[()[\]]|\$\$?/g, '')
            .replace(/^#{1,6}\s+/gm, '')
            .replace(/[*_`>|]+/g, '')
            .replace(/\s+/g, ' ')
            .trim()
        if (message.author.role === 'user') current.prompt = text
        else current.reply = current.reply ? `${current.reply} ${text}` : text
    }
    return { chatId, turns }
}

function PanelInner() {
    const { format: fileNameFormat, enableMeta, exportMetaList } = useSettingContext()
    const [open, setOpen] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [chatId, setChatId] = useState('')
    const [turns, setTurns] = useState<Turn[]>([])
    const [selected, setSelected] = useState<Set<string>>(new Set())
    const [expanded, setExpanded] = useState<Set<string>>(new Set())
    const [newestFirst, setNewestFirst] = useState(false)
    const [format, setFormat] = useState<Format>(() => ScriptStorage.get<Format>(KEY_LAST_FORMAT) ?? 'pdf')
    const [dock, setDock] = useState<'left' | 'right'>(() => ScriptStorage.get<'left' | 'right'>(KEY_DOCK) ?? 'right')
    const [busy, setBusy] = useState(false)
    const [toast, setToast] = useState('')
    const [settingOpen, setSettingOpen] = useState(false)
    const lastClicked = useRef<number | null>(null)

    const refresh = useCallback(async () => {
        if (!checkIfConversationStarted()) {
            setError('Open a conversation first.')
            setTurns([])
            return
        }
        setLoading(true)
        setError('')
        try {
            const result = await loadTurns()
            setChatId(result.chatId)
            setTurns(result.turns)
            setSelected(new Set(result.turns.map(t => t.key)))
            setExpanded(new Set())
        }
        catch (e) {
            console.error('[Exporter]', e)
            setError('Could not load this conversation. Refresh the page and try again.')
        }
        finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        const onOpen = () => {
            setOpen(true)
            refresh()
        }
        window.addEventListener(OPEN_SELECTOR_EVENT, onOpen)
        return () => window.removeEventListener(OPEN_SELECTOR_EVENT, onOpen)
    }, [refresh])

    useEffect(() => {
        const onQuick = async () => {
            await exportToPdf(fileNameFormat)
        }
        window.addEventListener(QUICK_PDF_EVENT, onQuick)
        return () => window.removeEventListener(QUICK_PDF_EVENT, onQuick)
    }, [fileNameFormat])

    const ordered = useMemo(() => newestFirst ? [...turns].reverse() : turns, [turns, newestFirst])
    const allChecked = turns.length > 0 && selected.size === turns.length

    const toggleOne = (index: number, shift: boolean) => {
        const turn = ordered[index]
        const next = new Set(selected)
        const value = !next.has(turn.key)
        if (shift && lastClicked.current != null) {
            const [a, b] = [Math.min(lastClicked.current, index), Math.max(lastClicked.current, index)]
            for (let i = a; i <= b; i++) {
                if (value) next.add(ordered[i].key)
                else next.delete(ordered[i].key)
            }
        }
        else if (value) {
            next.add(turn.key)
        }
        else {
            next.delete(turn.key)
        }
        lastClicked.current = index
        setSelected(next)
    }

    const showToast = (text: string) => {
        setToast(text)
        setTimeout(() => setToast(''), 2500)
    }

    const doExport = async () => {
        if (selected.size === 0 || busy) return
        setBusy(true)
        ScriptStorage.set(KEY_LAST_FORMAT, format)
        const ids = turns.filter(t => selected.has(t.key)).flatMap(t => t.ids)
        const metaList = enableMeta ? exportMetaList : []
        try {
            const ok = await withSelection(chatId, ids, async () => {
                switch (format) {
                    case 'pdf': return exportToPdf(fileNameFormat)
                    case 'markdown': return exportToMarkdown(fileNameFormat, metaList)
                    case 'html': return exportToHtml(fileNameFormat, metaList)
                    case 'text': return exportToText()
                    case 'json': return exportToJson(fileNameFormat)
                }
            })
            if (ok !== false) showToast(format === 'text' ? 'Copied to clipboard!' : format === 'pdf' ? 'Print tab opened — choose “Save as PDF”' : 'Export success!')
        }
        catch (e) {
            console.error('[Exporter]', e)
            showToast('Export failed. See console for details.')
        }
        finally {
            setBusy(false)
        }
    }

    if (!open) return null

    return (
        <aside className={`ce-selector ce-selector-${dock}`} role="dialog" aria-label="Select Messages">
            <header className="ce-selector-head">
                <button
                    className="ce-selector-icon"
                    title={dock === 'right' ? 'Dock to left' : 'Dock to right'}
                    onClick={() => {
                        const next = dock === 'right' ? 'left' : 'right'
                        setDock(next)
                        ScriptStorage.set(KEY_DOCK, next)
                    }}
                >
                    ⇆
                </button>
                <h2>Select Messages</h2>
                <button className="ce-selector-icon" title="Settings" onClick={() => setSettingOpen(true)}><IconSetting /></button>
                <button className="ce-selector-icon" title="Close" onClick={() => setOpen(false)}><IconCross /></button>
            </header>

            <div className="ce-selector-toolbar">
                <label className="ce-selector-check" title="Select or deselect all">
                    <input
                        type="checkbox"
                        checked={allChecked}
                        ref={(el) => { if (el) el.indeterminate = selected.size > 0 && !allChecked }}
                        onChange={() => setSelected(allChecked ? new Set() : new Set(turns.map(t => t.key)))}
                    />
                    <span>{`${selected.size} / ${turns.length} selected`}</span>
                </label>
                <button className="ce-selector-link" onClick={() => setNewestFirst(!newestFirst)}>
                    {newestFirst ? 'Newest first ↓' : 'Oldest first ↑'}
                </button>
                <button className="ce-selector-link" onClick={refresh} title="Reload messages">↻</button>
            </div>

            <div className="ce-selector-list">
                {loading && <p className="ce-selector-empty">Loading messages…</p>}
                {!loading && error && <p className="ce-selector-empty">{error}</p>}
                {!loading && !error && turns.length === 0 && <p className="ce-selector-empty">No messages found.</p>}
                {!loading && ordered.map((turn, index) => {
                    const isOpen = expanded.has(turn.key)
                    const n = newestFirst ? turns.length - index : index + 1
                    return (
                        <div key={turn.key} className={`ce-turn${selected.has(turn.key) ? ' ce-turn-on' : ''}`}>
                            <input
                                type="checkbox"
                                checked={selected.has(turn.key)}
                                onClick={e => toggleOne(index, (e as MouseEvent).shiftKey)}
                                onChange={() => {}}
                            />
                            <div
                                className={`ce-turn-text${isOpen ? ' ce-turn-open' : ''}`}
                                title="Click to expand / collapse"
                                onClick={() => {
                                    const next = new Set(expanded)
                                    if (isOpen) next.delete(turn.key)
                                    else next.add(turn.key)
                                    setExpanded(next)
                                }}
                            >
                                <div className="ce-turn-prompt">
                                    <span className="ce-turn-n">{`${n}.`}</span>
                                    {turn.prompt || '(no prompt)'}
                                </div>
                                {turn.reply && <div className="ce-turn-reply">{turn.reply}</div>}
                            </div>
                        </div>
                    )
                })}
            </div>

            <footer className="ce-selector-foot">
                <select className="ce-selector-format" value={format} onChange={e => setFormat(e.currentTarget.value as Format)}>
                    {FORMATS.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
                </select>
                <button className="ce-selector-export" disabled={busy || selected.size === 0} onClick={doExport}>
                    {busy ? 'Exporting…' : 'EXPORT'}
                </button>
            </footer>
            <p className="ce-selector-tip">Tip: Shift+Click to select a range.</p>
            {toast && <div className="ce-selector-toast">{toast}</div>}

            <SettingDialog open={settingOpen} onOpenChange={setSettingOpen} />
        </aside>
    )
}

export function SelectorPanel() {
    return (
        <SettingProvider>
            <PanelInner />
        </SettingProvider>
    )
}
