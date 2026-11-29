import type { ConversationNode } from '../api'

/**
 * Message selection for the "Select Messages" panel. While a selection is
 * active for a chat, every exporter only sees the chosen messages, because
 * they all go through `processConversation`.
 */
let selection: { chatId: string, ids: Set<string> } | null = null

export function setExportSelection(chatId: string, ids: Iterable<string>) {
    selection = { chatId, ids: new Set(ids) }
}

export function clearExportSelection() {
    selection = null
}

export function applyExportSelection(chatId: string, nodes: ConversationNode[]): ConversationNode[] {
    if (!selection || selection.chatId !== chatId) return nodes
    const { ids } = selection
    return nodes.filter(node => node.message && ids.has(node.message.id))
}

/** Run an export with only the given messages, then restore the full chat. */
export async function withSelection<T>(chatId: string, ids: Iterable<string>, fn: () => Promise<T>): Promise<T> {
    setExportSelection(chatId, ids)
    try {
        return await fn()
    }
    finally {
        clearExportSelection()
    }
}
