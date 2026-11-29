/**
 * Print page script. Receives the PDF-ready HTML from the background worker,
 * renders math and code highlighting, then opens Chrome's print dialog so the
 * user can "Save as PDF". Runs on an extension page, so no remote code loads.
 */
import hljs from 'highlight.js/lib/common'
import renderMathInElement from 'katex/contrib/auto-render'

declare const chrome: any

interface PrintJob {
    html: string
    title: string
    autoClose: boolean
}

const status = document.getElementById('status')!
const toolbar = document.getElementById('toolbar')!
const printBtn = document.getElementById('print-btn')!
const content = document.getElementById('content')!

function setStatus(text: string) {
    status.textContent = text
}

async function getJob(): Promise<PrintJob | null> {
    const id = new URLSearchParams(location.search).get('id')
    if (!id) return null
    return chrome.runtime.sendMessage({ type: 'ce-get-print', id })
}

function mount(job: PrintJob) {
    const doc = new DOMParser().parseFromString(job.html, 'text/html')
    // Belt and braces: the extension CSP already blocks inline scripts.
    doc.querySelectorAll('script, iframe, object, embed').forEach(el => el.remove())
    doc.querySelectorAll('*').forEach((el) => {
        for (const attr of Array.from(el.attributes)) {
            if (attr.name.startsWith('on')) el.removeAttribute(attr.name)
        }
    })

    doc.head.querySelectorAll('style').forEach(style => document.head.append(style))
    document.documentElement.setAttribute('data-theme', doc.documentElement.getAttribute('data-theme') ?? 'light')
    document.documentElement.lang = doc.documentElement.lang || 'en'
    content.replaceChildren(...Array.from(doc.body.childNodes))
    // Chrome uses the page title as the default PDF file name.
    document.title = job.title
}

async function waitForAssets() {
    const images = Array.from(document.images)
    await Promise.all(images.map(img => img.complete ? null : img.decode().catch(() => null)))
    await document.fonts.ready
}

async function main() {
    const job = await getJob()
    if (!job) {
        setStatus('This export has expired. Go back to ChatGPT and export again.')
        return
    }

    mount(job)

    renderMathInElement(content, {
        delimiters: [
            { left: '\\[', right: '\\]', display: true },
            { left: '\\(', right: '\\)', display: false },
        ],
        throwOnError: false,
        ignoredClasses: ['no-katex'],
    })
    content.querySelectorAll<HTMLElement>('pre code').forEach((el) => {
        try {
            hljs.highlightElement(el)
        }
        catch {
            // leave unhighlighted
        }
    })

    await waitForAssets()
    setStatus('Ready. In the print dialog, set Destination to “Save as PDF”.')
    toolbar.hidden = false

    const print = () => window.print()
    printBtn.addEventListener('click', print)

    if (job.autoClose) {
        window.addEventListener('afterprint', () => setTimeout(() => window.close(), 300))
    }
    // Let layout settle before opening the dialog.
    setTimeout(print, 250)
}

main().catch((e) => {
    console.error(e)
    setStatus(`Something went wrong: ${e?.message ?? e}`)
})
