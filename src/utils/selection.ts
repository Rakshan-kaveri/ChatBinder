import type { ApiConversationWithId, ConversationNode, ConversationNodeMessage } from '../api'

/**
 * What to keep of one message: its text (prompt or reply) and its images.
 * Both false drops the message.
 */
export interface MessageFilter {
    text: boolean
    images: boolean
}

export type MessageFilterFn = (message: ConversationNodeMessage) => MessageFilter | null

/**
 * Active selection from the "Select messages" panel or the include switches.
 * While set for a chat, every exporter only sees what the filter keeps,
 * because they all go through `processConversation` (JSON uses
 * `applyExportSelectionToRaw`).
 */
let selection: { chatId: string, filter: MessageFilterFn } | null = null

export function setExportSelection(chatId: string, filter: MessageFilterFn) {
    selection = { chatId, filter }
}

export function clearExportSelection() {
    selection = null
}

/** Run an export with a filter, then restore the full chat. */
export async function withSelection<T>(chatId: string, filter: MessageFilterFn, fn: () => Promise<T>): Promise<T> {
    setExportSelection(chatId, filter)
    try {
        return await fn()
    }
    finally {
        clearExportSelection()
    }
}

/** Filter for a fixed set of message ids, as picked in the panel. */
export function filterFromMap(map: Map<string, MessageFilter>): MessageFilterFn {
    return message => map.get(message.id) ?? null
}

/** Filter by role, for one-click exports with the include switches. */
export function filterFromDefaults(include: { prompt: boolean, reply: boolean, images: boolean }): MessageFilterFn {
    return message => message.author.role === 'user'
        ? { text: include.prompt, images: include.images }
        : { text: include.reply, images: include.images }
}

function isImagePart(part: unknown) {
    return typeof part === 'object' && part !== null && (part as any).content_type === 'image_asset_pointer'
}

/**
 * Returns the message with text or images taken out, or null when nothing is
 * left. The input is not modified.
 */
export function filterMessage(message: ConversationNodeMessage, filter: MessageFilter): ConversationNodeMessage | null {
    if (!filter.text && !filter.images) return null
    if (filter.text && filter.images) return message

    const content = message.content as any
    switch (content.content_type) {
        case 'multimodal_text': {
            const parts = (content.parts ?? []).filter((part: unknown) => isImagePart(part) ? filter.images : filter.text)
            const hasContent = parts.some((p: unknown) => isImagePart(p) || (typeof p === 'string' ? p.trim() : true))
            if (!hasContent) return null
            return { ...message, content: { ...content, parts } }
        }
        case 'execution_output': {
            const images = (message.metadata?.aggregate_result?.messages ?? []).filter(m => m.message_type === 'image')
            if (filter.images) {
                // Images only: keep the message for its chart images.
                return images.length ? message : null
            }
            if (!message.metadata?.aggregate_result) return message
            return {
                ...message,
                metadata: {
                    ...message.metadata,
                    aggregate_result: {
                        ...message.metadata.aggregate_result,
                        messages: message.metadata.aggregate_result.messages.filter(m => m.message_type !== 'image'),
                    },
                },
            }
        }
        default:
            // Plain text, code, quotes: these are all text.
            return filter.text ? message : null
    }
}

export function applyExportSelection(chatId: string, nodes: ConversationNode[]): ConversationNode[] {
    if (!selection || selection.chatId !== chatId) return nodes
    const { filter } = selection
    const result: ConversationNode[] = []
    for (const node of nodes) {
        if (!node.message) continue
        const f = filter(node.message)
        if (!f) continue
        const message = filterMessage(node.message, f)
        if (!message) continue
        // Thinking belongs to the reply text.
        result.push({ ...node, message, thinking: f.text ? node.thinking : undefined })
    }
    return result
}

/**
 * Same filter for the raw API response (JSON export). Dropped messages
 * become empty nodes so the parent/child chain stays intact.
 */
export function applyExportSelectionToRaw<T extends ApiConversationWithId>(conversation: T): T {
    if (!selection || selection.chatId !== conversation.id) return conversation
    const { filter } = selection
    const mapping: Record<string, ConversationNode> = {}
    for (const [id, node] of Object.entries(conversation.mapping)) {
        if (!node.message || node.message.author.role === 'system') {
            mapping[id] = node
            continue
        }
        const f = filter(node.message)
        const message = f ? filterMessage(node.message, f) : null
        mapping[id] = message ? { ...node, message } : { ...node, message: undefined }
    }
    return { ...conversation, mapping } as T
}

/** Panel-wide "Include" switches, also used by one-click exports. */
export interface IncludeParts {
    prompt: boolean
    reply: boolean
    images: boolean
}

export const KEY_INCLUDE_PARTS = 'exporter:include_parts'
export const defaultInclude: IncludeParts = { prompt: true, reply: true, images: true }

export function isFullInclude(include: IncludeParts) {
    return include.prompt && include.reply && include.images
}
