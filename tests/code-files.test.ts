import { describe, expect, it } from 'vitest'
import { cleanFileName, describeCodeBlock, describeReplyBlocks, detectLanguage, fileContent, javaFileBase, languageFromLabel } from '../src/codefiles/codeFiles'

describe('languageFromLabel', () => {
    it.each([
        ['js', 'javascript'],
        ['JavaScript', 'javascript'],
        ['py', 'python'],
        ['Python3', 'python'],
        ['c++', 'cpp'],
        ['C++', 'cpp'],
        ['cpp', 'cpp'],
        ['c', 'c'],
        ['java', 'java'],
        ['ts', 'typescript'],
        ['html', 'html'],
        ['css', 'css'],
        ['json', 'json'],
        ['sql', 'sql'],
        ['bash', 'shell'],
        ['sh', 'shell'],
        ['shell', 'shell'],
        ['language-ts', 'typescript'],
        ['c#', 'csharp'],
    ])('%s → %s', (label, lang) => {
        expect(languageFromLabel(label)).toBe(lang)
    })

    it('returns null for unknown labels', () => {
        expect(languageFromLabel('')).toBeNull()
        expect(languageFromLabel('foobar')).toBeNull()
    })
})

describe('required extensions and defaults', () => {
    it.each([
        ['c', 'main.c'],
        ['cpp', 'main.cpp'],
        ['c++', 'main.cpp'],
        ['js', 'script.js'],
        ['ts', 'script.ts'],
        ['python', 'script.py'],
        ['html', 'index.html'],
        ['css', 'styles.css'],
        ['json', 'data.json'],
        ['sql', 'query.sql'],
        ['bash', 'script.sh'],
    ])('%s block downloads as %s', (label, name) => {
        expect(describeCodeBlock({ code: 'x', label }).name).toBe(name)
    })

    it('labels the button with the extension', () => {
        expect(describeCodeBlock({ code: 'print(1)', label: 'py' }).buttonLabel).toBe('Download .py')
        expect(describeCodeBlock({ code: 'int main(){}', label: 'c' }).buttonLabel).toBe('Download .c')
    })
})

describe('java file names', () => {
    it('uses the public top-level class', () => {
        const code = 'public class HelloWorld {\n    public static void main(String[] args) {\n        System.out.println("Hello, World!");\n    }\n}\n'
        expect(describeCodeBlock({ code, label: 'java' }).name).toBe('HelloWorld.java')
    })

    it('ignores nested public classes, comments and strings', () => {
        const code = [
            '// public class Wrong {}',
            '/* public class AlsoWrong */',
            'import java.util.*;',
            '',
            'public final class Outer {',
            '    public static class Inner {}',
            '    String s = "public class InString {";',
            '}',
        ].join('\n')
        expect(javaFileBase(code)).toBe('Outer')
    })

    it('handles records, interfaces and enums', () => {
        expect(javaFileBase('public record Point(int x, int y) {}')).toBe('Point')
        expect(javaFileBase('public interface Shape { double area(); }')).toBe('Shape')
        expect(javaFileBase('public enum Color { RED, GREEN }')).toBe('Color')
    })

    it('without a public type, picks the class with main', () => {
        const code = 'class Helper {}\n\nclass App {\n    public static void main(String[] a) {}\n}\n'
        expect(javaFileBase(code)).toBe('App')
    })

    it('falls back to Main.java for snippets', () => {
        expect(describeCodeBlock({ code: 'System.out.println(42);', label: 'java' }).name).toBe('Main.java')
    })

    it('does not take Foo.class for a declaration', () => {
        expect(javaFileBase('public class Real { Class<?> c = String.class; }')).toBe('Real')
    })
})

describe('file names a reply gives', () => {
    it('uses a nearby name that matches the language', () => {
        expect(describeCodeBlock({ code: 'const x = 1', label: 'js', nearbyName: '`server.js`' }).name).toBe('server.js')
        expect(describeCodeBlock({ code: 'x', label: 'python', nearbyName: '**File:** app/main.py' }).name).toBe('main.py')
    })

    it('ignores a nearby name of another language', () => {
        expect(describeCodeBlock({ code: 'print(1)', label: 'python', nearbyName: 'server.js' }).name).toBe('script.py')
    })

    it('accepts a label that is a file name', () => {
        const f = describeCodeBlock({ code: 'body {}', label: 'styles/site.css' })
        expect(f.name).toBe('site.css')
        expect(f.language).toBe('css')
    })

    it('reads a file name from the first line comment', () => {
        expect(describeCodeBlock({ code: '// utils.ts\nexport const a = 1', label: 'ts' }).name).toBe('utils.ts')
        expect(describeCodeBlock({ code: '# file: tools.py\nprint(1)', label: 'py' }).name).toBe('tools.py')
    })

    it('does not take a comment word for a file name', () => {
        expect(describeCodeBlock({ code: '# Install\npip install x', label: 'bash' }).name).toBe('script.sh')
    })

    it('rejects unsafe or odd names', () => {
        expect(cleanFileName('../../etc/passwd')).toBeNull()
        expect(cleanFileName('con.txt')).toBeNull()
        expect(cleanFileName('Here is the code:')).toBeNull()
        expect(cleanFileName('.bashrc')).toBeNull()
        expect(cleanFileName('C:\\temp\\run.bat')).toBe('run.bat')
        expect(cleanFileName('Dockerfile')).toBe('Dockerfile')
    })
})

describe('unlabeled blocks', () => {
    it('recognises unambiguous code', () => {
        expect(detectLanguage('#!/bin/bash\necho hi')).toBe('shell')
        expect(detectLanguage('#!/usr/bin/env python3\nprint(1)')).toBe('python')
        expect(detectLanguage('#include <stdio.h>\nint main(void) { return 0; }')).toBe('c')
        expect(detectLanguage('#include <iostream>\nint main() { std::cout << 1; }')).toBe('cpp')
        expect(detectLanguage('<!DOCTYPE html>\n<html></html>')).toBe('html')
        expect(detectLanguage('{"a": [1, 2]}')).toBe('json')
        expect(detectLanguage('public class A {\n public static void main(String[] args) {}\n}')).toBe('java')
    })

    it('downloads unclear code as .txt', () => {
        const f = describeCodeBlock({ code: 'x = 1\ny = 2' })
        expect(f.name).toBe('snippet.txt')
        expect(f.buttonLabel).toBe('Download .txt')
        expect(describeCodeBlock({ code: '#include "a.h"' }).name).toBe('snippet.txt')
    })

    it('uses the class name for unlabeled Java programs', () => {
        expect(describeCodeBlock({ code: 'public class Greeter {\n  public static void main(String[] args) {}\n}' }).name).toBe('Greeter.java')
    })
})

describe('describeReplyBlocks', () => {
    it('gives three blocks of one reply their own names', () => {
        const files = describeReplyBlocks([
            { code: 'public class HelloWorld { public static void main(String[] a) {} }', label: 'java' },
            { code: 'for i in range(1, 4):\n    print(i)', label: 'python' },
            { code: '#include <stdio.h>\nint main(void) { return 0; }', label: 'c' },
        ])
        expect(files.map(f => f.name)).toEqual(['HelloWorld.java', 'script.py', 'main.c'])
    })

    it('numbers different blocks that would share a name', () => {
        const files = describeReplyBlocks([
            { code: 'print(1)', label: 'py' },
            { code: 'print(2)', label: 'py' },
            { code: 'print(3)', label: 'py' },
        ])
        expect(files.map(f => f.name)).toEqual(['script.py', 'script-2.py', 'script-3.py'])
    })

    it('keeps the name for identical blocks', () => {
        const files = describeReplyBlocks([{ code: 'a', label: 'js' }, { code: 'a', label: 'js' }])
        expect(files.map(f => f.name)).toEqual(['script.js', 'script.js'])
    })
})

describe('fileContent', () => {
    it('keeps the code exactly and ends with one newline', () => {
        const code = 'if (a < b && c > d) {\n\tprint("\\n \'q\'");\n\n    x = `y`\n}'
        expect(fileContent(code)).toBe(`${code}\n`)
        expect(fileContent('done\n')).toBe('done\n')
    })
})
