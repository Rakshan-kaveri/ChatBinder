# Microsoft Edge Add-ons: submission text

Copy each field into Partner Center. The name and short description come from `extension/manifest.json` automatically.

## Extension name (from manifest)

ChatBinder - Save AI Chats as PDF, Word & Markdown

## Short description (from manifest)

Save ChatGPT, Claude, Gemini & DeepSeek chats as PDF, Word, Markdown or HTML, and download code blocks as files. Free.

## Category

Productivity

## Description (250–10,000 characters)

```
ChatBinder saves your ChatGPT, Claude, Google Gemini and DeepSeek conversations as clean PDF files and real Word documents, and also as Markdown, HTML, plain text, JSON or PNG. It also turns any code block in an AI reply into a ready-to-run source file with one click. It is free, has no usage limits, and works entirely inside your browser.

NEW IN 2.2
• Claude and DeepSeek support, with the same Export menu and message picker as ChatGPT and Gemini.
• Word export (.docx) on every site: opens in Microsoft Word and LibreOffice, keeps headings, lists, tables, links and monospace code.
• "Download .java / .py / .c" beside the Copy button of every code block on ChatGPT and Claude.

WORKS ON
• ChatGPT (chatgpt.com): Export button next to Share.
• Claude (claude.ai): Export button next to Share.
• Gemini (gemini.google.com): Export button in Gemini's top bar.
• DeepSeek (chat.deepseek.com): Export button at the top right.

DOWNLOAD CODE AS A FILE
• One click saves just that code block, exactly as written: indentation, blank lines, quotes, backslashes and < > & are kept.
• Java files are named after the public class (public class HelloWorld → HelloWorld.java), so they run straight away in your IDE.
• C, C++, Java, JavaScript, TypeScript, Python, HTML, CSS, JSON, SQL, shell scripts and more. Names the reply gives (server.js) are used.
• While a reply is still being written, its buttons wait until it finishes.

PICK EXACTLY WHAT YOU WANT
• Tick the messages to include, or Shift+Click to select a range.
• For each message, switch your Prompt, the AI's Reply and its Images on or off.
• Include switches (Prompts · Replies · Images) set a part for every message at once, and also apply to one-click exports.
• Auto-scan keeps the list up to date as new replies arrive and when you switch chats.

BEAUTIFUL PDF AND WORD FILES
• Math formulas rendered properly in PDFs (KaTeX).
• Syntax-highlighted code blocks and tables.
• Your uploaded photos, AI-generated images and charts are included.
• Thinking process and sources (optional).
• Works with Hindi, Kannada, Chinese, Japanese, Arabic, emoji and other languages.
• Page size (A4, Letter, Legal, A3, A5), margins, font and font size.
• Light or dark PDF, table of contents, page break per prompt, page numbers.
• Show or hide the title, date, model name, chat link, timestamps, role labels and icons.

OTHER FORMATS
• Markdown (.md), HTML, JSON, plain text and Copy as text.
• PNG screenshot of a Claude, Gemini or DeepSeek chat.
• Custom file names with the chat title, date and time.

PRIVATE BY DESIGN
• No account, no sign-up, no ads, no tracking, no analytics.
• Your chats are read only when you click Export (or a code block's Download button), only to build the file on your computer. Nothing is sent to any server of ours.
• Open source under the MIT license: https://github.com/Rakshan-kaveri/ChatBinder

ChatBinder is an independent project and is not affiliated with, endorsed by or sponsored by OpenAI, Anthropic, Google or DeepSeek. ChatGPT is a trademark of OpenAI. Claude is a trademark of Anthropic. Gemini is a trademark of Google LLC. DeepSeek is a trademark of its owner.
```

## Search terms (max 7 terms, 21 words total)

```
ChatGPT PDF
ChatGPT to Word
Claude export
Gemini PDF
DeepSeek export
download code
AI chat backup
```

## Website

https://github.com/Rakshan-kaveri/ChatBinder

## Support contact

https://github.com/Rakshan-kaveri/ChatBinder/issues

## Privacy page

**Single purpose description**

```
ChatBinder exports the ChatGPT, Claude, Gemini or DeepSeek conversation the user has open to a file (PDF, Word, Markdown, HTML, text, JSON or PNG), letting the user choose which messages, prompts, replies and images are included, and saves a code block from a reply as a source file when the user clicks its Download button.
```

**Permissions**: `storage` (export settings for Gemini, Claude and DeepSeek) and `webRequest` (read-only, to follow redirects of the user's Gemini images on `*.googleusercontent.com`). Host access: `gemini.google.com` and `*.googleusercontent.com`. Content scripts run only on `chatgpt.com`, `chat.openai.com`, `claude.ai`, `gemini.google.com` and `chat.deepseek.com`. Justification:

```
The content scripts add the Export button and side panel to ChatGPT, Claude, Gemini and DeepSeek and read the conversation the user has open, only when the user exports it; on ChatGPT and Claude they also add a Download button to each code block in a reply. Access to *.googleusercontent.com downloads the images in the user's Gemini chat so they can go into the file. Everything is processed locally; no other sites are accessed.
```

**Remote code**: No. All code is bundled in the package (Manifest V3).

**Data usage**: the extension does not collect or transmit any user data. Leave every data type unticked, and certify that data is not sold, not used for unrelated purposes, and not used for creditworthiness.

**Privacy policy URL**

https://github.com/Rakshan-kaveri/ChatBinder/blob/main/PRIVACY.md

## Notes for certification

```
ChatBinder has no account of its own. It works on chatgpt.com, claude.ai, gemini.google.com and chat.deepseek.com, so the reviewer needs to be signed in to at least one of them (free accounts work). There are no paid, hidden or locked features.

ChatGPT or Claude:
1. Open https://chatgpt.com or https://claude.ai and send: "Write a complete Java HelloWorld program and a short Python script."
2. When the reply finishes, each code block shows "Download .java" / "Download .py" beside its Copy button (on Claude, hover the code block). Click it: HelloWorld.java downloads.
3. Click "Export" next to the Share button at the top right, then "Word (.docx)" or "Download PDF" (a print tab opens; choose "Save as PDF").
4. Export > "Select messages…" opens the side panel: untick a message or switch Prompt / Reply / Images off, choose a format (PDF, Word, Markdown…) and press Export.

Gemini or DeepSeek:
1. Open https://gemini.google.com or https://chat.deepseek.com and send a message.
2. Click "Export" (Gemini: in the top bar next to the ⋮ menu; DeepSeek: top right).
3. Try "Download PDF", "Word (.docx)", "Markdown" and "Select messages…" as above.

The toolbar icon popup shows the same actions for whichever site is open.
```

## Images

| Asset | File | Size |
|---|---|---|
| Extension logo | `store/edge/logo-300.png` | 300 × 300 |
| Small promotional tile | `store/edge/tile-small-440x280.png` | 440 × 280 |
| Large promotional tile | `store/edge/tile-large-1400x560.png` | 1400 × 560 |
| Screenshots | `store/edge/screenshot-1.png` … `screenshot-5.png` | 1280 × 800 |
