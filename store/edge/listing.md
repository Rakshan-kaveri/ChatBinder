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
ChatBinder saves your AI chats as clean PDF or Word files, and turns code from a reply into a file you can run. It is free, has no limits and needs no account.

It works on ChatGPT, Claude, Gemini and DeepSeek. Open a chat, click Export and choose how you want to save it.

What it does
• Saves the whole chat in one click, or only the messages you pick
• Lets you leave out prompts, replies or images for any message
• Adds a download button to code blocks on ChatGPT and Claude, so a Java program saves as HelloWorld.java
• Keeps math, tables, code and images looking right
• Lets you choose page size, font and other layout options

Privacy
Everything happens in your browser. ChatBinder has no servers, no ads and no tracking. The source code is on GitHub: github.com/Rakshan-kaveri/ChatBinder

Not affiliated with OpenAI, Anthropic, Google or DeepSeek.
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
Exports the AI chat you have open (ChatGPT, Claude, Gemini or DeepSeek) to a file such as PDF or Word, and saves code blocks from replies as source files.
```

**Permissions**: `storage` (export settings for Gemini, Claude and DeepSeek) and `webRequest` (read-only, to follow redirects of the user's Gemini images on `*.googleusercontent.com`). Host access: `gemini.google.com` and `*.googleusercontent.com`. Content scripts run only on `chatgpt.com`, `chat.openai.com`, `claude.ai`, `gemini.google.com` and `chat.deepseek.com`. Justification:

```
Content scripts run only on chatgpt.com, chat.openai.com, claude.ai, gemini.google.com and chat.deepseek.com to add the Export button and read the open chat when you export. *.googleusercontent.com is used only to download images in your Gemini chat. Everything is processed locally.
```

**Remote code**: No. All code is bundled in the package (Manifest V3).

**Data usage**: the extension does not collect or transmit any user data. Leave every data type unticked, and certify that data is not sold, not used for unrelated purposes, and not used for creditworthiness.

**Privacy policy URL**

https://github.com/Rakshan-kaveri/ChatBinder/blob/main/PRIVACY.md

## Notes for certification

```
No account needed for ChatBinder itself; sign in to any of chatgpt.com, claude.ai, gemini.google.com or chat.deepseek.com (free accounts work).

1. Send: "Write a Java HelloWorld program."
2. On ChatGPT or Claude, click "Download .java" next to the code block's Copy button (Claude: hover the block). HelloWorld.java downloads.
3. Click Export (top right) → "Word (.docx)" or "Download PDF".
4. Export → "Select messages…" to pick messages and a format, then Export.
```

## Images

| Asset | File | Size |
|---|---|---|
| Extension logo | `store/edge/logo-300.png` | 300 × 300 |
| Small promotional tile | `store/edge/tile-small-440x280.png` | 440 × 280 |
| Large promotional tile | `store/edge/tile-large-1400x560.png` | 1400 × 560 |
| Screenshots | `store/edge/screenshot-1.png` … `screenshot-5.png` | 1280 × 800 |
