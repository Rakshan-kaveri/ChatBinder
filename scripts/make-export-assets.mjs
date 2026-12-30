// Builds the styles that exported HTML files carry inside them, so those files
// need no scripts or stylesheets from the internet (Manifest V3 forbids remote code).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

function katexCss(dir) {
    return readFileSync(`${dir}/katex.min.css`, 'utf8')
        .replace(/src:url\(fonts\/([\w-]+\.woff2)\) format\("woff2"\)[^;}]*/g, (_, file) =>
            `src:url(data:font/woff2;base64,${readFileSync(`${dir}/fonts/${file}`).toString('base64')}) format("woff2")`)
}
const read = p => readFileSync(p, 'utf8')

mkdirSync('src/generated', { recursive: true })
writeFileSync('src/generated/exportCss.ts', `/* eslint-disable */
export const KATEX_CSS = ${JSON.stringify(katexCss('node_modules/katex/dist'))}
export const HLJS_CSS = ${JSON.stringify(read('node_modules/highlight.js/styles/github-dark.min.css'))}
`)

const vendor = 'extension/gemini/vendor'
writeFileSync(`${vendor}/export-css.js`, `globalThis.CB_EXPORT_CSS = ${JSON.stringify({
    katex: katexCss(`${vendor}/katex`),
    light: read(`${vendor}/hljs-light.css`),
    dark: read(`${vendor}/hljs-dark.css`),
})}
`)
