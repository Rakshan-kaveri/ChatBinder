import hljs from 'highlight.js/lib/common'
import katex from 'katex'

const unescapeHtml = (s: string) => s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&#x27;/g, "'")
    .replace(/&amp;/g, '&')

/** `formula` is `$...$` or `$$...$$`, as returned by `protectMath`. */
export function renderFormula(formula: string): string {
    const display = /^\$\$([\s\S]*)\$\$$/.exec(formula)
    return katex.renderToString(display ? display[1] : formula.slice(1, -1), {
        displayMode: !!display,
        throwOnError: false,
    })
}

/** Colour the code blocks now, so the saved file needs no script. */
export function highlightCodeBlocks(html: string): string {
    return html.replace(/<pre><code(?: class="([^"]*)")?>([\s\S]*?)<\/code><\/pre>/g, (match, classes: string | undefined, body: string) => {
        const lang = /language-([\w+#-]+)/.exec(classes ?? '')?.[1]
        if (/<\w/.test(body) || !lang || !hljs.getLanguage(lang)) return match
        const { value } = hljs.highlight(unescapeHtml(body), { language: lang, ignoreIllegals: true })
        return `<pre><code class="hljs language-${lang}">${value}</code></pre>`
    })
}
