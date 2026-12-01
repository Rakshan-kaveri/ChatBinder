import { fetchConversation, getCurrentChatId, getFileAttachmentNames, processConversation, shouldSkipMessageInExport, withImageAssets } from '../api'
import { KEY_SOURCES_ENABLED, KEY_THINKING_ENABLED, baseUrl } from '../constants'
import i18n from '../i18n'
import { checkIfConversationStarted } from '../page'
import templateHtml from '../template.html?raw'
import { checkIfTemporaryChatIsExportable } from '../temporaryChat'
import { transformContentReferences } from '../utils/citations'
import { downloadFile, getFileNameWithFormat } from '../utils/download'
import { protectMath, toBracketDelimiters } from '../utils/latex'
import { toHtml } from '../utils/markdown'
import { getPdfSettings } from '../utils/pdfSettings'
import { ScriptStorage } from '../utils/storage'
import type { ConversationResult } from '../api'
import type { PdfSettings } from '../utils/pdfSettings'
import { escapeHtml } from './htmlTemplate'
import { formatThinkingHtml, transformContent, transformFootNotes } from './html'

const CHATGPT_SYMBOL = templateHtml.match(/<symbol id="chatgpt"[\s\S]*?<\/symbol>/)?.[0] ?? ''

/** True when the Chrome extension bridge is present (it marks <html>). */
export function hasExtensionBridge() {
    return document.documentElement.hasAttribute('data-ce-extension')
}

export type PdfProgress = (step: string) => void

export async function exportToPdf(fileNameFormat: string, onProgress?: PdfProgress) {
    if (!checkIfConversationStarted()) {
        alert(i18n.t('Please start a conversation first'))
        return false
    }
    if (!checkIfTemporaryChatIsExportable()) {
        alert(i18n.t('Temporary chat could not be captured'))
        return false
    }

    const settings = getPdfSettings()
    onProgress?.('Reading chat…')
    const chatId = await getCurrentChatId()
    const fetched = await fetchConversation(chatId)
    onProgress?.(settings.includeImages ? 'Loading images…' : 'Building PDF…')
    const rawConversation = settings.includeImages ? await withImageAssets(fetched) : fetched
    const enableThinking = ScriptStorage.get<boolean>(KEY_THINKING_ENABLED) ?? false
    const conversation = processConversation(rawConversation, { enableThinking, canvasLabels: i18n.t })
    onProgress?.('Building PDF…')
    if (!conversation.conversationNodes.some(n => n.message && !shouldSkipMessageInExport(n.message))) {
        alert('No messages selected.')
        return false
    }

    const html = conversationToPdfHtml(conversation, settings)
    const fileName = getFileNameWithFormat(fileNameFormat, 'pdf', {
        title: conversation.title,
        chatId,
        createTime: conversation.createTime,
        updateTime: conversation.updateTime,
    }).replace(/\.pdf$/, '')

    if (hasExtensionBridge()) {
        window.postMessage({
            source: 'ce-page',
            type: 'print-pdf',
            html,
            title: fileName,
            autoClose: settings.autoClosePrintTab,
        }, location.origin)
    }
    else {
        // Userscript build: no print page, hand over a print-ready HTML file.
        downloadFile(`${fileName}.html`, 'text/html', html)
        alert('Open the downloaded file and press Ctrl+P → "Save as PDF".')
    }
    return true
}

const MARGINS: Record<PdfSettings['pageMargin'], string> = {
    none: '6mm',
    narrow: '10mm',
    normal: '16mm',
    wide: '25mm',
}

const FONTS: Record<PdfSettings['fontFamily'], string> = {
    system: `ui-sans-serif, -apple-system, "Segoe UI", Roboto, "Noto Sans", "Helvetica Neue", Arial, "Noto Sans Devanagari", "Noto Sans CJK SC", sans-serif`,
    sans: `Inter, "Helvetica Neue", Arial, "Noto Sans", sans-serif`,
    serif: `Georgia, "Times New Roman", "Noto Serif", serif`,
    mono: `ui-monospace, "SF Mono", Consolas, "Liberation Mono", monospace`,
}

export function conversationToPdfHtml(conversation: ConversationResult, s: PdfSettings): string {
    const { id, title, conversationNodes } = conversation
    const enableSources = ScriptStorage.get<boolean>(KEY_SOURCES_ENABLED) ?? true

    const toc: string[] = []
    let promptIndex = 0
    let isFirstPrompt = true

    const items = conversationNodes.map(({ message, thinking }) => {
        if (!message || !message.content) return null
        if (shouldSkipMessageInExport(message)) return null

        const isUser = message.author.role === 'user'
        const role = isUser ? 'user' : 'assistant'
        const label = isUser ? s.userLabel : s.assistantLabel

        let content: string
        if (isUser) {
            content = transformContent(message.content, message.metadata, input => `<p class="no-katex user-text">${escapeHtml(input)}</p>`)
        }
        else {
            const steps: Array<(input: string) => string> = [
                input => transformFootNotes(input, message.metadata),
                input => transformContentReferences(input, message.metadata, {
                    includeSourceList: enableSources,
                    sourceListLabel: i18n.t('Sources'),
                }),
                (input) => {
                    const { text, restore } = protectMath(input)
                    return restore(toHtml(text), formula => escapeHtml(toBracketDelimiters(formula)))
                },
            ]
            content = transformContent(message.content, message.metadata, input => steps.reduce((acc, fn) => fn(acc), input))
        }

        if (!s.includeImages) content = content.replace(/<img\b[^>]*>/g, '')
        else content = content.replace(/<img\b/g, '<img loading="eager"')

        const attachments = getFileAttachmentNames(message)
        const attachmentsHtml = attachments.length
            ? `<ul class="attachments">${attachments.map(name => `<li>📎 ${escapeHtml(name)}</li>`).join('')}</ul>`
            : ''

        let anchor = ''
        let breakClass = ''
        if (isUser) {
            promptIndex++
            anchor = ` id="prompt-${promptIndex}"`
            const textPart = message.content.content_type === 'text' || message.content.content_type === 'multimodal_text'
                ? (message.content.parts ?? []).filter(p => typeof p === 'string').join(' ')
                : ''
            const short = textPart.replace(/\s+/g, ' ').trim().slice(0, 110) || `Prompt ${promptIndex}`
            toc.push(`<li><a href="#prompt-${promptIndex}"><span class="toc-n">${promptIndex}.</span> ${escapeHtml(short)}${textPart.length > 110 ? '…' : ''}</a></li>`)
            if (s.pageBreakPerPrompt && !isFirstPrompt) breakClass = ' page-break'
            isFirstPrompt = false
        }

        const time = s.showMessageTime && message.create_time
            ? `<time>${escapeHtml(new Date(message.create_time * 1000).toLocaleString())}</time>`
            : ''

        const icon = s.removeIcons
            ? ''
            : isUser
                ? `<span class="avatar user">${escapeHtml((s.userLabel || 'U').trim().charAt(0).toUpperCase())}</span>`
                : '<span class="avatar assistant"><svg viewBox="0 0 41 41" width="18" height="18"><use href="#chatgpt"/></svg></span>'

        const header = (s.showRoleLabels || icon || time)
            ? `<div class="msg-head">${icon}${s.showRoleLabels ? `<span class="role">${escapeHtml(label)}</span>` : ''}${time}</div>`
            : ''

        return `<section class="msg ${role}${breakClass}"${anchor}>
${header}
<div class="msg-body">${thinking ? formatThinkingHtml(thinking).replace('<details', '<details open') : ''}${content}${attachmentsHtml}</div>
</section>`
    }).filter(Boolean).join('\n')

    const source = `${baseUrl}/c/${id}`
    const metaParts: string[] = []
    if (s.showDate) metaParts.push(escapeHtml(new Date().toLocaleString()))
    if (s.showModel && conversation.model) metaParts.push(escapeHtml(conversation.model))
    if (s.showLink) metaParts.push(`<a href="${escapeHtml(source)}">${escapeHtml(source)}</a>`)

    const header = s.showTitle || metaParts.length
        ? `<header class="doc-head">${s.showTitle ? `<h1>${escapeHtml(title)}</h1>` : ''}${metaParts.length ? `<p class="doc-meta">${metaParts.join(' · ')}</p>` : ''}</header>`
        : ''

    const tocHtml = s.tableOfContents && toc.length
        ? `<nav class="toc"><h2>Contents</h2><ol>${toc.join('')}</ol></nav>`
        : ''

    return `<!DOCTYPE html>
<html lang="${escapeHtml(document.documentElement.lang || 'en')}" data-theme="${s.darkMode ? 'dark' : 'light'}">
<head>
<meta charset="UTF-8" />
<title>${escapeHtml(title)}</title>
<style>${pdfCss(s)}</style>
</head>
<body>
<svg style="display:none" xmlns="http://www.w3.org/2000/svg">${CHATGPT_SYMBOL}</svg>
${header}
${tocHtml}
<main>${items}</main>
</body>
</html>`
}

function pdfCss(s: PdfSettings) {
    const dark = s.darkMode
    const bg = dark ? '#212121' : '#ffffff'
    const fg = dark ? '#ececec' : '#0d0d0d'
    const muted = dark ? '#a3a3a3' : '#6b6b6b'
    const bubble = dark ? '#303030' : '#f4f4f4'
    const border = dark ? '#424242' : '#e5e5e5'
    const codeBg = dark ? '#171717' : '#f6f8fa'
    // Every page-margin box is defined (empty unless it shows our page number),
    // so Chrome doesn't print its own date, title and URL in the margins.
    const pageNumber = s.removePageNumber
        ? '""'
        : `counter(page) " / " counter(pages); font: 9pt ${FONTS.system}; color: ${muted}`
    const marginBoxes = ['top-left', 'top-center', 'top-right', 'bottom-left', 'bottom-right']
        .map(box => `@${box} { content: "" }`)
        .join(' ')

    return `
@page { size: ${s.pageFormat}; margin: ${MARGINS[s.pageMargin]}; ${marginBoxes} @bottom-center { content: ${pageNumber}; } }
* { box-sizing: border-box; }
html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
html, body { background: ${bg}; color: ${fg}; }
body { margin: 0; font-family: ${FONTS[s.fontFamily]}; font-size: ${s.fontSize}px; line-height: 1.6; word-wrap: break-word; overflow-wrap: anywhere; }
@media screen { body { max-width: 820px; margin: 24px auto; padding: 0 24px; } }
a { color: ${dark ? '#7ab7ff' : '#0b65c2'}; }
.doc-head { border-bottom: 1px solid ${border}; padding-bottom: 10px; margin-bottom: 18px; }
.doc-head h1 { font-size: 1.6em; line-height: 1.25; margin: 0 0 4px; }
.doc-meta { margin: 0; color: ${muted}; font-size: 0.82em; }
.toc { margin: 0 0 20px; padding: 12px 16px; border: 1px solid ${border}; border-radius: 10px; break-inside: avoid; }
.toc h2 { font-size: 1.05em; margin: 0 0 6px; }
.toc ol { list-style: none; margin: 0; padding: 0; }
.toc li { margin: 3px 0; font-size: 0.9em; }
.toc a { color: inherit; text-decoration: none; }
.toc-n { color: ${muted}; }
.msg { margin: 0 0 18px; }
.msg.page-break { break-before: page; }
.msg-head { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; break-after: avoid; }
.msg.user .msg-head { justify-content: flex-end; }
.role { font-weight: 600; font-size: 0.88em; }
.msg-head time { color: ${muted}; font-size: 0.78em; }
.avatar { width: 24px; height: 24px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; flex: none; }
.avatar.user { background: #ab68ff; color: #fff; }
.avatar.assistant { background: ${dark ? '#ececec' : '#0d0d0d'}; color: ${bg}; }
.msg.user .msg-body { margin-left: auto; max-width: 85%; width: fit-content; background: ${bubble}; padding: 10px 14px; border-radius: 16px; }
.user-text { white-space: pre-wrap; margin: 0; }
.msg-body > :first-child { margin-top: 0; }
.msg-body > :last-child { margin-bottom: 0; }
.msg-body img { display: block; max-width: 100%; max-height: 70vh; width: auto; height: auto; object-fit: contain; border-radius: 10px; margin: 6px 0; break-inside: avoid; }
.msg.user .msg-body img { margin-left: auto; }
p, li { orphans: 2; widows: 2; }
h1, h2, h3, h4 { break-after: avoid; line-height: 1.3; }
pre { background: ${codeBg}; border: 1px solid ${border}; border-radius: 8px; padding: 10px 12px; white-space: pre-wrap; word-break: break-word; font-size: 0.86em; }
code { font-family: ui-monospace, "SF Mono", Consolas, "Liberation Mono", monospace; }
:not(pre) > code { background: ${codeBg}; border-radius: 4px; padding: 0.1em 0.35em; font-size: 0.88em; }
pre code.hljs { background: transparent; padding: 0; }
table { border-collapse: collapse; width: 100%; margin: 10px 0; font-size: 0.92em; break-inside: auto; }
th, td { border: 1px solid ${border}; padding: 6px 8px; text-align: left; vertical-align: top; }
th { background: ${bubble}; }
tr { break-inside: avoid; }
blockquote { margin: 8px 0; padding-left: 12px; border-left: 3px solid ${border}; color: ${muted}; }
hr { border: none; border-top: 1px solid ${border}; }
details.thinking { margin: 0 0 10px; padding: 8px 12px; border-left: 3px solid ${border}; color: ${muted}; font-size: 0.9em; }
details.thinking summary { font-weight: 600; }
.attachments { padding-left: 0; list-style: none; color: ${muted}; font-size: 0.88em; }
.katex-display { overflow-x: auto; overflow-y: hidden; }
${dark
    ? ''
    : `
.hljs-keyword,.hljs-selector-tag,.hljs-built_in{color:#cf222e}.hljs-string,.hljs-attr{color:#0a3069}.hljs-comment{color:#6e7781;font-style:italic}.hljs-number,.hljs-literal{color:#0550ae}.hljs-title,.hljs-function{color:#8250df}.hljs-type,.hljs-class{color:#953800}`}
${dark
    ? `
.hljs-keyword,.hljs-selector-tag,.hljs-built_in{color:#ff7b72}.hljs-string,.hljs-attr{color:#a5d6ff}.hljs-comment{color:#8b949e;font-style:italic}.hljs-number,.hljs-literal{color:#79c0ff}.hljs-title,.hljs-function{color:#d2a8ff}.hljs-type,.hljs-class{color:#ffa657}`
    : ''}
`
}
