// Copies KaTeX's stylesheet and fonts next to the print page, so math renders
// in PDFs without loading anything from a CDN.
import { cpSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const katexDist = join(root, 'node_modules', 'katex', 'dist')
const out = join(root, 'extension', 'dist', 'katex')

mkdirSync(out, { recursive: true })
cpSync(join(katexDist, 'katex.min.css'), join(out, 'katex.min.css'))
cpSync(join(katexDist, 'fonts'), join(out, 'fonts'), { recursive: true })
console.log('Copied KaTeX assets to extension/dist/katex')
