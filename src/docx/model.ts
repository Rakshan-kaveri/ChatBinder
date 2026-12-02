/**
 * A small document model that both export paths produce (ChatGPT from
 * Markdown, the other sites from the cleaned page HTML) and the .docx writer
 * consumes.
 */

export interface Run {
    text: string
    bold?: boolean
    italic?: boolean
    underline?: boolean
    strike?: boolean
    code?: boolean
    sup?: boolean
    sub?: boolean
    /** External link target (http, https or mailto) */
    link?: string
}

export type ParaStyle = 'normal' | 'title' | 'quote' | 'meta' | 'role' | 'user' | 'thought' | 'thoughtTitle' | 'toc' | 'sources'

export interface ParagraphBlock {
    type: 'para'
    runs: Run[]
    style?: ParaStyle
    align?: 'left' | 'center' | 'right'
    pageBreakBefore?: boolean
    keepNext?: boolean
}

export interface HeadingBlock {
    type: 'heading'
    level: 1 | 2 | 3 | 4 | 5 | 6
    runs: Run[]
}

export interface ListBlock {
    type: 'list'
    ordered: boolean
    start?: number
    /** Each item is a list of blocks (its paragraphs, nested lists, code …) */
    items: Block[][]
    /** Optional task-list state per item */
    checked?: Array<boolean | null>
}

export interface CodeBlock {
    type: 'code'
    text: string
    lang?: string
}

export interface TableBlock {
    type: 'table'
    rows: Array<{ header: boolean, cells: Block[][] }>
}

export interface ImageBlock {
    type: 'image'
    /** data: URL of a PNG, JPEG or GIF */
    src: string
    alt?: string
}

export interface RuleBlock { type: 'hr' }
export interface PageBreakBlock { type: 'pagebreak' }

export type Block = ParagraphBlock | HeadingBlock | ListBlock | CodeBlock | TableBlock | ImageBlock | RuleBlock | PageBreakBlock

export type PageFormat = 'A4' | 'Letter' | 'Legal' | 'A3' | 'A5'
export type FontChoice = 'system' | 'sans' | 'serif' | 'mono'

export interface DocxOptions {
    title: string
    pageFormat?: PageFormat
    /** Page margin in millimetres */
    marginMm?: number
    font?: FontChoice
    /** Body text size in CSS px, as in the PDF settings */
    fontSizePx?: number
    pageNumbers?: boolean
    /** BCP 47 language tag for the document */
    lang?: string
}

export const run = (text: string, extra: Omit<Run, 'text'> = {}): Run => ({ text, ...extra })
export const para = (runs: Run[] | string, extra: Omit<ParagraphBlock, 'type' | 'runs'> = {}): ParagraphBlock => ({
    type: 'para',
    runs: typeof runs === 'string' ? [run(runs)] : runs,
    ...extra,
})
