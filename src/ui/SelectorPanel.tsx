import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { fetchConversation, getCurrentChatId, processConversation, resolveImageSrc, shouldSkipMessageInExport } from '../api'
import { KEY_THINKING_ENABLED } from '../constants'
import { exportToHtml } from '../exporter/html'
import { exportToJson } from '../exporter/json'
import { exportToMarkdown } from '../exporter/markdown'
import { exportToPdf } from '../exporter/pdf'
import { exportToDocx } from '../exporter/docx'
import { exportToText } from '../exporter/text'
import i18n from '../i18n'
import { checkIfConversationStarted, getChatIdFromUrl } from '../page'
import { KEY_INCLUDE_PARTS, defaultInclude, filterFromMap, withSelection } from '../utils/selection'
import type { IncludeParts, MessageFilter } from '../utils/selection'
import { ScriptStorage } from '../utils/storage'
import type { ConversationNodeMessage } from '../api'
import { showToast, withIncludeDefaults } from './HeaderExport'
import { IconCross, IconSetting } from './Icons'
import { SettingProvider, useSettingContext } from './SettingContext'
import { SettingDialog } from './SettingDialog'
import { Toggle } from './Toggle'
import './SelectorPanel.css'

type Format = 'pdf' | 'docx' | 'markdown' | 'html' | 'text' | 'json'
const KEY_LAST_FORMAT = 'exporter:selector_format'
const KEY_DOCK = 'exporter:selector_dock'
const KEY_AUTO_SCAN = 'exporter:selector_auto_scan'

const FORMATS: Array<{ value: Format, label: string, hint: string }> = [
    { value: 'pdf', label: 'PDF', hint: 'Print-ready PDF with images' },
    { value: 'docx', label: 'Word', hint: 'Microsoft Word document (.docx)' },
    { value: 'markdown', label: 'Markdown', hint: 'Markdown file' },
    { value: 'html', label: 'HTML', hint: 'Web page' },
    { value: 'text', label: 'Text', hint: 'Copy as plain text' },
    { value: 'json', label: 'JSON', hint: 'Raw data' },
]

interface TurnImage {
    src: string
    generated: boolean
}

interface Turn {
    key: string
    promptIds: string[]
    replyIds: string[]
    prompt: string
    reply: string
    images: TurnImage[]
}

type Parts = IncludeParts

function hasParts(turn: Turn) {
    return { prompt: turn.promptIds.length > 0 && !!turn.prompt, reply: turn.replyIds.length > 0 && !!turn.reply, images: turn.images.length > 0 }
}

function isTurnOn(turn: Turn, p: Parts | undefined) {
    if (!p) return false
    const has = hasParts(turn)
    return (p.prompt && has.prompt) || (p.reply && has.reply) || (p.images && has.images)
}

export const OPEN_SELECTOR_EVENT = 'ce-open-selector'
export const QUICK_PDF_EVENT = 'ce-quick-pdf'

function messageImages(message: ConversationNodeMessage): string[] {
    const c = message.content
    if (c.content_type === 'multimodal_text') {
        return (c.parts ?? [])
            .filter((p: any) => typeof p === 'object' && p?.content_type === 'image_asset_pointer' && typeof p.asset_pointer === 'string')
            .map((p: any) => p.asset_pointer as string)
    }
    if (c.content_type === 'execution_output') {
        return (message.metadata?.aggregate_result?.messages ?? [])
            .filter(m => m.message_type === 'image')
            .map(m => m.image_url)
    }
    return []
}

function messageText(message: ConversationNodeMessage): string {
    const c = message.content
    let text = ''
    if (c.content_type === 'text' || c.content_type === 'multimodal_text') {
        text = ((c.parts ?? []) as Array<unknown>).filter(p => typeof p === 'string').join(' ')
    }
    else if (c.content_type === 'code' || c.content_type === 'execution_output') {
        text = c.text ?? ''
    }
    return text
        .replace(/```[\w-]*\n?/g, ' ')
        .replace(/\\[()[\]]|\$\$?/g, '')
        .replace(/\\([!#()*+.[\]_`{}|~>-])/g, '$1')
        .replace(/^#{1,6}\s+/gm, '')
        .replace(/\*\*|__|`+|^>\s?/gm, '')
        .replace(/\s*\|\s*/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
}

async function scanConversation(): Promise<{ chatId: string, turns: Turn[] }> {
    const chatId = await getCurrentChatId()
    const enableThinking = ScriptStorage.get<boolean>(KEY_THINKING_ENABLED) ?? false
    const conversation = processConversation(await fetchConversation(chatId), { enableThinking, canvasLabels: i18n.t })
    const turns: Turn[] = []
    let current: Turn | null = null
    for (const node of conversation.conversationNodes) {
        const message = node.message
        if (!message || shouldSkipMessageInExport(message)) continue
        const isUser = message.author.role === 'user'
        if (isUser || !current) {
            current = { key: message.id, promptIds: [], replyIds: [], prompt: '', reply: '', images: [] }
            turns.push(current)
        }
        if (isUser) current.promptIds.push(message.id)
        else current.replyIds.push(message.id)
        current.images.push(...messageImages(message).map(src => ({ src, generated: !isUser })))
        const text = messageText(message)
        if (isUser) current.prompt = text
        else if (text) current.reply = current.reply ? `${current.reply} ${text}` : text
    }
    return { chatId, turns }
}

/** Count of rendered messages, used to notice new replies without polling the API. */
function domMessageCount() {
    return document.querySelectorAll('[data-message-id], [data-chatgpt-search-message-ids]').length
}

function isGenerating() {
    return !!document.querySelector('[data-testid="stop-button"], button[aria-label="Stop streaming"]')
}

function PanelInner() {
    const { format: fileNameFormat, enableMeta, exportMetaList } = useSettingContext()
    const [open, setOpen] = useState(false)
    const [phase, setPhase] = useState<'idle' | 'scanning' | 'error'>('idle')
    const [error, setError] = useState('')
    const [chatId, setChatId] = useState('')
    const [turns, setTurns] = useState<Turn[]>([])
    const [parts, setParts] = useState<Record<string, Parts>>({})
    const [include, setIncludeState] = useState<IncludeParts>(() => ({ ...defaultInclude, ...ScriptStorage.get<IncludeParts>(KEY_INCLUDE_PARTS) }))
    const includeRef = useRef(include)
    includeRef.current = include
    const [expanded, setExpanded] = useState<Set<string>>(new Set())
    const [thumbs, setThumbs] = useState<Record<string, string>>({})
    const [newestFirst, setNewestFirst] = useState(false)
    const [autoScan, setAutoScan] = useState<boolean>(() => ScriptStorage.get<boolean>(KEY_AUTO_SCAN) ?? true)
    const [format, setFormat] = useState<Format>(() => ScriptStorage.get<Format>(KEY_LAST_FORMAT) ?? 'pdf')
    const [dock, setDock] = useState<'left' | 'right'>(() => ScriptStorage.get<'left' | 'right'>(KEY_DOCK) ?? 'right')
    const [busy, setBusy] = useState('')
    const [settingOpen, setSettingOpen] = useState(false)
    const lastClicked = useRef<number | null>(null)
    const known = useRef<{ chatId: string, keys: Set<string> }>({ chatId: '', keys: new Set() })

    /**
     * Scan the chat. On a rescan of the same chat, keep the user's ticks and
     * tick only turns that are new since the last scan.
     */
    const scan = useCallback(async (silent = false) => {
        if (!checkIfConversationStarted()) {
            setPhase('error')
            setError('Open a conversation to export it.')
            setTurns([])
            return
        }
        if (!silent) setPhase('scanning')
        try {
            const result = await scanConversation()
            const sameChat = known.current.chatId === result.chatId
            const previous = known.current.keys
            setParts((old) => {
                const next: Record<string, Parts> = {}
                for (const t of result.turns) {
                    next[t.key] = sameChat && previous.has(t.key) && old[t.key] ? old[t.key] : { ...includeRef.current }
                }
                return next
            })
            const added = sameChat ? result.turns.filter(t => !previous.has(t.key)).length : 0
            if (!sameChat) setExpanded(new Set())
            known.current = { chatId: result.chatId, keys: new Set(result.turns.map(t => t.key)) }
            setChatId(result.chatId)
            setTurns(result.turns)
            setPhase('idle')
            setError('')
            if (silent && added > 0) showToast(`Auto-scan: ${added} new message${added > 1 ? 's' : ''} added`)
        }
        catch (e) {
            console.error('[Exporter]', e)
            if (!silent) {
                setPhase('error')
                setError('Could not read this conversation. Refresh the page and try again.')
            }
        }
    }, [])

    useEffect(() => {
        document.body.toggleAttribute('data-ce-panel-open', open)
    }, [open])

    // Open from the floating button, sidebar menu or popup.
    useEffect(() => {
        const onOpen = () => {
            setOpen(true)
            scan()
        }
        window.addEventListener(OPEN_SELECTOR_EVENT, onOpen)
        return () => window.removeEventListener(OPEN_SELECTOR_EVENT, onOpen)
    }, [scan])

    useEffect(() => {
        const onQuick = async () => {
            const ok = await withIncludeDefaults(() => exportToPdf(fileNameFormat))
            if (ok) showToast('Print tab opened — choose “Save as PDF”')
        }
        window.addEventListener(QUICK_PDF_EVENT, onQuick)
        return () => window.removeEventListener(QUICK_PDF_EVENT, onQuick)
    }, [fileNameFormat])

    // Auto-scan: follow chat switches and pick up new replies once they finish.
    useEffect(() => {
        if (!open || !autoScan) return
        let lastPath = location.pathname
        let lastCount = domMessageCount()
        let timer = 0
        const check = () => {
            if (isGenerating()) return
            const path = location.pathname
            const count = domMessageCount()
            if (path !== lastPath) {
                lastPath = path
                lastCount = count
                if (getChatIdFromUrl()) scan()
                return
            }
            if (count !== lastCount) {
                lastCount = count
                scan(true)
            }
        }
        const observer = new MutationObserver(() => {
            clearTimeout(timer)
            timer = window.setTimeout(check, 1500)
        })
        observer.observe(document.body, { childList: true, subtree: true })
        const interval = window.setInterval(check, 3000)
        return () => {
            observer.disconnect()
            clearTimeout(timer)
            clearInterval(interval)
        }
    }, [open, autoScan, scan])

    // Load image thumbnails a few at a time; results are cached for the export.
    useEffect(() => {
        if (!open) return
        const state = { cancelled: false }
        const pending = turns.flatMap(t => t.images.map(i => i.src)).filter(src => !thumbs[src])
        if (pending.length === 0) return
        let index = 0
        const worker = async () => {
            while (!state.cancelled && index < pending.length) {
                const src = pending[index++]
                const url = src.startsWith('data:') ? src : await resolveImageSrc(src).catch(() => null)
                if (!state.cancelled && url) setThumbs(prev => ({ ...prev, [src]: url }))
            }
        }
        Array.from({ length: Math.min(3, pending.length) }, worker)
        return () => {
            state.cancelled = true
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [turns, open])

    const ordered = useMemo(() => newestFirst ? [...turns].reverse() : turns, [turns, newestFirst])
    const selectedCount = turns.filter(t => isTurnOn(t, parts[t.key])).length
    const allChecked = turns.length > 0 && selectedCount === turns.length
    const imageCount = turns.filter(t => isTurnOn(t, parts[t.key]) && parts[t.key]?.images).reduce((n, t) => n + t.images.length, 0)

    /** Parts a turn gets when switched on: the Include switches, or everything if those would leave it empty. */
    const onParts = (turn: Turn): Parts => isTurnOn(turn, include) ? { ...include } : { prompt: true, reply: true, images: true }
    const offParts: Parts = { prompt: false, reply: false, images: false }

    const toggleOne = (index: number, shift: boolean) => {
        const turn = ordered[index]
        const value = !isTurnOn(turn, parts[turn.key])
        const next = { ...parts }
        const range = shift && lastClicked.current != null
            ? ordered.slice(Math.min(lastClicked.current, index), Math.max(lastClicked.current, index) + 1)
            : [turn]
        for (const t of range) next[t.key] = value ? onParts(t) : offParts
        lastClicked.current = index
        setParts(next)
    }

    const toggleAll = () => {
        const next: Record<string, Parts> = {}
        for (const t of turns) next[t.key] = allChecked ? offParts : onParts(t)
        setParts(next)
    }

    const togglePart = (turn: Turn, key: keyof Parts) => {
        const current = parts[turn.key] ?? offParts
        setParts({ ...parts, [turn.key]: { ...current, [key]: !current[key] } })
    }

    /** Panel-wide switch: sets that part on every message and becomes the default. */
    const setInclude = (key: keyof IncludeParts, value: boolean) => {
        const nextInclude = { ...include, [key]: value }
        setIncludeState(nextInclude)
        ScriptStorage.set(KEY_INCLUDE_PARTS, nextInclude)
        const next: Record<string, Parts> = {}
        for (const t of turns) next[t.key] = { ...(parts[t.key] ?? nextInclude), [key]: value }
        setParts(next)
    }

    const doExport = async () => {
        if (selectedCount === 0 || busy) return
        setBusy('Starting…')
        ScriptStorage.set(KEY_LAST_FORMAT, format)
        const map = new Map<string, MessageFilter>()
        for (const t of turns) {
            const p = parts[t.key]
            if (!isTurnOn(t, p)) continue
            t.promptIds.forEach(id => map.set(id, { text: p.prompt, images: p.images }))
            t.replyIds.forEach(id => map.set(id, { text: p.reply, images: p.images }))
        }
        const metaList = enableMeta ? exportMetaList : []
        try {
            const ok = await withSelection(chatId, filterFromMap(map), async () => {
                switch (format) {
                    case 'pdf': return exportToPdf(fileNameFormat, setBusy)
                    case 'docx': return exportToDocx(fileNameFormat, setBusy)
                    case 'markdown': return exportToMarkdown(fileNameFormat, metaList)
                    case 'html': return exportToHtml(fileNameFormat, metaList)
                    case 'text': return exportToText()
                    case 'json': return exportToJson(fileNameFormat)
                }
            })
            if (ok !== false) showToast(format === 'text' ? 'Copied to clipboard' : format === 'pdf' ? 'Print tab opened — choose “Save as PDF”' : 'Exported')
        }
        catch (e) {
            console.error('[Exporter]', e)
            showToast('Export failed — check the console')
        }
        finally {
            setBusy('')
        }
    }

    if (!open) return null

    return (
        <aside className={`ce-root ce-selector ce-selector-${dock}`} role="dialog" aria-label="Select Messages">
            <header className="ce-selector-head">
                <h2 className="ce-selector-title">Select messages</h2>
                <button
                    className="ce-selector-icon"
                    title={dock === 'right' ? 'Dock to left' : 'Dock to right'}
                    onClick={() => {
                        const next = dock === 'right' ? 'left' : 'right'
                        setDock(next)
                        ScriptStorage.set(KEY_DOCK, next)
                    }}
                >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h13M17 3l4 4-4 4M17 17H4M7 13l-4 4 4 4" /></svg>
                </button>
                <button className="ce-selector-icon" title="Rescan" onClick={() => scan()}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className={phase === 'scanning' ? 'ce-spin' : ''}><path d="M21 12a9 9 0 1 1-3-6.7L21 8" /><path d="M21 3v5h-5" /></svg>
                </button>
                <button className="ce-selector-icon" title="Settings" onClick={() => setSettingOpen(true)}><IconSetting /></button>
                <button className="ce-selector-icon" title="Close" onClick={() => setOpen(false)}><IconCross /></button>
            </header>

            <div className="ce-selector-toolbar">
                <label className="ce-selector-check" title="Select or deselect all">
                    <input
                        type="checkbox"
                        className="ce-cb"
                        checked={allChecked}
                        ref={(el) => { if (el) el.indeterminate = selectedCount > 0 && !allChecked }}
                        onChange={toggleAll}
                    />
                    <span><b>{selectedCount}</b>{` of ${turns.length} selected`}</span>
                </label>
                <button className="ce-text-btn" onClick={() => setNewestFirst(!newestFirst)} title="Change order">
                    {newestFirst ? 'Newest first' : 'Oldest first'}
                </button>
            </div>
            <div className="ce-include" role="group" aria-label="Include in export">
                <span className="ce-include-label">Include</span>
                {([['prompt', 'Prompts'], ['reply', 'Replies'], ['images', 'Images']] as const).map(([key, label]) => (
                    <label key={key} className="ce-include-item" title={`Include ${label.toLowerCase()} for every message`}>
                        <Toggle label="" checked={include[key]} onCheckedUpdate={v => setInclude(key, v)} />
                        {label}
                    </label>
                ))}
            </div>
            <div className="ce-selector-sub">
                <span className="ce-sub-item" title="New replies and chat switches are picked up automatically">
                    <Toggle
                        label=""
                        checked={autoScan}
                        onCheckedUpdate={(v) => {
                            setAutoScan(v)
                            ScriptStorage.set(KEY_AUTO_SCAN, v)
                        }}
                    />
                    {phase === 'scanning' ? 'Scanning…' : 'Auto-scan'}
                </span>
                {imageCount > 0 && <span className="ce-sub-item ce-sub-muted">{`${imageCount} image${imageCount > 1 ? 's' : ''} included`}</span>}
            </div>

            <div className="ce-selector-list">
                {phase === 'scanning' && turns.length === 0 && (
                    <div className="ce-skeletons">
                        {[0, 1, 2, 3].map(i => <div key={i} className="ce-skeleton" />)}
                    </div>
                )}
                {phase === 'error' && <p className="ce-selector-empty">{error}</p>}
                {phase !== 'error' && phase !== 'scanning' && turns.length === 0 && <p className="ce-selector-empty">No messages found.</p>}
                {ordered.map((turn, index) => {
                    const isOpen = expanded.has(turn.key)
                    const p = parts[turn.key] ?? offParts
                    const has = hasParts(turn)
                    const isOn = isTurnOn(turn, p)
                    const partial = isOn && ((has.prompt && !p.prompt) || (has.reply && !p.reply) || (has.images && !p.images))
                    const n = newestFirst ? turns.length - index : index + 1
                    const shown = turn.images.slice(0, 4)
                    return (
                        <div key={turn.key} className={`ce-turn${isOn ? ' ce-turn-on' : ''}`}>
                            <input
                                type="checkbox"
                                className="ce-cb"
                                checked={isOn}
                                ref={(el) => { if (el) el.indeterminate = partial }}
                                onClick={e => toggleOne(index, (e as MouseEvent).shiftKey)}
                                onChange={() => {}}
                                aria-label={`Select message ${n}`}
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
                                <div className={`ce-turn-prompt${has.prompt && !p.prompt ? ' ce-part-off' : ''}`}>
                                    <span className="ce-turn-n">{n}</span>
                                    {turn.prompt || (turn.images.length ? 'Image' : '(no prompt)')}
                                </div>
                                {turn.reply && <div className={`ce-turn-reply${!p.reply ? ' ce-part-off' : ''}`}>{turn.reply}</div>}
                                {shown.length > 0 && (
                                    <div className={`ce-thumbs${!p.images ? ' ce-part-off' : ''}`}>
                                        {shown.map((img, i) => (
                                            // eslint-disable-next-line react/no-array-index-key
                                            <span key={i} className={`ce-thumb${img.generated ? ' ce-thumb-gen' : ''}`} title={img.generated ? 'Generated image' : 'Uploaded image'}>
                                                {thumbs[img.src] ? <img src={thumbs[img.src]} alt="" /> : <span className="ce-thumb-ph" />}
                                                {img.generated && <i>AI</i>}
                                            </span>
                                        ))}
                                        {turn.images.length > shown.length && <span className="ce-thumb ce-thumb-more">{`+${turn.images.length - shown.length}`}</span>}
                                    </div>
                                )}
                                <div className="ce-parts" onClick={e => e.stopPropagation()}>
                                    {has.prompt && (
                                        <button className={`ce-part${p.prompt ? ' ce-part-on' : ''}`} aria-pressed={p.prompt} title="Include your prompt" onClick={() => togglePart(turn, 'prompt')}>
                                            <span className="ce-part-dot" />
                                            Prompt
                                        </button>
                                    )}
                                    {has.reply && (
                                        <button className={`ce-part${p.reply ? ' ce-part-on' : ''}`} aria-pressed={p.reply} title="Include ChatGPT's reply" onClick={() => togglePart(turn, 'reply')}>
                                            <span className="ce-part-dot" />
                                            Reply
                                        </button>
                                    )}
                                    {has.images && (
                                        <button className={`ce-part${p.images ? ' ce-part-on' : ''}`} aria-pressed={p.images} title="Include images" onClick={() => togglePart(turn, 'images')}>
                                            <span className="ce-part-dot" />
                                            {`Images · ${turn.images.length}`}
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    )
                })}
            </div>

            <footer className="ce-selector-foot">
                <div className="ce-seg" role="radiogroup" aria-label="Format">
                    {FORMATS.map(f => (
                        <button
                            key={f.value}
                            role="radio"
                            aria-checked={format === f.value}
                            className={format === f.value ? 'ce-seg-on' : ''}
                            title={f.hint}
                            onClick={() => setFormat(f.value)}
                        >
                            {f.label}
                        </button>
                    ))}
                </div>
                <button className={`ce-selector-export${busy ? ' ce-busy' : ''}`} disabled={!!busy || selectedCount === 0} onClick={doExport}>
                    {busy || (selectedCount === 0 ? 'Select messages to export' : `Export ${selectedCount} ${selectedCount === 1 ? 'message' : 'messages'}`)}
                </button>
            </footer>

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
