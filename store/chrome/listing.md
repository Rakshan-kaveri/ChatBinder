# Chrome Web Store: submission text

Copy each field into the Chrome Web Store Developer Dashboard (https://chrome.google.com/webstore/devconsole). The name and short summary come from `extension/manifest.json` automatically.

## Package

Upload `download/ChatBinder.zip` (manifest at the top level of the zip).

## Store listing tab

**Name (from manifest):** ChatBinder - Save AI Chats as PDF & Markdown

**Summary (from manifest, 132 max):** Save ChatGPT and Gemini chats as PDF, Markdown, HTML, Text or JSON. Pick the messages, prompts and images you want. Free.

**Category:** Productivity → Tools (or "Workflow & Planning" if Tools isn't offered)

**Language:** English

**Description**

```
ChatBinder saves your ChatGPT and Google Gemini conversations as clean, good-looking PDF files, and also as Markdown, HTML, plain text, JSON or PNG. It is free, has no usage limits, and works entirely inside your browser.

WORKS ON
• ChatGPT (chatgpt.com): an Export button appears next to Share.
• Gemini (gemini.google.com): an Export button appears in Gemini's top bar.

HOW IT WORKS
• Choose "Download PDF" to save the whole chat in one click, or "Select messages…" to choose exactly what goes in.
• The PDF opens in your browser's print dialog: pick "Save as PDF" and you're done.

PICK EXACTLY WHAT YOU WANT
• Tick the messages to include, or Shift+Click to select a range.
• For each message, switch your Prompt, the AI's Reply and its Images on or off. Keep only the answers, drop the pictures, or anything in between.
• Include switches (Prompts · Replies · Images) set a part for every message at once, and also apply to one-click exports.
• Auto-scan keeps the list up to date as new replies arrive and when you switch chats.

BEAUTIFUL PDFS
• Math formulas rendered properly (KaTeX).
• Syntax-highlighted code blocks and tables.
• Your uploaded photos, AI-generated images and charts are included.
• Thinking process and sources (optional).
• Works with Hindi, Kannada, Chinese, Japanese, Arabic, emoji and other languages.
• Page size (A4, Letter, Legal, A3, A5), margins, font and font size.
• Light or dark PDF, table of contents, page break per prompt, page numbers.
• Show or hide the title, date, model name, chat link, timestamps, role labels and icons.

OTHER FORMATS
• Markdown (.md), HTML, JSON, plain text and Copy as text.
• PNG screenshot of a Gemini chat.
• Custom file names with the chat title, date and time.

PRIVATE BY DESIGN
• No account, no sign-up, no ads, no tracking, no analytics.
• Your chats are read only when you click Export, only to build the file on your computer. Nothing is sent to any server of ours.
• Open source under the MIT license: https://github.com/Rakshan-kaveri/ChatBinder

ChatBinder is an independent project and is not affiliated with, endorsed by or sponsored by OpenAI or Google. ChatGPT is a trademark of OpenAI. Gemini is a trademark of Google LLC.
```

**Images**

| Field | File | Size |
|---|---|---|
| Store icon | `store/chrome/store-icon-128.png` | 128 × 128 |
| Screenshots (in this order) | `screenshot-1-chatgpt-menu.png` … `screenshot-5-pdf.png` | 1280 × 800 |
| Small promo tile | `tile-small-440x280.png` | 440 × 280 |
| Marquee promo tile (optional) | `tile-large-1400x560.png` | 1400 × 560 |

**Official URL:** none. **Homepage URL:** https://github.com/Rakshan-kaveri/ChatBinder
**Support URL:** https://github.com/Rakshan-kaveri/ChatBinder/issues

## Privacy practices tab

**Single purpose**

```
ChatBinder exports the ChatGPT or Gemini conversation the user has open to a file (PDF, Markdown, HTML, text, JSON or PNG), letting the user choose which messages, prompts, replies and images are included.
```

**Permission justifications**

storage:
```
Saves the user's export settings for Gemini (file name format, PDF options, which parts to include) with chrome.storage.sync, and keeps a short-lived list of image redirect addresses in chrome.storage.session while exporting.
```

webRequest:
```
Read-only. Gemini serves uploaded photos through lh3.googleusercontent.com/gg/ links that only work as <img> loads and cannot be downloaded directly. The extension observes where the page's own image loads are redirected (onBeforeRedirect on *.googleusercontent.com only) so it can download the final image URL and embed the user's images in the export file. Nothing is blocked, modified or recorded beyond the browser session.
```

Host permissions (gemini.google.com, *.googleusercontent.com) and content scripts (chatgpt.com, chat.openai.com, gemini.google.com):
```
The content scripts add the Export button and side panel to ChatGPT (chatgpt.com, chat.openai.com) and Gemini (gemini.google.com) and read the conversation the user has open, only when the user exports it. Access to *.googleusercontent.com is needed to download the images in the user's Gemini chat (Google's image servers) so they can be included in the file. No other sites are accessed.
```

**Are you using remote code?** No, I am not using remote code. All code is bundled in the package. (The HTML export file that a user downloads links to KaTeX and highlight.js on cdnjs for viewing; the extension itself never loads or runs them.)

**Data usage: what user data do you collect?** Tick these two, because the extension handles them on the user's device even though nothing is sent to us. The Chrome Web Store asks for disclosure of locally handled data too:

- ☑ **Personal communications** (the chats the user exports)
- ☑ **Website content** (text and images of the open chat)

Leave all other categories unticked.

**Certify all three:**
- ☑ I do not sell or transfer user data to third parties, outside of the approved use cases
- ☑ I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- ☑ I do not use or transfer user data to determine creditworthiness or for lending purposes

**Privacy policy URL:** https://github.com/Rakshan-kaveri/ChatBinder/blob/main/PRIVACY.md

## Distribution tab

Visibility: **Public**. Regions: **All regions**. Pricing: **Free**.

## Test instructions (for the reviewer)

```
ChatBinder has no account of its own. It works on chatgpt.com and gemini.google.com, so the reviewer needs to be signed in to ChatGPT (any free account) or Google Gemini (any Google account). There are no paid, hidden or locked features.

ChatGPT:
1. Open https://chatgpt.com and send a message, e.g. "Explain binary search in C".
2. Click "Export" next to the Share button at the top right.
3. Click "Download PDF". A print tab opens; choose "Save as PDF".
4. Export > "Select messages…" opens the side panel: untick a message or switch Prompt / Reply / Images off, choose a format and press Export.

Gemini:
1. Open https://gemini.google.com and send a message.
2. Click "Export" in Gemini's top bar (next to the ⋮ menu).
3. Try "Download PDF", "Markdown" and "Select messages…" as above.

The toolbar icon popup shows the same actions for whichever site is open.
```
