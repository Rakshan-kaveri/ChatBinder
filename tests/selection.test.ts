import { describe, expect, it } from 'vitest'
import { applyExportSelection, applyExportSelectionToRaw, clearExportSelection, filterFromDefaults, filterFromMap, filterMessage, setExportSelection } from '../src/utils/selection'
import type { ApiConversationWithId, ConversationNode, ConversationNodeMessage } from '../src/api'

const image = { content_type: 'image_asset_pointer', asset_pointer: 'sediment://file_a', width: 10, height: 10, size_bytes: 1 }

function msg(id: string, role: 'user' | 'assistant' | 'tool', content: any, metadata: any = {}): ConversationNodeMessage {
    return { id, author: { role, name: null, metadata: {} }, content, metadata, recipient: 'all' } as any
}

const userWithImage = msg('u1', 'user', { content_type: 'multimodal_text', parts: [image, 'Describe this picture'] })
const reply = msg('a1', 'assistant', { content_type: 'text', parts: ['It shows a square.'] })
const generated = msg('g1', 'tool', { content_type: 'multimodal_text', parts: [image] })

const nodes: ConversationNode[] = [userWithImage, reply, generated].map(m => ({ id: m.id, children: [], message: m, thinking: m.id === 'a1' ? { thoughts: [] } as any : undefined }))

describe('filterMessage', () => {
    it('keeps the message when text and images are both on', () => {
        expect(filterMessage(userWithImage, { text: true, images: true })).toBe(userWithImage)
    })

    it('drops the message when both are off', () => {
        expect(filterMessage(reply, { text: false, images: false })).toBeNull()
    })

    it('removes images and keeps the prompt text', () => {
        const out = filterMessage(userWithImage, { text: true, images: false })!
        expect((out.content as any).parts).toEqual(['Describe this picture'])
        expect((userWithImage.content as any).parts).toHaveLength(2)
    })

    it('keeps only images when the text is off', () => {
        const out = filterMessage(userWithImage, { text: false, images: true })!
        expect((out.content as any).parts).toEqual([image])
    })

    it('drops a text-only reply when its text is off', () => {
        expect(filterMessage(reply, { text: false, images: true })).toBeNull()
    })

    it('drops a generated-image message when images are off', () => {
        expect(filterMessage(generated, { text: true, images: false })).toBeNull()
    })

    it('removes chart images from code output but keeps its text', () => {
        const exec = msg('e1', 'tool', { content_type: 'execution_output', text: 'done' }, {
            aggregate_result: { messages: [{ message_type: 'image', image_url: 'x' }, { message_type: 'stream', text: 'log' }] },
        })
        const out = filterMessage(exec, { text: true, images: false })!
        expect(out.metadata!.aggregate_result!.messages).toEqual([{ message_type: 'stream', text: 'log' }])
    })
})

describe('applyExportSelection', () => {
    it('applies a per-message map and drops reply thinking with the reply text', () => {
        setExportSelection('chat', filterFromMap(new Map([
            ['u1', { text: false, images: true }],
            ['a1', { text: true, images: true }],
        ])))
        const out = applyExportSelection('chat', nodes)
        clearExportSelection()
        expect(out.map(n => n.message!.id)).toEqual(['u1', 'a1'])
        expect((out[0].message!.content as any).parts).toEqual([image])
        expect(out[1].thinking).toBeDefined()
    })

    it('filters by role with the Include defaults', () => {
        setExportSelection('chat', filterFromDefaults({ prompt: false, reply: true, images: false }))
        const out = applyExportSelection('chat', nodes)
        clearExportSelection()
        expect(out.map(n => n.message!.id)).toEqual(['a1'])
    })

    it('leaves other chats alone', () => {
        setExportSelection('chat', filterFromDefaults({ prompt: false, reply: false, images: false }))
        expect(applyExportSelection('other', nodes)).toBe(nodes)
        clearExportSelection()
    })

    it('blanks dropped messages in the raw conversation but keeps the tree', () => {
        const raw = {
            id: 'chat',
            title: 't',
            mapping: Object.fromEntries(nodes.map(n => [n.id, { id: n.id, children: [], message: n.message }])),
        } as unknown as ApiConversationWithId
        setExportSelection('chat', filterFromDefaults({ prompt: false, reply: true, images: true }))
        const out = applyExportSelectionToRaw(raw)
        clearExportSelection()
        expect(Object.keys(out.mapping)).toEqual(['u1', 'a1', 'g1'])
        expect(out.mapping.u1.message!.content).toEqual({ content_type: 'multimodal_text', parts: [image] })
        expect(out.mapping.a1.message).toBe(reply)
    })
})
