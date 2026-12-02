/**
 * Writes the document model as a real Office Open XML (.docx) package that
 * opens in Microsoft Word and LibreOffice: styles, numbering for lists,
 * tables, monospace code, images, links and an optional page-number footer.
 *
 * No DOM needed. The zip library is passed in, so the ChatGPT bundle (npm
 * jszip) and the Gemini/Claude/DeepSeek scripts (vendored JSZip) share it.
 */
import type { Block, DocxOptions, FontChoice, PageFormat, ParaStyle, Run } from './model'

interface ZipLike {
    file: (name: string, data: string | Uint8Array, options?: { base64?: boolean }) => unknown
    generateAsync: (options: { type: 'blob' | 'uint8array', mimeType?: string, compression?: 'DEFLATE' }) => Promise<any>
}
export type ZipConstructor = new () => ZipLike

export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
const NS_DRAW = 'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"'
const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'

/** Page sizes in twentieths of a point (portrait). */
const PAGES: Record<PageFormat, [number, number]> = {
    A4: [11906, 16838],
    Letter: [12240, 15840],
    Legal: [12240, 20160],
    A3: [16838, 23811],
    A5: [8391, 11906],
}

const FONTS: Record<FontChoice, string> = {
    system: 'Calibri',
    sans: 'Arial',
    serif: 'Georgia',
    mono: 'Courier New',
}
/** Monospace in Word and in LibreOffice (as Liberation Mono). */
export const CODE_FONT = 'Courier New'

const STYLE_IDS: Record<ParaStyle, string | null> = {
    normal: null,
    title: 'Title',
    quote: 'Quote',
    meta: 'Meta',
    role: 'Role',
    user: 'UserText',
    thought: 'Thought',
    thoughtTitle: 'ThoughtTitle',
    toc: 'TocEntry',
    sources: 'Sources',
}

// Characters XML 1.0 does not allow, plus lone surrogates.
// eslint-disable-next-line no-control-regex
const INVALID_XML = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g

export function xmlEscape(text: string): string {
    return text.replace(INVALID_XML, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))
}

const twipsFromMm = (mm: number) => Math.round(mm * 56.6929)

interface Img { id: string, file: string, data: Uint8Array, cx: number, cy: number }

export interface ImageSize { width: number, height: number, mime: 'image/png' | 'image/jpeg' | 'image/gif' }

function base64ToBytes(b64: string): Uint8Array {
    const bin = atob(b64)
    const out = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
    return out
}

/** Pixel size of a PNG, JPEG or GIF from its header. */
export function imageSize(bytes: Uint8Array): ImageSize | null {
    const u32 = (i: number) => ((bytes[i] << 24) | (bytes[i + 1] << 16) | (bytes[i + 2] << 8) | bytes[i + 3]) >>> 0
    if (bytes.length > 24 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) {
        return { width: u32(16), height: u32(20), mime: 'image/png' }
    }
    if (bytes.length > 10 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) {
        return { width: bytes[6] | (bytes[7] << 8), height: bytes[8] | (bytes[9] << 8), mime: 'image/gif' }
    }
    if (bytes.length > 4 && bytes[0] === 0xFF && bytes[1] === 0xD8) {
        let i = 2
        while (i + 9 < bytes.length) {
            if (bytes[i] !== 0xFF) {
                i++
                continue
            }
            const marker = bytes[i + 1]
            if (marker === 0xD8 || marker === 0x01 || (marker >= 0xD0 && marker <= 0xD7)) {
                i += 2
                continue
            }
            const len = (bytes[i + 2] << 8) | bytes[i + 3]
            if (marker >= 0xC0 && marker <= 0xCF && marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC) {
                return { height: (bytes[i + 5] << 8) | bytes[i + 6], width: (bytes[i + 7] << 8) | bytes[i + 8], mime: 'image/jpeg' }
            }
            i += 2 + len
        }
    }
    return null
}

/** Decoded image from a data URL, or null if it is not a PNG/JPEG/GIF. */
export function decodeDataUrl(src: string): { bytes: Uint8Array, size: ImageSize } | null {
    const m = /^data:([\w/+.-]+)?(;[^,]*)?,(.*)$/s.exec(src)
    if (!m || !/;base64/i.test(m[2] ?? '')) return null
    try {
        const bytes = base64ToBytes(m[3].replace(/\s+/g, ''))
        const size = imageSize(bytes)
        return size && size.width > 0 && size.height > 0 ? { bytes, size } : null
    }
    catch {
        return null
    }
}

class Writer {
    body: string[] = []
    rels: Array<{ id: string, type: string, target: string, external?: boolean }> = []
    images: Img[] = []
    nums: Array<{ id: number, abstract: number, level: number, start: number }> = []
    private relSeq = 10
    private picSeq = 1
    readonly textWidth: number
    readonly maxImageHeight: number

    constructor(readonly opts: Required<DocxOptions>) {
        const [w, h] = PAGES[opts.pageFormat] ?? PAGES.A4
        const margin = twipsFromMm(opts.marginMm)
        this.textWidth = Math.max(2000, w - 2 * margin)
        this.maxImageHeight = Math.max(2000, Math.round((h - 2 * margin) * 0.62))
    }

    linkRel(target: string): string {
        const existing = this.rels.find(r => r.external && r.target === target)
        if (existing) return existing.id
        const id = `rId${this.relSeq++}`
        this.rels.push({ id, type: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink', target, external: true })
        return id
    }

    // ── runs ──

    runXml(r: Run): string {
        const props: string[] = []
        if (r.link) props.push('<w:rStyle w:val="Hyperlink"/>')
        else if (r.code) props.push('<w:rStyle w:val="CodeChar"/>')
        if (r.bold) props.push('<w:b/><w:bCs/>')
        if (r.italic) props.push('<w:i/><w:iCs/>')
        if (r.strike) props.push('<w:strike/>')
        if (r.underline) props.push('<w:u w:val="single"/>')
        if (r.sup) props.push('<w:vertAlign w:val="superscript"/>')
        else if (r.sub) props.push('<w:vertAlign w:val="subscript"/>')
        const rPr = props.length ? `<w:rPr>${props.join('')}</w:rPr>` : ''
        const parts: string[] = []
        const lines = r.text.split('\n')
        lines.forEach((line, li) => {
            if (li > 0) parts.push('<w:br/>')
            line.split('\t').forEach((seg, si) => {
                if (si > 0) parts.push('<w:tab/>')
                if (seg) parts.push(`<w:t xml:space="preserve">${xmlEscape(seg)}</w:t>`)
            })
        })
        if (!parts.length) return ''
        return `<w:r>${rPr}${parts.join('')}</w:r>`
    }

    runsXml(runs: Run[]): string {
        let out = ''
        let i = 0
        while (i < runs.length) {
            const r = runs[i]
            if (r.link && /^(https?:|mailto:)/i.test(r.link)) {
                // Group neighbouring runs of the same link into one hyperlink
                const target = r.link
                let inner = ''
                while (i < runs.length && runs[i].link === target) inner += this.runXml(runs[i++])
                if (inner) out += `<w:hyperlink r:id="${this.linkRel(target)}" w:history="1">${inner}</w:hyperlink>`
                continue
            }
            out += this.runXml(r.link ? { ...r, link: undefined } : r)
            i++
        }
        return out
    }

    // ── paragraphs ──

    p(content: string, o: { style?: string | null, keepNext?: boolean, pageBreakBefore?: boolean, num?: { id: number, level: number }, indent?: number, spacingAfter?: number, spacingBefore?: number, align?: string } = {}) {
        const pPr: string[] = []
        if (o.style) pPr.push(`<w:pStyle w:val="${o.style}"/>`)
        if (o.keepNext) pPr.push('<w:keepNext/>')
        if (o.pageBreakBefore) pPr.push('<w:pageBreakBefore/>')
        if (o.num) pPr.push(`<w:numPr><w:ilvl w:val="${o.num.level}"/><w:numId w:val="${o.num.id}"/></w:numPr>`)
        if (o.spacingAfter != null || o.spacingBefore != null) {
            pPr.push(`<w:spacing${o.spacingBefore != null ? ` w:before="${o.spacingBefore}"` : ''}${o.spacingAfter != null ? ` w:after="${o.spacingAfter}"` : ''}/>`)
        }
        if (o.indent) pPr.push(`<w:ind w:left="${o.indent}"/>`)
        if (o.align && o.align !== 'left') pPr.push(`<w:jc w:val="${o.align === 'center' ? 'center' : 'right'}"/>`)
        return `<w:p>${pPr.length ? `<w:pPr>${pPr.join('')}</w:pPr>` : ''}${content}</w:p>`
    }

    // ── blocks ──

    blocks(list: Block[], ctx: { indent: number, level: number }): string[] {
        const out: string[] = []
        for (const b of list) out.push(...this.block(b, ctx))
        return out
    }

    block(b: Block, ctx: { indent: number, level: number }): string[] {
        switch (b.type) {
            case 'para': {
                const style = STYLE_IDS[b.style ?? 'normal']
                return [this.p(this.runsXml(b.runs), { style, keepNext: b.keepNext, pageBreakBefore: b.pageBreakBefore, indent: ctx.indent || undefined, align: b.align })]
            }
            case 'heading':
                return [this.p(this.runsXml(b.runs), { style: `Heading${b.level}`, indent: ctx.indent || undefined })]
            case 'hr':
                return [this.p('', { style: 'Rule', indent: ctx.indent || undefined })]
            case 'pagebreak':
                return ['<w:p><w:r><w:br w:type="page"/></w:r></w:p>']
            case 'code':
                return this.code(b.text, ctx.indent)
            case 'image':
                return [this.image(b.src, b.alt, ctx.indent)]
            case 'list':
                return this.list(b, ctx)
            case 'table':
                return this.table(b, ctx)
        }
    }

    /**
     * A code block: a one-cell shaded table holding one monospace paragraph
     * per line. Draws the same box in Word and LibreOffice (bordered
     * paragraphs do not).
     */
    code(text: string, indent: number): string[] {
        const lines = text.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n')
        const width = Math.max(1000, this.textWidth - indent)
        const paras = lines.map(line => this.p(line ? this.runXml({ text: line }) : '', { style: 'Code' })).join('')
        const border = 'w:val="single" w:sz="4" w:space="0" w:color="D8DEE4"'
        const ind = indent ? `<w:tblInd w:w="${indent}" w:type="dxa"/>` : ''
        return [
            `<w:tbl><w:tblPr><w:tblW w:w="${width}" w:type="dxa"/>${ind}<w:tblBorders><w:top ${border}/><w:left ${border}/><w:bottom ${border}/><w:right ${border}/></w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="100" w:type="dxa"/><w:left w:w="140" w:type="dxa"/><w:bottom w:w="100" w:type="dxa"/><w:right w:w="140" w:type="dxa"/></w:tblCellMar><w:tblLook w:val="0000" w:firstRow="0" w:lastRow="0" w:firstColumn="0" w:lastColumn="0" w:noHBand="1" w:noVBand="1"/></w:tblPr><w:tblGrid><w:gridCol w:w="${width}"/></w:tblGrid><w:tr><w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="F6F8FA"/></w:tcPr>${paras}</w:tc></w:tr></w:tbl>`,
            this.p('', { style: 'TableGap' }),
        ]
    }

    image(src: string, alt: string | undefined, indent: number): string {
        const decoded = decodeDataUrl(src)
        if (!decoded) return this.p(this.runXml({ text: `[${alt || 'image'}]`, italic: true }), { style: 'Meta', indent: indent || undefined })
        const { bytes, size } = decoded
        const maxW = (this.textWidth - indent) * 635
        const maxH = this.maxImageHeight * 635
        let cx = size.width * 9525
        let cy = size.height * 9525
        const scale = Math.min(1, maxW / cx, maxH / cy)
        cx = Math.round(cx * scale)
        cy = Math.round(cy * scale)
        const n = this.picSeq++
        const ext = size.mime === 'image/png' ? 'png' : size.mime === 'image/gif' ? 'gif' : 'jpeg'
        const id = `rId${this.relSeq++}`
        const file = `image${n}.${ext}`
        this.images.push({ id, file, data: bytes, cx, cy })
        this.rels.push({ id, type: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image', target: `media/${file}` })
        const descr = xmlEscape(alt || 'Image')
        const drawing = `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="${n}" name="Picture ${n}" descr="${descr}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${n}" name="${file}" descr="${descr}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`
        return this.p(drawing, { indent: indent || undefined })
    }

    list(b: Extract<Block, { type: 'list' }>, ctx: { indent: number, level: number }): string[] {
        const level = Math.min(ctx.level, 8)
        let numId = 1
        if (b.ordered) {
            numId = this.nums.length + 2
            this.nums.push({ id: numId, abstract: 1, level, start: b.start ?? 1 })
        }
        const itemIndent = 360 * (level + 2)
        const out: string[] = []
        b.items.forEach((item, idx) => {
            let numbered = false
            const check = b.checked?.[idx]
            const prefix = check == null ? '' : (check ? '☑ ' : '☐ ')
            for (const child of item) {
                if (!numbered && (child.type === 'para' || child.type === 'heading')) {
                    const runs = prefix ? [{ text: prefix }, ...child.runs] : child.runs
                    out.push(this.p(this.runsXml(runs), { style: 'ListParagraph', num: { id: numId, level } }))
                    numbered = true
                    continue
                }
                if (child.type === 'list') {
                    if (!numbered) {
                        // Item that starts with a sub-list: give it an empty numbered line
                        out.push(this.p('', { style: 'ListParagraph', num: { id: numId, level } }))
                        numbered = true
                    }
                    out.push(...this.list(child, { indent: itemIndent, level: level + 1 }))
                    continue
                }
                if (!numbered) {
                    out.push(this.p(prefix ? this.runXml({ text: prefix }) : '', { style: 'ListParagraph', num: { id: numId, level } }))
                    numbered = true
                }
                out.push(...this.block(child, { indent: itemIndent, level: level + 1 }))
            }
            if (!numbered) out.push(this.p(prefix ? this.runXml({ text: prefix }) : '', { style: 'ListParagraph', num: { id: numId, level } }))
        })
        return out
    }

    table(b: Extract<Block, { type: 'table' }>, ctx: { indent: number, level: number }): string[] {
        const cols = Math.max(1, ...b.rows.map(r => r.cells.length))
        const width = Math.max(1000, this.textWidth - ctx.indent)
        const colW = Math.floor(width / cols)
        const grid = Array.from({ length: cols }, () => `<w:gridCol w:w="${colW}"/>`).join('')
        const rows = b.rows.map((row) => {
            const cells = Array.from({ length: cols }, (_, i) => {
                const content = row.cells[i] ?? []
                const inner = content.length
                    ? this.blocks(row.header ? content.map(c => (c.type === 'para' ? { ...c, runs: c.runs.map(r => ({ ...r, bold: true })) } : c)) : content, { indent: 0, level: 0 }).join('')
                    : ''
                const ends = inner.endsWith('</w:p>') ? inner : `${inner}<w:p/>`
                const shd = row.header ? '<w:shd w:val="clear" w:color="auto" w:fill="F2F2F2"/>' : ''
                return `<w:tc><w:tcPr><w:tcW w:w="${colW}" w:type="dxa"/>${shd}</w:tcPr>${ends}</w:tc>`
            }).join('')
            return `<w:tr>${row.header ? '<w:trPr><w:tblHeader/></w:trPr>' : ''}${cells}</w:tr>`
        }).join('')
        const ind = ctx.indent ? `<w:tblInd w:w="${ctx.indent}" w:type="dxa"/>` : ''
        return [
            `<w:tbl><w:tblPr><w:tblStyle w:val="ChatTable"/><w:tblW w:w="${width}" w:type="dxa"/>${ind}<w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" w:firstColumn="0" w:lastColumn="0" w:noHBand="1" w:noVBand="1"/></w:tblPr><w:tblGrid>${grid}</w:tblGrid>${rows}</w:tbl>`,
            // Keeps two tables from merging and gives room after the table
            this.p('', { style: 'TableGap' }),
        ]
    }
}

function stylesXml(font: string, halfPoints: number, lang: string): string {
    const hp = (f: number) => Math.max(14, Math.round(halfPoints * f))
    const pStyle = (id: string, name: string, pPr: string, rPr: string, extra = '') => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/>${extra}<w:qFormat/>${pPr ? `<w:pPr>${pPr}</w:pPr>` : ''}${rPr ? `<w:rPr>${rPr}</w:rPr>` : ''}</w:style>`
    const heading = (n: number, f: number) => pStyle(`Heading${n}`, `heading ${n}`, `<w:keepNext/><w:keepLines/><w:spacing w:before="${n <= 2 ? 280 : 200}" w:after="100"/><w:outlineLvl w:val="${n - 1}"/>`, `<w:b/><w:bCs/><w:sz w:val="${hp(f)}"/><w:szCs w:val="${hp(f)}"/>`, '<w:next w:val="Normal"/>')
    const codeFonts = `<w:rFonts w:ascii="${CODE_FONT}" w:hAnsi="${CODE_FONT}" w:cs="${CODE_FONT}" w:eastAsia="${CODE_FONT}"/>`
    return `${XML_HEAD}<w:styles ${NS}>
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}" w:eastAsia="${font}"/><w:sz w:val="${halfPoints}"/><w:szCs w:val="${halfPoints}"/><w:lang w:val="${lang}"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
<w:style w:type="character" w:default="1" w:styleId="DefaultParagraphFont"><w:name w:val="Default Paragraph Font"/><w:uiPriority w:val="1"/><w:semiHidden/></w:style>
${pStyle('Title', 'Title', '<w:spacing w:after="80"/>', `<w:b/><w:bCs/><w:sz w:val="${hp(1.8)}"/><w:szCs w:val="${hp(1.8)}"/>`, '<w:next w:val="Normal"/>')}
${heading(1, 1.5)}${heading(2, 1.3)}${heading(3, 1.15)}${heading(4, 1.05)}${heading(5, 1)}${heading(6, 1)}
${pStyle('Meta', 'Meta', '<w:spacing w:after="160"/>', `<w:color w:val="6B6B6B"/><w:sz w:val="${hp(0.85)}"/><w:szCs w:val="${hp(0.85)}"/>`)}
${pStyle('Role', 'Role', '<w:keepNext/><w:spacing w:before="240" w:after="60"/>', `<w:b/><w:bCs/><w:color w:val="404040"/><w:sz w:val="${hp(0.9)}"/><w:szCs w:val="${hp(0.9)}"/>`)}
${pStyle('UserText', 'Prompt', '<w:pBdr><w:left w:val="single" w:sz="18" w:space="8" w:color="AB68FF"/></w:pBdr><w:shd w:val="clear" w:color="auto" w:fill="F4F4F4"/><w:spacing w:after="80"/><w:ind w:left="120" w:right="120"/>', '')}
${pStyle('Quote', 'Quote', '<w:pBdr><w:left w:val="single" w:sz="12" w:space="8" w:color="D0D0D0"/></w:pBdr><w:ind w:left="240"/>', '<w:color w:val="555555"/>')}
${pStyle('Thought', 'Thinking', '<w:pBdr><w:left w:val="single" w:sz="12" w:space="8" w:color="D0D0D0"/></w:pBdr><w:ind w:left="240"/>', `<w:color w:val="6B6B6B"/><w:sz w:val="${hp(0.9)}"/><w:szCs w:val="${hp(0.9)}"/>`)}
${pStyle('ThoughtTitle', 'Thinking Title', '<w:keepNext/><w:ind w:left="240"/><w:spacing w:after="40"/>', `<w:b/><w:bCs/><w:color w:val="6B6B6B"/><w:sz w:val="${hp(0.9)}"/><w:szCs w:val="${hp(0.9)}"/>`)}
${pStyle('Sources', 'Sources', '<w:spacing w:after="40"/>', `<w:color w:val="555555"/><w:sz w:val="${hp(0.85)}"/><w:szCs w:val="${hp(0.85)}"/>`)}
${pStyle('TocEntry', 'TOC Entry', '<w:spacing w:after="40"/><w:ind w:left="240"/>', '')}
${pStyle('ListParagraph', 'List Paragraph', '<w:spacing w:after="60"/><w:contextualSpacing/>', '')}
${pStyle('Code', 'Code', '<w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/>', `${codeFonts}<w:noProof/><w:sz w:val="${hp(0.86)}"/><w:szCs w:val="${hp(0.86)}"/>`)}
${pStyle('Rule', 'Horizontal Rule', '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="D0D0D0"/></w:pBdr><w:spacing w:after="160"/>', '<w:sz w:val="8"/><w:szCs w:val="8"/>')}
${pStyle('TableGap', 'Table Gap', '<w:spacing w:after="80" w:line="120" w:lineRule="auto"/>', '<w:sz w:val="8"/><w:szCs w:val="8"/>')}
<w:style w:type="character" w:styleId="CodeChar"><w:name w:val="Inline Code"/><w:qFormat/><w:rPr>${codeFonts}<w:noProof/><w:sz w:val="${hp(0.9)}"/><w:szCs w:val="${hp(0.9)}"/><w:shd w:val="clear" w:color="auto" w:fill="EFF1F3"/></w:rPr></w:style>
<w:style w:type="character" w:styleId="Hyperlink"><w:name w:val="Hyperlink"/><w:rPr><w:color w:val="0B65C2"/><w:u w:val="single"/></w:rPr></w:style>
<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:semiHidden/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>
<w:style w:type="table" w:styleId="ChatTable"><w:name w:val="Chat Table"/><w:basedOn w:val="TableNormal"/><w:pPr><w:spacing w:before="40" w:after="40"/></w:pPr><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="D0D0D0"/><w:left w:val="single" w:sz="4" w:space="0" w:color="D0D0D0"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="D0D0D0"/><w:right w:val="single" w:sz="4" w:space="0" w:color="D0D0D0"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="D0D0D0"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="D0D0D0"/></w:tblBorders><w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>
</w:styles>`
}

function numberingXml(nums: Writer['nums']): string {
    const bullets = ['•', '◦', '▪']
    const formats = ['decimal', 'lowerLetter', 'lowerRoman']
    const lvl = (i: number, fmt: string, text: string) => `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="${fmt}"/><w:lvlText w:val="${xmlEscape(text)}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${360 * (i + 2)}" w:hanging="360"/></w:pPr></w:lvl>`
    const bulletLevels = Array.from({ length: 9 }, (_, i) => lvl(i, 'bullet', bullets[i % 3])).join('')
    const orderedLevels = Array.from({ length: 9 }, (_, i) => lvl(i, formats[i % 3], `%${i + 1}.`)).join('')
    const instances = nums.map(n => `<w:num w:numId="${n.id}"><w:abstractNumId w:val="${n.abstract}"/><w:lvlOverride w:ilvl="${n.level}"><w:startOverride w:val="${n.start}"/></w:lvlOverride></w:num>`).join('')
    return `${XML_HEAD}<w:numbering ${NS}><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/>${bulletLevels}</w:abstractNum><w:abstractNum w:abstractNumId="1"><w:multiLevelType w:val="hybridMultilevel"/>${orderedLevels}</w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>${instances}</w:numbering>`
}

function normalizeOptions(o: DocxOptions): Required<DocxOptions> {
    return {
        title: o.title || 'Chat',
        pageFormat: o.pageFormat && PAGES[o.pageFormat] ? o.pageFormat : 'A4',
        marginMm: Number.isFinite(o.marginMm) ? Math.min(60, Math.max(3, o.marginMm!)) : 18,
        font: o.font && FONTS[o.font] ? o.font : 'system',
        fontSizePx: Number.isFinite(o.fontSizePx) ? Math.min(24, Math.max(8, o.fontSizePx!)) : 13,
        pageNumbers: o.pageNumbers ?? true,
        lang: o.lang || 'en-US',
    }
}

/** Builds the .docx package. Resolves to a Blob (or bytes with `type: 'uint8array'`). */
export async function buildDocx(blocks: Block[], options: DocxOptions, Zip: ZipConstructor, type: 'blob' | 'uint8array' = 'blob'): Promise<any> {
    const opts = normalizeOptions(options)
    const w = new Writer(opts)
    const bodyXml = w.blocks(blocks, { indent: 0, level: 0 }).join('')
    const [pw, ph] = PAGES[opts.pageFormat]
    const margin = twipsFromMm(opts.marginMm)
    const halfPoints = Math.round(opts.fontSizePx * 1.5)
    const footerRel = opts.pageNumbers ? '<w:footerReference w:type="default" r:id="rIdFooter"/>' : ''
    const sect = `<w:sectPr>${footerRel}<w:pgSz w:w="${pw}" w:h="${ph}"/><w:pgMar w:top="${margin}" w:right="${margin}" w:bottom="${margin}" w:left="${margin}" w:header="${Math.round(margin / 2)}" w:footer="${Math.round(margin / 2)}" w:gutter="0"/><w:cols w:space="720"/></w:sectPr>`
    const documentXml = `${XML_HEAD}<w:document ${NS} ${NS_DRAW}><w:body>${bodyXml}${sect}</w:body></w:document>`

    const rels = [
        '<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>',
        '<Relationship Id="rIdNumbering" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>',
        '<Relationship Id="rIdSettings" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>',
        ...(opts.pageNumbers ? ['<Relationship Id="rIdFooter" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>'] : []),
        ...w.rels.map(r => `<Relationship Id="${r.id}" Type="${r.type}" Target="${xmlEscape(r.target)}"${r.external ? ' TargetMode="External"' : ''}/>`),
    ]

    const zip = new Zip()
    zip.file('[Content_Types].xml', `${XML_HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Default Extension="gif" ContentType="image/gif"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>${opts.pageNumbers ? '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>' : ''}<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`)
    zip.file('_rels/.rels', `${XML_HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`)
    const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z')
    zip.file('docProps/core.xml', `${XML_HEAD}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xmlEscape(opts.title)}</dc:title><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`)
    zip.file('docProps/app.xml', `${XML_HEAD}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>ChatBinder</Application></Properties>`)
    zip.file('word/document.xml', documentXml)
    zip.file('word/styles.xml', stylesXml(FONTS[opts.font], halfPoints, xmlEscape(opts.lang)))
    zip.file('word/numbering.xml', numberingXml(w.nums))
    zip.file('word/settings.xml', `${XML_HEAD}<w:settings ${NS}><w:defaultTabStop w:val="720"/><w:characterSpacingControl w:val="doNotCompress"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`)
    if (opts.pageNumbers) {
        zip.file('word/footer1.xml', `${XML_HEAD}<w:ftr ${NS}><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:fldSimple w:instr=" PAGE "><w:r><w:rPr><w:color w:val="6B6B6B"/><w:sz w:val="18"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple></w:p></w:ftr>`)
    }
    zip.file('word/_rels/document.xml.rels', `${XML_HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`)
    for (const img of w.images) zip.file(`word/media/${img.file}`, img.data)

    return zip.generateAsync({ type, mimeType: DOCX_MIME, compression: 'DEFLATE' })
}

/** Margins of the PDF settings, in millimetres. */
export const MARGIN_MM = { none: 6, narrow: 10, normal: 18, wide: 25 } as const
