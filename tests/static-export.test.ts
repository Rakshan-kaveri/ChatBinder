import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { highlightCodeBlocks, renderFormula } from '../src/utils/staticRender'

describe('static HTML export', () => {
    it('loads nothing from the internet', () => {
        const template = readFileSync(new URL('../src/template.html', import.meta.url), 'utf8')
        expect(template).not.toMatch(/<script[^>]+src=|<link[^>]+stylesheet/)
    })

    it('renders math and code while exporting', () => {
        expect(renderFormula('$a^2$')).toContain('class="katex"')
        expect(renderFormula('$$a^2$$')).toContain('katex-display')
        const code = highlightCodeBlocks('<pre><code class="language-c">int a = 1 &lt; 2;</code></pre>')
        expect(code).toContain('hljs-')
        expect(code).toContain('&lt;')
    })
})
