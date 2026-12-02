/**
 * Word only takes PNG, JPEG and GIF. Converts other images (WebP, AVIF,
 * SVG…) in the block list to PNG with a canvas. Runs in the page; builds no
 * URLs and fetches nothing, so page CSP and Trusted Types do not get in the way.
 */
import { decodeDataUrl } from './writer'
import type { Block } from './model'

function dataUrlToBlob(src: string): Blob | null {
    const m = /^data:([\w/+.-]+)?(;base64)?,(.*)$/s.exec(src)
    if (!m) return null
    try {
        if (m[2]) {
            const bin = atob(m[3])
            const bytes = new Uint8Array(bin.length)
            for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
            return new Blob([bytes], { type: m[1] || 'application/octet-stream' })
        }
        return new Blob([decodeURIComponent(m[3])], { type: m[1] || 'text/plain' })
    }
    catch {
        return null
    }
}

async function toPng(src: string): Promise<string | null> {
    const blob = dataUrlToBlob(src)
    if (!blob || typeof createImageBitmap !== 'function') return null
    try {
        const bmp = await createImageBitmap(blob)
        const canvas = document.createElement('canvas')
        canvas.width = bmp.width
        canvas.height = bmp.height
        canvas.getContext('2d')!.drawImage(bmp, 0, 0)
        bmp.close?.()
        return canvas.toDataURL('image/png')
    }
    catch {
        return null
    }
}

function each(blocks: Block[], fn: (b: Block) => void) {
    for (const b of blocks) {
        fn(b)
        if (b.type === 'list') b.items.forEach(item => each(item, fn))
        if (b.type === 'table') b.rows.forEach(r => r.cells.forEach(c => each(c, fn)))
    }
}

/** Converts unsupported data-URL images in place. Others are left for the writer to label. */
export async function normalizeImages(blocks: Block[]): Promise<void> {
    const jobs: Array<Promise<void>> = []
    each(blocks, (b) => {
        if (b.type !== 'image' || !b.src.startsWith('data:') || decodeDataUrl(b.src)) return
        jobs.push(toPng(b.src).then((png) => {
            if (png) b.src = png
        }))
    })
    await Promise.all(jobs)
}
