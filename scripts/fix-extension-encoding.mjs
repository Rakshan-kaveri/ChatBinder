// Chrome refuses a content script that contains Unicode noncharacters
// (U+FDD0–U+FDEF, U+FFFE, U+FFFF and their astral twins) or lone surrogates:
// "Could not load file … It isn't UTF-8 encoded." The minifier writes such
// characters raw even when the source escapes them, so this rewrites them as
// \u escapes, which mean the same in strings, templates and regexes.
// It then checks every extension script and fails the build if one is left.
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const ext = join(root, 'extension')
// eslint-disable-next-line no-control-regex
const BAD = /[﷐-﷯￾￿]|[\uD83F\uD87F\uD8BF\uD8FF\uD93F\uD97F\uD9BF\uD9FF\uDA3F\uDA7F\uDABF\uDAFF\uDB3F\uDB7F\uDBBF\uDBFF][\uDFFE\uDFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g
const escape = s => Array.from(s, c => `\\u${c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}`).join('')

function scripts(dir) {
    return readdirSync(dir).flatMap((name) => {
        const p = join(dir, name)
        if (name === 'node_modules' || name.startsWith('.')) return []
        return statSync(p).isDirectory() ? scripts(p) : p.endsWith('.js') ? [p] : []
    })
}

let failed = false
for (const file of scripts(ext)) {
    const bytes = readFileSync(file)
    const text = bytes.toString('utf8')
    if (!Buffer.from(text, 'utf8').equals(bytes)) {
        console.error(`Not valid UTF-8: ${relative(root, file)}`)
        failed = true
        continue
    }
    if (!BAD.test(text)) continue
    BAD.lastIndex = 0
    const inDist = relative(join(ext, 'dist'), file)
    if (inDist.startsWith('..')) {
        console.error(`Unicode noncharacter in hand-written script: ${relative(root, file)}`)
        failed = true
        continue
    }
    writeFileSync(file, text.replace(BAD, escape))
    console.log(`Escaped noncharacters in ${relative(root, file)}`)
}
if (failed) process.exit(1)
console.log('Extension scripts are clean UTF-8')
