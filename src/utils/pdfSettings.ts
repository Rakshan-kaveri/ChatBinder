import { ScriptStorage } from './storage'

export const KEY_PDF_SETTINGS = 'exporter:pdf_settings'

export type PageFormat = 'A4' | 'Letter' | 'Legal' | 'A3' | 'A5'
export type PageMargin = 'none' | 'narrow' | 'normal' | 'wide'
export type FontFamily = 'system' | 'sans' | 'serif' | 'mono'

export interface PdfSettings {
    pageFormat: PageFormat
    pageMargin: PageMargin
    fontFamily: FontFamily
    fontSize: number
    darkMode: boolean
    includeImages: boolean
    pageBreakPerPrompt: boolean
    tableOfContents: boolean
    showTitle: boolean
    showDate: boolean
    showLink: boolean
    showModel: boolean
    showMessageTime: boolean
    showRoleLabels: boolean
    userLabel: string
    assistantLabel: string
    removeIcons: boolean
    removePageNumber: boolean
    showFloatingButton: boolean
    autoClosePrintTab: boolean
}

export const defaultPdfSettings: PdfSettings = {
    pageFormat: 'A4',
    pageMargin: 'normal',
    fontFamily: 'system',
    fontSize: 13,
    darkMode: false,
    includeImages: true,
    pageBreakPerPrompt: false,
    tableOfContents: false,
    showTitle: true,
    showDate: true,
    showLink: true,
    showModel: true,
    showMessageTime: false,
    showRoleLabels: true,
    userLabel: 'You',
    assistantLabel: 'ChatGPT',
    removeIcons: false,
    removePageNumber: false,
    showFloatingButton: true,
    autoClosePrintTab: true,
}

export function getPdfSettings(): PdfSettings {
    return { ...defaultPdfSettings, ...(ScriptStorage.get<Partial<PdfSettings>>(KEY_PDF_SETTINGS) ?? {}) }
}

export function setPdfSettings(value: PdfSettings) {
    ScriptStorage.set(KEY_PDF_SETTINGS, value)
    window.dispatchEvent(new CustomEvent('ce-pdf-settings', { detail: value }))
}
