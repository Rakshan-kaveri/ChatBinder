# Microsoft Edge Add-ons: submission text

Copy each field into Partner Center. The name and short description come from `extension/manifest.json` automatically.

## Extension name (from manifest)

ChatSaver - ChatGPT to PDF, Markdown & more

## Short description (from manifest)

Save ChatGPT conversations as PDF, Markdown, HTML, Text or JSON. Pick the messages you want. Unlimited, free, open source.

## Category

Productivity

## Description (250–10,000 characters)

```
ChatSaver saves your ChatGPT conversations as clean, good-looking PDF files, and also as Markdown, HTML, plain text or JSON. It is free, has no usage limits, and works entirely inside your browser.

HOW IT WORKS
• An Export button appears next to Share at the top of every ChatGPT conversation.
• Choose "Download PDF" to save the whole chat in one click, or "Select messages…" to choose exactly what goes in.
• The PDF opens in your browser's print dialog: pick "Save as PDF" and you're done.

PICK EXACTLY WHAT YOU WANT
• Tick the messages to include, or Shift+Click to select a range.
• For each message, switch your Prompt, ChatGPT's Reply and its Images on or off. Keep only the answers, drop the pictures, or anything in between.
• Include switches (Prompts · Replies · Images) set a part for every message at once, and also apply to the one-click exports.
• Auto-scan keeps the list up to date as new replies arrive and when you switch chats.

BEAUTIFUL PDFS
• Math formulas rendered properly (KaTeX).
• Syntax-highlighted code blocks and tables.
• Your uploaded photos, AI-generated images and charts are included.
• Works with Hindi, Chinese, Japanese, Arabic, emoji and other languages.
• Page size (A4, Letter, Legal, A3, A5), margins, font and font size.
• Light or dark PDF, table of contents, page break per prompt, page numbers.
• Show or hide the title, date, model name, chat link, timestamps, role labels and icons.

OTHER FORMATS
• Markdown (.md), HTML, JSON and Copy as text.
• Custom file names with the chat title, date and time.
• The original exporter menu in the ChatGPT sidebar adds screenshots (PNG) and Export All for your whole history.

PRIVATE BY DESIGN
• No account, no sign-up, no ads, no tracking, no analytics.
• Nothing is sent to any server except ChatGPT itself. Your chats never leave your browser.
• Open source under the MIT license: https://github.com/Rakshan-kaveri/GPT-CHATSAVER

Built on the open-source ChatGPT Exporter by pionxzh (MIT). ChatSaver is an independent project and is not affiliated with, endorsed by or sponsored by OpenAI. ChatGPT is a trademark of OpenAI.
```

## Search terms (max 7 terms, 21 words total)

```
ChatGPT PDF
ChatGPT export
save ChatGPT chat
ChatGPT to Markdown
chat to PDF
export conversation
AI chat backup
```

## Website

https://github.com/Rakshan-kaveri/GPT-CHATSAVER

## Support contact

https://github.com/Rakshan-kaveri/GPT-CHATSAVER/issues

## Privacy page

**Single purpose description**

```
ChatSaver exports the ChatGPT conversation the user has open to a file (PDF, Markdown, HTML, text or JSON), letting the user choose which messages, prompts, replies and images are included.
```

**Permissions**: the manifest requests no API permissions (`"permissions": []`). The only site access comes from content scripts limited to `https://chatgpt.com/*` and `https://chat.openai.com/*`. If Partner Center asks for a justification for that host access:

```
The content scripts run only on chatgpt.com and chat.openai.com. They add the Export button and side panel to the ChatGPT page and read the open conversation from ChatGPT's own API with the user's existing session, solely to build the export file the user requests. No other sites are accessed.
```

**Remote code**: No. All code is bundled in the package (Manifest V3).

**Data usage**: the extension does not collect or transmit any user data. Leave every data type unticked, and certify that data is not sold, not used for unrelated purposes, and not used for creditworthiness.

**Privacy policy URL**

https://github.com/Rakshan-kaveri/GPT-CHATSAVER/blob/main/PRIVACY.md

## Notes for certification

```
ChatSaver only runs on https://chatgpt.com. A free ChatGPT account is enough to test it; there are no paid or locked features in the extension.

Steps:
1. Sign in at https://chatgpt.com and open any conversation (or send one message, e.g. "Explain binary search in C").
2. Click "Export" next to the Share button at the top right.
3. Click "Download PDF". A print tab opens; choose "Save as PDF".
4. Click Export > "Select messages…" to open the side panel. Untick messages or switch Prompt / Reply / Images off for a message, pick a format (PDF, Markdown, HTML, Text, JSON) and press Export.
5. Settings: Export > "Export settings" (PDF page size, font, dark mode, etc.).

The toolbar icon popup offers the same two actions. The extension requests no API permissions and makes no network requests except to chatgpt.com itself.
```

## Images

| Asset | File | Size |
|---|---|---|
| Extension logo | `store/edge/logo-300.png` | 300 × 300 |
| Small promotional tile | `store/edge/tile-small-440x280.png` | 440 × 280 |
| Large promotional tile | `store/edge/tile-large-1400x560.png` | 1400 × 560 |
| Screenshots | `store/edge/screenshot-1.png` … `screenshot-5.png` | 1280 × 800 |
