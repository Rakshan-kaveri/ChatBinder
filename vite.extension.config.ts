import { fileURLToPath } from 'node:url'
import preact from '@preact/preset-vite'
import { defineConfig } from 'vite'

/**
 * Chrome extension build: bundles the exporter as one IIFE content script
 * (MAIN world) plus the print page script, the Word export used by the
 * Gemini/Claude/DeepSeek scripts and the code-block download buttons. Run with `pnpm build:extension`.
 * Output goes to `extension/dist`, which `extension/manifest.json` loads.
 */
const target = process.env.CE_TARGET ?? 'content'

const entries = {
    content: { entry: 'src/main.tsx', name: 'content' },
    print: { entry: 'src/extension/print.ts', name: 'print' },
    // Word export for the Gemini, Claude and DeepSeek scripts (globalThis.CBDocx)
    docx: { entry: 'src/extension/docx-global.ts', name: 'docx' },
    // Per-code-block download buttons on every supported site
    codebuttons: { entry: 'src/extension/code-buttons.ts', name: 'code-buttons' },
} as const

const { entry, name } = entries[target as keyof typeof entries]

export default defineConfig({
    plugins: [preact({ devToolsEnabled: false, devtoolsInProd: false })],
    resolve: {
        alias: {
            'vite-plugin-monkey/dist/client': fileURLToPath(new URL('./src/extension/gm-shim.ts', import.meta.url)),
        },
    },
    define: {
        'process.env.NODE_ENV': '"production"',
    },
    build: {
        outDir: 'extension/dist',
        emptyOutDir: target === 'content',
        cssMinify: true,
        minify: true,
        lib: {
            entry,
            name: `ce_${name.replace(/\W/g, '_')}`,
            formats: ['iife'],
            fileName: () => `${name}.js`,
            cssFileName: name,
        },
    },
})
