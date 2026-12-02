/**
 * Word export for the Gemini, Claude and DeepSeek scripts (plain JS, no
 * build step). Exposes `globalThis.CBDocx`. Built to extension/dist/docx.js.
 */
import { gcsBlocks } from '../docx/conversation'
import { blocksFromElement } from '../docx/fromDom'
import { normalizeImages } from '../docx/images'
import { DOCX_MIME, MARGIN_MM, buildDocx } from '../docx/writer'
import type { GcsItem, GcsMeta, GcsSettings } from '../docx/conversation'
import type { FontChoice, PageFormat } from '../docx/model'
import type { ZipConstructor } from '../docx/writer'

interface GcsAllSettings extends GcsSettings {
    pageFormat: PageFormat
    pageMargin: keyof typeof MARGIN_MM
    fontFamily: FontChoice
    fontSize: number
    removePageNumber: boolean
}

async function exportChat(items: GcsItem[], meta: GcsMeta, settings: GcsAllSettings, siteName: string, Zip: ZipConstructor): Promise<Blob> {
    const blocks = gcsBlocks(items, meta, settings, siteName)
    await normalizeImages(blocks)
    return buildDocx(blocks, {
        title: meta.title,
        pageFormat: settings.pageFormat,
        marginMm: MARGIN_MM[settings.pageMargin] ?? 18,
        font: settings.fontFamily,
        fontSizePx: settings.fontSize,
        pageNumbers: !settings.removePageNumber,
        lang: document.documentElement.lang || navigator.language || 'en-US',
    }, Zip)
}

;(globalThis as any).CBDocx = { exportChat, blocksFromElement, buildDocx, MIME: DOCX_MIME }
