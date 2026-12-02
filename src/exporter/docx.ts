import JSZip from 'jszip'
import { fetchConversation, getCurrentChatId, getFileAttachmentNames, processConversation, shouldSkipMessageInExport, withImageAssets } from '../api'
import { KEY_SOURCES_ENABLED, KEY_THINKING_ENABLED, baseUrl } from '../constants'
import { conversationBlocks } from '../docx/conversation'
import { blocksFromMarkdown } from '../docx/fromMarkdown'
import { normalizeImages } from '../docx/images'
import { DOCX_MIME, MARGIN_MM, buildDocx } from '../docx/writer'
import i18n from '../i18n'
import { checkIfConversationStarted } from '../page'
import { checkIfTemporaryChatIsExportable } from '../temporaryChat'
import { transformContentReferences } from '../utils/citations'
import { downloadFile, getFileNameWithFormat } from '../utils/download'
import { protectMath } from '../utils/latex'
import { getPdfSettings } from '../utils/pdfSettings'
import { ScriptStorage } from '../utils/storage'
import type { ConversationResult } from '../api'
import type { DocMessage } from '../docx/conversation'
import type { Block } from '../docx/model'
import type { PdfSettings } from '../utils/pdfSettings'
import { transformContent, transformFootNotes } from './markdown'

/**
 * Word (.docx) export of the current chat. Uses the PDF settings (page size,
 * margins, font, labels, header line, page breaks, contents, page numbers)
 * and follows the message selection like every other format.
 */
export async function exportToDocx(fileNameFormat: string, onProgress?: (step: string) => void) {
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
    onProgress?.(settings.includeImages ? 'Loading images…' : 'Building Word file…')
    const raw = settings.includeImages ? await withImageAssets(fetched) : fetched
    const enableThinking = ScriptStorage.get<boolean>(KEY_THINKING_ENABLED) ?? false
    const conversation = processConversation(raw, { enableThinking, canvasLabels: i18n.t })
    if (!conversation.conversationNodes.some(n => n.message && !shouldSkipMessageInExport(n.message))) {
        alert('No messages selected.')
        return false
    }

    onProgress?.('Building Word file…')
    const blocks = conversationToDocxBlocks(conversation, settings)
    await normalizeImages(blocks)
    const blob = await buildDocx(blocks, {
        title: conversation.title,
        pageFormat: settings.pageFormat,
        marginMm: MARGIN_MM[settings.pageMargin],
        font: settings.fontFamily,
        fontSizePx: settings.fontSize,
        pageNumbers: !settings.removePageNumber,
        lang: document.documentElement.lang || 'en-US',
    }, JSZip)

    const fileName = getFileNameWithFormat(fileNameFormat, 'docx', {
        title: conversation.title,
        chatId,
        createTime: conversation.createTime,
        updateTime: conversation.updateTime,
    })
    downloadFile(fileName, DOCX_MIME, blob)
    return true
}

/** Same messages, order and labels as the PDF export. */
export function conversationToDocxBlocks(conversation: ConversationResult, s: PdfSettings): Block[] {
    const enableSources = ScriptStorage.get<boolean>(KEY_SOURCES_ENABLED) ?? true
    const messages: DocMessage[] = []

    for (const { message, thinking } of conversation.conversationNodes) {
        if (!message || !message.content) continue
        if (shouldSkipMessageInExport(message)) continue
        const isUser = message.author.role === 'user'
        const images: string[] = []
        let omitted = 0
        // Collect images separately; the text keeps a marker we strip below
        const renderImage = (src: string) => {
            if (s.includeImages && src.startsWith('data:')) images.push(src)
            else omitted++
            return ''
        }
        const time = s.showMessageTime && message.create_time ? new Date(message.create_time * 1000).toLocaleString() : undefined
        const files = getFileAttachmentNames(message)

        if (isUser) {
            const text = transformContent(message.content, message.metadata, input => input, renderImage)
            messages.push({ role: 'user', text: text.trim(), images, omittedImages: s.includeImages ? 0 : omitted, files, time })
            continue
        }

        // Assistant: citations and footnotes as in the Markdown export, math kept as written
        const steps: Array<(input: string) => string> = [
            input => transformContentReferences(input, message.metadata, { includeSourceList: enableSources, sourceListLabel: i18n.t('Sources') }),
            input => transformFootNotes(input, message.metadata),
        ]
        const markdown = transformContent(message.content, message.metadata, input => steps.reduce((acc, fn) => fn(acc), input), src => (s.includeImages && src.startsWith('data:') ? `\n\n![image](${src})\n\n` : ''))
        const { text, restoreSource } = protectMath(markdown)
        const blocks = blocksFromMarkdown(text, restoreSource)

        let thinkingBlocks: Block[] | null = null
        if (thinking) {
            const thoughts = thinking.thoughts.map(t => t.content || t.summary).filter(Boolean).join('\n\n')
            const parts = [...(thinking.activities ?? []).map(a => `- ${a}`), thoughts].filter(Boolean).join('\n\n')
            if (parts.trim()) thinkingBlocks = blocksFromMarkdown(parts)
        }
        messages.push({ role: 'assistant', blocks, thinking: thinkingBlocks, files, time })
    }

    const meta: Array<{ text: string, link?: string }> = []
    const source = `${baseUrl}/c/${conversation.id}`
    if (s.showDate) meta.push({ text: new Date().toLocaleString() })
    if (s.showModel && conversation.model) meta.push({ text: conversation.model })
    if (s.showLink) meta.push({ text: source, link: source })

    return conversationBlocks({
        title: conversation.title,
        showTitle: s.showTitle,
        meta,
        tableOfContents: s.tableOfContents,
        pageBreakPerPrompt: s.pageBreakPerPrompt,
        showRoleLabels: s.showRoleLabels,
        userLabel: s.userLabel,
        assistantLabel: s.assistantLabel,
    }, messages)
}
