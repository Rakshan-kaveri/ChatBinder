/**
 * Works out the file name for one code block from an AI reply: the language
 * from the block's label (or an unambiguous hint in the code), a file name
 * the reply gives for the block, and Java's rule that the file is named after
 * the public top-level type.
 *
 * Pure functions, no DOM. Shared by the code-download buttons on every site.
 */

export interface LanguageInfo {
    /** Canonical id, e.g. `cpp` */
    id: string
    /** Extension without the dot; empty for names like `Dockerfile` */
    ext: string
    /** Name for a block that has no name of its own */
    defaultName: string
}

const L = (id: string, ext: string, defaultName: string): LanguageInfo => ({ id, ext, defaultName })

const LANGUAGES: Record<string, LanguageInfo> = {
    c: L('c', 'c', 'main.c'),
    h: L('h', 'h', 'header.h'),
    cpp: L('cpp', 'cpp', 'main.cpp'),
    hpp: L('hpp', 'hpp', 'header.hpp'),
    java: L('java', 'java', 'Main.java'),
    javascript: L('javascript', 'js', 'script.js'),
    mjs: L('mjs', 'mjs', 'script.mjs'),
    cjs: L('cjs', 'cjs', 'script.cjs'),
    jsx: L('jsx', 'jsx', 'App.jsx'),
    typescript: L('typescript', 'ts', 'script.ts'),
    tsx: L('tsx', 'tsx', 'App.tsx'),
    python: L('python', 'py', 'script.py'),
    html: L('html', 'html', 'index.html'),
    css: L('css', 'css', 'styles.css'),
    scss: L('scss', 'scss', 'styles.scss'),
    less: L('less', 'less', 'styles.less'),
    json: L('json', 'json', 'data.json'),
    sql: L('sql', 'sql', 'query.sql'),
    shell: L('shell', 'sh', 'script.sh'),
    zsh: L('zsh', 'zsh', 'script.zsh'),
    powershell: L('powershell', 'ps1', 'script.ps1'),
    batch: L('batch', 'bat', 'script.bat'),
    go: L('go', 'go', 'main.go'),
    rust: L('rust', 'rs', 'main.rs'),
    kotlin: L('kotlin', 'kt', 'Main.kt'),
    swift: L('swift', 'swift', 'main.swift'),
    php: L('php', 'php', 'index.php'),
    ruby: L('ruby', 'rb', 'script.rb'),
    csharp: L('csharp', 'cs', 'Program.cs'),
    scala: L('scala', 'scala', 'Main.scala'),
    dart: L('dart', 'dart', 'main.dart'),
    lua: L('lua', 'lua', 'script.lua'),
    perl: L('perl', 'pl', 'script.pl'),
    r: L('r', 'R', 'script.R'),
    yaml: L('yaml', 'yaml', 'config.yaml'),
    toml: L('toml', 'toml', 'config.toml'),
    ini: L('ini', 'ini', 'config.ini'),
    xml: L('xml', 'xml', 'data.xml'),
    markdown: L('markdown', 'md', 'notes.md'),
    dockerfile: L('dockerfile', '', 'Dockerfile'),
    makefile: L('makefile', '', 'Makefile'),
    text: L('text', 'txt', 'snippet.txt'),
}

/** Labels as the chat sites write them, mapped to a language id. */
const ALIASES: Record<string, string> = {
    'c': 'c',
    'h': 'h',
    'cpp': 'cpp',
    'c++': 'cpp',
    'cc': 'cpp',
    'cxx': 'cpp',
    'hpp': 'hpp',
    'java': 'java',
    'js': 'javascript',
    'javascript': 'javascript',
    'node': 'javascript',
    'nodejs': 'javascript',
    'mjs': 'mjs',
    'cjs': 'cjs',
    'jsx': 'jsx',
    'ts': 'typescript',
    'typescript': 'typescript',
    'tsx': 'tsx',
    'py': 'python',
    'py3': 'python',
    'python': 'python',
    'python3': 'python',
    'html': 'html',
    'htm': 'html',
    'xhtml': 'html',
    'css': 'css',
    'scss': 'scss',
    'sass': 'scss',
    'less': 'less',
    'json': 'json',
    'jsonc': 'json',
    'sql': 'sql',
    'mysql': 'sql',
    'postgresql': 'sql',
    'postgres': 'sql',
    'psql': 'sql',
    'pgsql': 'sql',
    'plsql': 'sql',
    'sqlite': 'sql',
    'tsql': 'sql',
    'sh': 'shell',
    'bash': 'shell',
    'shell': 'shell',
    'shellscript': 'shell',
    'ksh': 'shell',
    'zsh': 'zsh',
    'powershell': 'powershell',
    'pwsh': 'powershell',
    'ps1': 'powershell',
    'bat': 'batch',
    'batch': 'batch',
    'cmd': 'batch',
    'go': 'go',
    'golang': 'go',
    'rs': 'rust',
    'rust': 'rust',
    'kt': 'kotlin',
    'kotlin': 'kotlin',
    'swift': 'swift',
    'php': 'php',
    'rb': 'ruby',
    'ruby': 'ruby',
    'cs': 'csharp',
    'c#': 'csharp',
    'csharp': 'csharp',
    'scala': 'scala',
    'dart': 'dart',
    'lua': 'lua',
    'pl': 'perl',
    'perl': 'perl',
    'r': 'r',
    'yaml': 'yaml',
    'yml': 'yaml',
    'toml': 'toml',
    'ini': 'ini',
    'xml': 'xml',
    'md': 'markdown',
    'markdown': 'markdown',
    'dockerfile': 'dockerfile',
    'docker': 'dockerfile',
    'makefile': 'makefile',
    'make': 'makefile',
    'text': 'text',
    'txt': 'text',
    'plaintext': 'text',
    'plain': 'text',
}

/** Extension (lower case) → language id, for names like `server.js`. */
const BY_EXT: Record<string, string> = {}
for (const info of Object.values(LANGUAGES)) {
    if (info.ext && !BY_EXT[info.ext.toLowerCase()]) BY_EXT[info.ext.toLowerCase()] = info.id
}
Object.assign(BY_EXT, { cc: 'cpp', cxx: 'cpp', hh: 'hpp', htm: 'html', yml: 'yaml', bash: 'shell', pyw: 'python', jsonc: 'json', cmd: 'batch' })

/** Languages whose files can stand in for each other (a `.h` hint on a C block). */
const COMPATIBLE: Record<string, string[]> = {
    c: ['c', 'h'],
    h: ['c', 'h', 'cpp', 'hpp'],
    cpp: ['cpp', 'hpp', 'h'],
    hpp: ['cpp', 'hpp', 'h'],
    javascript: ['javascript', 'mjs', 'cjs', 'jsx'],
    mjs: ['javascript', 'mjs'],
    cjs: ['javascript', 'cjs'],
    jsx: ['jsx', 'javascript'],
    typescript: ['typescript', 'tsx'],
    tsx: ['tsx', 'typescript'],
    shell: ['shell', 'zsh'],
    zsh: ['zsh', 'shell'],
    css: ['css', 'scss', 'less'],
}

export function getLanguage(id: string): LanguageInfo | null {
    return LANGUAGES[id] ?? null
}

/**
 * Language id for a label such as `js`, `Python`, `c++` or `language-ts`.
 * Returns null for labels that are not a language we know.
 */
export function languageFromLabel(label: string | null | undefined): string | null {
    if (!label) return null
    let key = label.trim().toLowerCase()
    key = key.replace(/^language-/, '').replace(/^lang-/, '')
    // "python copy code" style leftovers: keep the first word
    key = key.split(/\s+/)[0] ?? ''
    if (!key) return null
    return ALIASES[key] ?? null
}

const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i
const EXTENSIONLESS = new Set(['Dockerfile', 'Makefile', 'makefile', 'GNUmakefile', 'Containerfile'])

/**
 * A safe file name from a name a reply gives a block (`server.js`,
 * `src/app/main.py`, "**`index.html`**"). Returns null when the text is not
 * plainly a file name.
 */
export function cleanFileName(raw: string | null | undefined): string | null {
    if (!raw) return null
    let s = raw.trim()
    if (s.length > 160 || s.includes('\n')) return null
    s = s.replace(/^(?:file\s*name|file|path)\s*[:\uFF1A]\s*/i, '')
    s = s.replace(/[:\uFF1A]\s*$/, '')
    s = s.replace(/^[*_`"'“”‘’([]+|[*_`"'“”‘’)\]]+$/g, '').trim()
    s = s.replace(/[:\uFF1A]\s*$/, '')
    // Keep only the last part of a path
    s = s.split(/[\\/]/).pop() ?? ''
    if (!s || s.length > 100) return null
    if (EXTENSIONLESS.has(s)) return s
    if (!/^[A-Za-z0-9_][\w.+-]*\.[A-Za-z0-9]{1,10}$/.test(s)) return null
    if (RESERVED.test(s)) return null
    return s
}

function extOf(name: string): string {
    const m = /\.([^.]+)$/.exec(name)
    return m ? m[1].toLowerCase() : ''
}

/** Language id implied by a file name, if any. */
export function languageFromFileName(name: string): string | null {
    if (/^(dockerfile|containerfile)$/i.test(name)) return 'dockerfile'
    if (/^(gnu)?makefile$/i.test(name)) return 'makefile'
    return BY_EXT[extOf(name)] ?? null
}

/** Removes comments, strings and char literals so a scan sees only code. */
function stripJavaNoise(code: string): string {
    return code
        .replace(/"""[\s\S]*?"""/g, '""')
        .replace(/\/\*[\s\S]*?\*\//g, ' ')
        .replace(/\/\/[^\n]*/g, '')
        .replace(/"(?:\\.|[^"\\\n])*"/g, '""')
        .replace(/'(?:\\.|[^'\\\n])*'/g, '\'\'')
}

interface JavaType { name: string, isPublic: boolean, depth: number }

function javaTypes(code: string): JavaType[] {
    const clean = stripJavaNoise(code)
    const types: JavaType[] = []
    const re = /\b((?:(?:public|protected|private|abstract|final|static|sealed|non-sealed|strictfp)\s+)*)(class|interface|enum|record|@interface)\s+([A-Za-z_$][\w$]*)/g
    let depth = 0
    let last = 0
    for (let m = re.exec(clean); m; m = re.exec(clean)) {
        for (let i = last; i < m.index; i++) {
            if (clean[i] === '{') depth++
            else if (clean[i] === '}') depth = Math.max(0, depth - 1)
        }
        last = m.index
        // `x.class` and `Foo.class` are not declarations
        if (clean[m.index - 1] === '.') continue
        types.push({ name: m[3], isPublic: /\bpublic\b/.test(m[1]), depth })
    }
    return types
}

/**
 * The name a Java file must have: the public top-level type. Without one,
 * the top-level type that holds `main`, else the first top-level type.
 */
export function javaFileBase(code: string): string | null {
    const top = javaTypes(code).filter(t => t.depth === 0)
    const pub = top.find(t => t.isPublic)
    if (pub) return pub.name
    if (top.length === 1) return top[0].name
    if (top.length > 1 && /\bstatic\s+void\s+main\s*\(/.test(code)) {
        // The type whose body holds main: the last top-level type declared before it
        const clean = stripJavaNoise(code)
        const at = clean.search(/\bstatic\s+void\s+main\s*\(/)
        const re = /\b(class|interface|enum|record)\s+([A-Za-z_$][\w$]*)/g
        let owner: string | null = null
        for (let m = re.exec(clean); m && m.index < at; m = re.exec(clean)) {
            if (top.some(t => t.name === m![2])) owner = m[2]
        }
        if (owner) return owner
    }
    return top[0]?.name ?? null
}

/**
 * Language for a block without a label, only when the code leaves no doubt.
 * Returns null otherwise (the block downloads as .txt).
 */
export function detectLanguage(code: string): string | null {
    const text = code.replace(/^\uFEFF/, '')
    const trimmed = text.trim()
    if (!trimmed) return null
    const first = trimmed.split('\n', 1)[0]
    const shebang = /^#!\s*(\S+)(?:\s+(?:-\S+\s+)*(\S+))?/.exec(first)
    if (shebang) {
        const base = (path: string | undefined) => (path ?? '').split('/').pop()!.toLowerCase()
        let prog = base(shebang[1])
        if (prog === 'env') prog = base(shebang[2])
        if (/^(bash|sh|dash|ksh)$/.test(prog)) return 'shell'
        if (prog === 'zsh') return 'zsh'
        if (/^python\d?$/.test(prog)) return 'python'
        if (/^(node|nodejs)$/.test(prog)) return 'javascript'
        if (prog === 'ruby') return 'ruby'
        if (prog === 'perl') return 'perl'
        if (prog === 'php') return 'php'
    }
    if (/^<!doctype\s+html\b/i.test(trimmed) || /^<html[\s>]/i.test(trimmed)) return 'html'
    if (/^<\?php\b/.test(trimmed)) return 'php'
    if (/\bpublic\s+(?:final\s+)?class\s+[A-Z_$][\w$]*/.test(text) && /\bpublic\s+static\s+void\s+main\s*\(\s*(?:final\s+)?String/.test(text)) return 'java'
    if (/^\s*#include\s*[<"]/m.test(text)) {
        if (/#include\s*<(?:iostream|vector|string|map|unordered_map|set|algorithm|memory|fstream|sstream|bits\/stdc\+\+\.h)>|\bstd::|\bcout\s*<<|\busing\s+namespace\b|\btemplate\s*</.test(text)) return 'cpp'
        if (/\bint\s+main\s*\(/.test(text) && !/\bclass\s+\w+\s*[{:]/.test(text)) return 'c'
        return null
    }
    if (/^\s*def\s+\w+\s*\(.*\)\s*(?:->\s*[^:]+)?:\s*$/m.test(text) && /if\s+__name__\s*==\s*["']__main__["']\s*:/.test(text)) return 'python'
    if (/^package\s+main\s*$/m.test(text) && /\bfunc\s+main\s*\(\s*\)/.test(text)) return 'go'
    if (/^fn\s+main\s*\(\s*\)/m.test(text) && /\blet\s+(?:mut\s+)?\w+/.test(text)) return 'rust'
    if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
        try {
            JSON.parse(trimmed)
            return 'json'
        }
        catch { /* not JSON */ }
    }
    return null
}

/** File name a block names in its first line: `// server.js`, `# file: app.py`. */
export function fileNameFromFirstLine(code: string): string | null {
    const first = code.replace(/^\uFEFF/, '').split('\n', 1)[0].trim()
    const m = /^(?:\/\/|#(?!!)|--|;|\/\*+|<!--)\s*(?:file(?:\s*name)?\s*[:\uFF1A]\s*)?([\w./\\-]+)\s*(?:\*\/|-->)?$/i.exec(first)
    if (!m) return null
    const name = cleanFileName(m[1])
    if (!name) return null
    // A bare word like "# Install" is not a file name
    return name.includes('.') || EXTENSIONLESS.has(name) ? name : null
}

export interface CodeBlockInput {
    /** The exact code text */
    code: string
    /** Language label the site shows (`js`, `python`, `c++`, `server.js`) */
    label?: string | null
    /** Text the reply puts right before the block, if it may name the file */
    nearbyName?: string | null
}

export interface CodeFile {
    name: string
    /** Extension without dot, empty for extensionless names */
    ext: string
    language: string
    /** Text for the button: "Download .py" */
    buttonLabel: string
}

function compatible(lang: string, other: string | null): boolean {
    if (!other) return false
    if (lang === other) return true
    return (COMPATIBLE[lang] ?? []).includes(other)
}

/** Picks the file for one block, before names are made unique within a reply. */
export function describeCodeBlock(block: CodeBlockInput): CodeFile {
    const code = block.code
    const labelName = cleanFileName(block.label)
    let lang = languageFromLabel(block.label)

    const hints = [labelName, cleanFileName(block.nearbyName), fileNameFromFirstLine(code)].filter((x): x is string => !!x)
    let hint: string | null = null
    for (const h of hints) {
        const hl = languageFromFileName(h)
        if (lang ? compatible(lang, hl) : !!hl) {
            hint = h
            break
        }
    }
    if (!lang && hint) lang = languageFromFileName(hint)
    if (!lang) lang = detectLanguage(code)
    if (!lang) lang = 'text'

    const info = LANGUAGES[lang] ?? LANGUAGES.text
    let name: string
    if (lang === 'java') {
        const base = javaFileBase(code)
        name = base ? `${base}.java` : (hint ?? info.defaultName)
    }
    else {
        name = hint ?? info.defaultName
    }
    const ext = extOf(name)
    return {
        name,
        ext,
        language: lang,
        buttonLabel: ext ? `Download .${ext}` : `Download ${name}`,
    }
}

/**
 * Files for every block of one reply, in order. Blocks that would get the
 * same name get `-2`, `-3`… unless their code is identical.
 */
export function describeReplyBlocks(blocks: CodeBlockInput[]): CodeFile[] {
    const used = new Map<string, string>() // lower-case name -> code
    return blocks.map((block) => {
        const file = describeCodeBlock(block)
        let name = file.name
        const seen = used.get(name.toLowerCase())
        if (seen != null && seen !== block.code) {
            const dot = name.lastIndexOf('.')
            const stem = dot > 0 ? name.slice(0, dot) : name
            const ext = dot > 0 ? name.slice(dot) : ''
            for (let n = 2; ; n++) {
                const next = `${stem}-${n}${ext}`
                const other = used.get(next.toLowerCase())
                if (other == null || other === block.code) {
                    name = next
                    break
                }
            }
        }
        used.set(name.toLowerCase(), block.code)
        return { ...file, name }
    })
}

/**
 * The bytes to write: the code exactly as shown, plus a final newline when
 * the block has none (compilers and editors expect one).
 */
export function fileContent(code: string): string {
    return code.endsWith('\n') ? code : `${code}\n`
}
