# Chrome Web Store: submission text

Copy each field into the Chrome Web Store Developer Dashboard (https://chrome.google.com/webstore/devconsole). The name and short summary come from `extension/manifest.json` automatically.

## Package

Upload `download/ChatBinder.zip` (version 2.2.0, manifest at the top level of the zip).

## Store listing tab

**Name (from manifest):** ChatBinder - Save AI Chats as PDF, Word & Markdown

**Summary (from manifest, 132 max):** Save ChatGPT, Claude, Gemini & DeepSeek chats as PDF, Word, Markdown or HTML, and download code blocks as files. Free.

**Category:** Productivity → Tools (or "Workflow & Planning" if Tools isn't offered)

**Language:** English

**Description**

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

**Images**

| Field | File | Size |
|---|---|---|
| Store icon | `store/chrome/store-icon-128.png` | 128 × 128 |
| Screenshots (in this order) | `screenshot-1-code-download.png`, `screenshot-2-claude-menu.png`, `screenshot-3-word-export.png`, `screenshot-4-gemini-menu.png`, `screenshot-5-word-document.png` | 1280 × 800 |
| Small promo tile | `tile-small-440x280.png` | 440 × 280 |
| Marquee promo tile (optional) | `tile-large-1400x560.png` | 1400 × 560 |

**Official URL:** none. **Homepage URL:** https://github.com/Rakshan-kaveri/ChatBinder
**Support URL:** https://github.com/Rakshan-kaveri/ChatBinder/issues

## Privacy practices tab

**Single purpose**

```
ChatBinder exports the ChatGPT, Claude, Gemini or DeepSeek conversation the user has open to a file (PDF, Word, Markdown, HTML, text, JSON or PNG), letting the user choose which messages, prompts, replies and images are included, and saves a code block from a reply as a source file when the user clicks its Download button.
```

**Permission justifications**

storage:
```
Saves the user's export settings for Gemini, Claude and DeepSeek (file name format, PDF and Word options, which parts to include) with chrome.storage.sync, and keeps a short-lived list of image redirect addresses in chrome.storage.session while exporting.
```

webRequest:
```
Read-only. Gemini serves uploaded photos through lh3.googleusercontent.com/gg/ links that only work as <img> loads and cannot be downloaded directly. The extension observes where the page's own image loads are redirected (onBeforeRedirect on *.googleusercontent.com only) so it can download the final image URL and embed the user's images in the export file. Nothing is blocked, modified or recorded beyond the browser session.
```

Host permissions (gemini.google.com, *.googleusercontent.com) and content scripts (chatgpt.com, chat.openai.com, claude.ai, gemini.google.com, chat.deepseek.com):
```
The content scripts add the Export button and side panel to ChatGPT (chatgpt.com, chat.openai.com), Claude (claude.ai), Gemini (gemini.google.com) and DeepSeek (chat.deepseek.com) and read the conversation the user has open, only when the user exports it. On ChatGPT and Claude they also add a Download button to each code block in an AI reply, which saves that block as a file when clicked. Access to *.googleusercontent.com is needed to download the images in the user's Gemini chat (Google's image servers) so they can be included in the file. No other sites are accessed.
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
